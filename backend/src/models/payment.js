const { query, transaction } = require('../db/pool');
const { v4: uuidv4 } = require('uuid');

// Generate payment reference
const generatePaymentReference = async () => {
  const now = new Date();
  const prefix = 'PAY';
  const dateStr = `${now.getFullYear()}${String(now.getMonth()+1).padStart(2,'0')}${String(now.getDate()).padStart(2,'0')}`;
  const result = await query(
    `SELECT COUNT(*) FROM payments WHERE payment_date::date = CURRENT_DATE`
  );
  const seq = parseInt(result.rows[0].count) + 1;
  return `${prefix}-${dateStr}-${String(seq).padStart(4, '0')}`;
};

// Record payment and allocate to invoices
const recordPayment = async (paymentData) => {
  return transaction(async (client) => {
    const paymentId = uuidv4();
    const paymentRef = paymentData.payment_reference || await generatePaymentReference();
    
    // Insert payment
    const paymentResult = await client.query(
      `INSERT INTO payments (id, payment_reference, tenant_id, apartment_id, property_id,
       amount, payment_method, mpesa_transaction_id, mpesa_phone, paybill_number,
       account_reference, payment_date, recorded_by, status, notes, receipt_number)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16) RETURNING *`,
      [paymentId, paymentRef, paymentData.tenant_id, paymentData.apartment_id,
       paymentData.property_id, paymentData.amount, paymentData.payment_method,
       paymentData.mpesa_transaction_id, paymentData.mpesa_phone, paymentData.paybill_number,
       paymentData.account_reference, paymentData.payment_date || new Date(),
       paymentData.recorded_by, paymentData.status || 'completed',
       paymentData.notes, paymentData.receipt_number || paymentRef]
    );

    const payment = paymentResult.rows[0];
    let remainingAmount = parseFloat(paymentData.amount);

    // Allocate to outstanding invoices (oldest first)
    if (paymentData.tenant_id && remainingAmount > 0) {
      const invoices = await client.query(
        `SELECT id, outstanding_balance FROM rent_invoices 
         WHERE tenant_id = $1 AND outstanding_balance > 0 
         ORDER BY invoice_date ASC, billing_year ASC, billing_month ASC`,
        [paymentData.tenant_id]
      );

      for (const invoice of invoices.rows) {
        if (remainingAmount <= 0) break;
        
        const outstanding = parseFloat(invoice.outstanding_balance);
        const allocated = Math.min(remainingAmount, outstanding);
        
        // Create payment allocation
        await client.query(
          `INSERT INTO payment_allocations (id, payment_id, invoice_id, allocated_amount)
           VALUES ($1, $2, $3, $4)`,
          [uuidv4(), paymentId, invoice.id, allocated]
        );

        // Update invoice
        const newAmountPaid = await client.query(
          `UPDATE rent_invoices SET 
           amount_paid = amount_paid + $1,
           outstanding_balance = outstanding_balance - $1,
           status = CASE 
             WHEN (outstanding_balance - $1) <= 0 THEN 'paid'
             WHEN (amount_paid + $1) > 0 THEN 'partial'
             ELSE status
           END,
           updated_at = NOW()
           WHERE id = $2 RETURNING outstanding_balance, status`,
          [allocated, invoice.id]
        );

        remainingAmount -= allocated;
      }
    }

    // If there's remaining amount (overpayment), record as credit
    if (remainingAmount > 0 && paymentData.tenant_id) {
      // The remaining amount stays as unallocated credit against the tenant
      payment.notes = (payment.notes ? payment.notes + '. ' : '') + `Credit balance: KES ${remainingAmount.toFixed(2)}`;
      await client.query(`UPDATE payments SET notes = $1 WHERE id = $2`, [payment.notes, paymentId]);
    }

    return { payment, remainingCredit: Math.max(0, remainingAmount) };
  });
};

// Find payment by ID
const findById = async (id) => {
  const result = await query(
    `SELECT p.*, t.full_name as tenant_name, a.apartment_number, a.payment_reference,
     pr.name as property_name
     FROM payments p
     LEFT JOIN tenants t ON p.tenant_id = t.id
     LEFT JOIN apartments a ON p.apartment_id = a.id
     LEFT JOIN properties pr ON p.property_id = pr.id
     WHERE p.id = $1`,
    [id]
  );
  return result.rows[0];
};

// Find by M-Pesa transaction ID (prevent duplicates)
const findByMpesaTransactionId = async (transId) => {
  const result = await query(
    'SELECT * FROM payments WHERE mpesa_transaction_id = $1',
    [transId]
  );
  return result.rows[0];
};

// Get all payments
const findAll = async ({ page = 1, limit = 50, propertyId = '', tenantId = '', apartmentId = '', method = '', startDate = '', endDate = '', search = '' } = {}) => {
  const conditions = [];
  const params = [];
  let idx = 1;

  if (propertyId) { conditions.push(`p.property_id = $${idx}`); params.push(propertyId); idx++; }
  if (tenantId) { conditions.push(`p.tenant_id = $${idx}`); params.push(tenantId); idx++; }
  if (apartmentId) { conditions.push(`p.apartment_id = $${idx}`); params.push(apartmentId); idx++; }
  if (method) { conditions.push(`p.payment_method = $${idx}`); params.push(method); idx++; }
  if (startDate) { conditions.push(`p.payment_date >= $${idx}`); params.push(startDate); idx++; }
  if (endDate) { conditions.push(`p.payment_date <= $${idx}`); params.push(endDate); idx++; }
  if (search) {
    conditions.push(`(p.payment_reference ILIKE $${idx} OR p.mpesa_transaction_id ILIKE $${idx} OR t.full_name ILIKE $${idx} OR p.mpesa_phone ILIKE $${idx})`);
    params.push(`%${search}%`);
    idx++;
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const countResult = await query(
    `SELECT COUNT(*) FROM payments p LEFT JOIN tenants t ON p.tenant_id = t.id ${whereClause}`,
    params
  );

  params.push(limit, (page - 1) * limit);
  const result = await query(
    `SELECT p.*, t.full_name as tenant_name, a.apartment_number, a.payment_reference,
     pr.name as property_name,
     (SELECT COALESCE(SUM(pa.allocated_amount), 0) FROM payment_allocations pa WHERE pa.payment_id = p.id) as allocated_amount
     FROM payments p
     LEFT JOIN tenants t ON p.tenant_id = t.id
     LEFT JOIN apartments a ON p.apartment_id = a.id
     LEFT JOIN properties pr ON p.property_id = pr.id
     ${whereClause}
     ORDER BY p.payment_date DESC
     LIMIT $${params.length-1} OFFSET $${params.length}`,
    params
  );

  return {
    payments: result.rows,
    total: parseInt(countResult.rows[0].count),
    page,
    totalPages: Math.ceil(parseInt(countResult.rows[0].count) / limit)
  };
};

// Reverse a payment
const reversePayment = async (paymentId, reason, userId) => {
  return transaction(async (client) => {
    // Get payment
    const payResult = await client.query('SELECT * FROM payments WHERE id = $1', [paymentId]);
    if (payResult.rows.length === 0) throw new Error('Payment not found');
    const payment = payResult.rows[0];

    // Get allocations
    const allocResult = await client.query(
      'SELECT * FROM payment_allocations WHERE payment_id = $1',
      [paymentId]
    );

    // Reverse each allocation
    for (const alloc of allocResult.rows) {
      await client.query(
        `UPDATE rent_invoices SET 
         amount_paid = amount_paid - $1,
         outstanding_balance = outstanding_balance + $1,
         status = CASE 
           WHEN outstanding_balance + $1 >= total_amount THEN 'unpaid'
           ELSE 'partial'
         END,
         updated_at = NOW()
         WHERE id = $2`,
        [alloc.allocated_amount, alloc.invoice_id]
      );

      // Delete allocation
      await client.query('DELETE FROM payment_allocations WHERE id = $1', [alloc.id]);
    }

    // Update payment status
    await client.query(
      `UPDATE payments SET status = 'reversed', notes = COALESCE(notes, '') || ' REVERSED: ' || $1, updated_at = NOW() WHERE id = $2`,
      [reason, paymentId]
    );

    return { success: true };
  });
};

// Get payment allocations for a payment
const getAllocations = async (paymentId) => {
  const result = await query(
    `SELECT pa.*, ri.invoice_number, ri.billing_month, ri.billing_year, ri.total_amount
     FROM payment_allocations pa
     JOIN rent_invoices ri ON pa.invoice_id = ri.id
     WHERE pa.payment_id = $1
     ORDER BY ri.billing_year ASC, ri.billing_month ASC`,
    [paymentId]
  );
  return result.rows;
};

// Get daily collections
const getDailyCollections = async (date) => {
  const result = await query(
    `SELECT 
       COUNT(*) as count,
       COALESCE(SUM(amount), 0) as total,
       COALESCE(SUM(amount) FILTER (WHERE payment_method = 'mpesa'), 0) as mpesa_total,
       COALESCE(SUM(amount) FILTER (WHERE payment_method != 'mpesa'), 0) as other_total
     FROM payments 
     WHERE payment_date::date = $1 AND status = 'completed'`,
    [date]
  );
  return result.rows[0];
};

// Get monthly collections
const getMonthlyCollections = async (year, month) => {
  const result = await query(
    `SELECT 
       payment_date::date as date,
       COUNT(*) as count,
       COALESCE(SUM(amount), 0) as total
     FROM payments
     WHERE EXTRACT(YEAR FROM payment_date) = $1 AND EXTRACT(MONTH FROM payment_date) = $2
       AND status = 'completed'
     GROUP BY payment_date::date
     ORDER BY date`,
    [year, month]
  );
  return result.rows;
};

module.exports = {
  recordPayment, findById, findByMpesaTransactionId, findAll, reversePayment,
  getAllocations, getDailyCollections, getMonthlyCollections, generatePaymentReference
};

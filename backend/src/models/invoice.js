const { query, transaction } = require('../db/pool');
const { v4: uuidv4 } = require('uuid');

// Generate invoice number
const generateInvoiceNumber = async () => {
  const now = new Date();
  const prefix = 'INV';
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  
  const result = await query(
    `SELECT COUNT(*) FROM rent_invoices WHERE billing_year = $1 AND billing_month = $2`,
    [year, now.getMonth() + 1]
  );
  const seq = parseInt(result.rows[0].count) + 1;
  return `${prefix}-${year}${month}-${String(seq).padStart(4, '0')}`;
};

// Create invoice
const create = async (data) => {
  const id = uuidv4();
  const invoiceNumber = data.invoice_number || await generateInvoiceNumber();
  const totalAmount = (parseFloat(data.monthly_rent) || 0) + (parseFloat(data.water_charges) || 0) + 
    (parseFloat(data.garbage_charges) || 0) + (parseFloat(data.service_charges) || 0) + 
    (parseFloat(data.other_charges) || 0) + (parseFloat(data.previous_balance) || 0) - 
    (parseFloat(data.credits) || 0) - (parseFloat(data.discount) || 0);

  const result = await query(
    `INSERT INTO rent_invoices (id, invoice_number, tenant_id, apartment_id, property_id,
     billing_month, billing_year, invoice_date, due_date, monthly_rent, water_charges,
     garbage_charges, service_charges, other_charges, previous_balance, credits, discount,
     total_amount, amount_paid, outstanding_balance, status, notes, invoice_type)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23) 
     RETURNING *`,
    [id, invoiceNumber, data.tenant_id, data.apartment_id, data.property_id,
     data.billing_month, data.billing_year, data.invoice_date || new Date(),
     data.due_date, data.monthly_rent || 0, data.water_charges || 0,
     data.garbage_charges || 0, data.service_charges || 0, data.other_charges || 0,
     data.previous_balance || 0, data.credits || 0, data.discount || 0,
     totalAmount, 0, totalAmount, data.status || 'unpaid', data.notes, data.invoice_type || 'rent']
  );
  return result.rows[0];
};

// Find by ID
const findById = async (id) => {
  const result = await query(
    `SELECT ri.*, t.full_name as tenant_name, t.phone as tenant_phone,
     a.apartment_number, a.payment_reference,
     p.name as property_name, p.code as property_code
     FROM rent_invoices ri
     LEFT JOIN tenants t ON ri.tenant_id = t.id
     LEFT JOIN apartments a ON ri.apartment_id = a.id
     LEFT JOIN properties p ON ri.property_id = p.id
     WHERE ri.id = $1`,
    [id]
  );
  return result.rows[0];
};

// Find by invoice number
const findByNumber = async (invoiceNumber) => {
  const result = await query('SELECT * FROM rent_invoices WHERE invoice_number = $1', [invoiceNumber]);
  return result.rows[0];
};

// Check for duplicate invoice
const checkDuplicate = async (apartmentId, billingMonth, billingYear, invoiceType = 'rent') => {
  const result = await query(
    `SELECT id FROM rent_invoices 
     WHERE apartment_id = $1 AND billing_month = $2 AND billing_year = $3 AND invoice_type = $4`,
    [apartmentId, billingMonth, billingYear, invoiceType]
  );
  return result.rows.length > 0;
};

// Get all invoices
const findAll = async ({ page = 1, limit = 50, propertyId = '', tenantId = '', apartmentId = '', status = '', month = '', year = '', search = '' } = {}) => {
  const conditions = [];
  const params = [];
  let idx = 1;

  if (propertyId) { conditions.push(`ri.property_id = $${idx}`); params.push(propertyId); idx++; }
  if (tenantId) { conditions.push(`ri.tenant_id = $${idx}`); params.push(tenantId); idx++; }
  if (apartmentId) { conditions.push(`ri.apartment_id = $${idx}`); params.push(apartmentId); idx++; }
  if (status) { conditions.push(`ri.status = $${idx}`); params.push(status); idx++; }
  if (month) { conditions.push(`ri.billing_month = $${idx}`); params.push(month); idx++; }
  if (year) { conditions.push(`ri.billing_year = $${idx}`); params.push(year); idx++; }
  if (search) {
    conditions.push(`(ri.invoice_number ILIKE $${idx} OR t.full_name ILIKE $${idx} OR a.apartment_number ILIKE $${idx})`);
    params.push(`%${search}%`);
    idx++;
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const countResult = await query(
    `SELECT COUNT(*) FROM rent_invoices ri 
     LEFT JOIN tenants t ON ri.tenant_id = t.id 
     LEFT JOIN apartments a ON ri.apartment_id = a.id ${whereClause}`,
    params
  );

  params.push(limit, (page - 1) * limit);
  const result = await query(
    `SELECT ri.*, t.full_name as tenant_name, a.apartment_number, a.payment_reference,
     p.name as property_name, p.code as property_code
     FROM rent_invoices ri
     LEFT JOIN tenants t ON ri.tenant_id = t.id
     LEFT JOIN apartments a ON ri.apartment_id = a.id
     LEFT JOIN properties p ON ri.property_id = p.id
     ${whereClause}
     ORDER BY ri.invoice_date DESC, ri.invoice_number DESC
     LIMIT $${params.length-1} OFFSET $${params.length}`,
    params
  );

  return {
    invoices: result.rows,
    total: parseInt(countResult.rows[0].count),
    page,
    totalPages: Math.ceil(parseInt(countResult.rows[0].count) / limit)
  };
};

// Update invoice (payment received)
const updatePayment = async (invoiceId, paymentAmount) => {
  const invoice = await findById(invoiceId);
  if (!invoice) throw new Error('Invoice not found');

  const newAmountPaid = parseFloat(invoice.amount_paid) + parseFloat(paymentAmount);
  const newOutstanding = parseFloat(invoice.total_amount) - newAmountPaid;
  
  let newStatus = 'unpaid';
  if (newOutstanding <= 0) newStatus = 'paid';
  else if (newAmountPaid > 0) newStatus = 'partial';

  await query(
    `UPDATE rent_invoices SET amount_paid = $1, outstanding_balance = $2, status = $3, updated_at = NOW() WHERE id = $4`,
    [newAmountPaid, Math.max(0, newOutstanding), newStatus, invoiceId]
  );

  return findById(invoiceId);
};

// Generate monthly invoices for all occupied apartments
const generateMonthlyInvoices = async (month, year) => {
  const apartments = await query(
    `SELECT a.*, t.id as tenant_id, p.id as property_id
     FROM apartments a
     JOIN tenants t ON a.current_tenant_id = t.id
     JOIN properties p ON a.property_id = p.id
     WHERE a.occupancy_status = 'occupied'`
  );

  const results = { created: 0, skipped: 0, errors: [] };

  for (const apt of apartments.rows) {
    // Check for duplicate
    const isDuplicate = await checkDuplicate(apt.id, month, year);
    if (isDuplicate) {
      results.skipped++;
      continue;
    }

    try {
      // Calculate previous outstanding balance
      const prevBalance = await query(
        `SELECT COALESCE(SUM(outstanding_balance), 0) as balance 
         FROM rent_invoices WHERE apartment_id = $1 AND billing_year < $2 
         OR (billing_year = $2 AND billing_month < $3)`,
        [apt.id, year, month]
      );

      await create({
        tenant_id: apt.tenant_id,
        apartment_id: apt.id,
        property_id: apt.property_id,
        billing_month: month,
        billing_year: year,
        monthly_rent: apt.monthly_rent,
        water_charges: apt.water_charge,
        garbage_charges: apt.garbage_charge,
        service_charges: apt.service_charge,
        previous_balance: parseFloat(prevBalance.rows[0].balance) || 0,
        invoice_type: 'rent'
      });
      results.created++;
    } catch (error) {
      results.errors.push({ apartment: apt.apartment_number, error: error.message });
    }
  }

  return results;
};

// Update overdue invoices
const markOverdue = async () => {
  const result = await query(
    `UPDATE rent_invoices SET status = 'overdue', updated_at = NOW()
     WHERE status IN ('unpaid', 'partial') AND due_date < CURRENT_DATE AND due_date IS NOT NULL`
  );
  return result.rowCount;
};

module.exports = { create, findById, findByNumber, checkDuplicate, findAll, updatePayment, generateMonthlyInvoices, markOverdue, generateInvoiceNumber };

const { query, transaction } = require('../db/pool');
const { v4: uuidv4 } = require('uuid');

// Create tenant
const create = async (data) => {
  const id = uuidv4();
  const result = await query(
    `INSERT INTO tenants (id, full_name, national_id, passport_number, kra_pin, phone, email,
     alternative_contact, emergency_contact_name, emergency_contact_phone, occupation,
     apartment_id, status, opening_balance, notes)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) RETURNING *`,
    [id, data.full_name, data.national_id, data.passport_number, data.kra_pin,
     data.phone, data.email, data.alternative_contact, data.emergency_contact_name,
     data.emergency_contact_phone, data.occupation, data.apartment_id,
     data.status || 'active', data.opening_balance || 0, data.notes]
  );
  return result.rows[0];
};

// Find by ID
const findById = async (id) => {
  const result = await query(
    `SELECT t.*, a.apartment_number, a.payment_reference, a.property_id,
     p.name as property_name, p.code as property_code
     FROM tenants t
     LEFT JOIN apartments a ON t.apartment_id = a.id
     LEFT JOIN properties p ON a.property_id = p.id
     WHERE t.id = $1`,
    [id]
  );
  return result.rows[0];
};

// Find by phone
const findByPhone = async (phone) => {
  const result = await query('SELECT * FROM tenants WHERE phone = $1', [phone]);
  return result.rows[0];
};

// Get all tenants
const findAll = async ({ page = 1, limit = 50, search = '', propertyId = '', status = '', apartmentId = '' } = {}) => {
  const conditions = [];
  const params = [];
  let idx = 1;

  if (search) {
    conditions.push(`(t.full_name ILIKE $${idx} OR t.phone ILIKE $${idx} OR t.national_id ILIKE $${idx} OR t.email ILIKE $${idx})`);
    params.push(`%${search}%`);
    idx++;
  }
  if (propertyId) {
    conditions.push(`a.property_id = $${idx}`);
    params.push(propertyId);
    idx++;
  }
  if (status) {
    conditions.push(`t.status = $${idx}`);
    params.push(status);
    idx++;
  }
  if (apartmentId) {
    conditions.push(`t.apartment_id = $${idx}`);
    params.push(apartmentId);
    idx++;
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const countResult = await query(
    `SELECT COUNT(*) FROM tenants t LEFT JOIN apartments a ON t.apartment_id = a.id ${whereClause}`,
    params
  );

  params.push(limit, (page - 1) * limit);
  const result = await query(
    `SELECT t.*, a.apartment_number, a.payment_reference, a.property_id,
     p.name as property_name, p.code as property_code,
     COALESCE((SELECT SUM(ri.outstanding_balance) FROM rent_invoices ri 
       WHERE ri.tenant_id = t.id AND ri.status != 'paid'), 0) as total_outstanding
     FROM tenants t
     LEFT JOIN apartments a ON t.apartment_id = a.id
     LEFT JOIN properties p ON a.property_id = p.id
     ${whereClause}
     ORDER BY t.created_at DESC
     LIMIT $${params.length-1} OFFSET $${params.length}`,
    params
  );

  return {
    tenants: result.rows,
    total: parseInt(countResult.rows[0].count),
    page,
    totalPages: Math.ceil(parseInt(countResult.rows[0].count) / limit)
  };
};

// Update tenant
const update = async (id, data) => {
  const allowedFields = ['full_name','national_id','passport_number','kra_pin','phone','email',
    'alternative_contact','emergency_contact_name','emergency_contact_phone','occupation',
    'apartment_id','status','opening_balance','notes'];
  const sets = [];
  const values = [];
  let idx = 1;
  for (const f of allowedFields) {
    if (data[f] !== undefined) {
      sets.push(`${f} = $${idx}`);
      values.push(data[f]);
      idx++;
    }
  }
  if (sets.length === 0) return findById(id);
  sets.push('updated_at = NOW()');
  values.push(id);
  const result = await query(`UPDATE tenants SET ${sets.join(', ')} WHERE id = $${idx} RETURNING *`, values);
  return result.rows[0];
};

// Check-in tenant to apartment
const checkIn = async ({ tenantId, apartmentId, leaseData }) => {
  return transaction(async (client) => {
    // Get apartment details
    const aptResult = await client.query('SELECT * FROM apartments WHERE id = $1', [apartmentId]);
    const apartment = aptResult.rows[0];
    if (!apartment) throw new Error('Apartment not found');
    if (apartment.occupancy_status === 'occupied') throw new Error('Apartment is already occupied');

    // Create tenancy history
    const historyId = uuidv4();
    await client.query(
      `INSERT INTO tenancy_history (id, tenant_id, apartment_id, start_date, opening_balance, reason)
       VALUES ($1, $2, $3, CURRENT_DATE, $4, 'check_in')`,
      [historyId, tenantId, apartmentId, apartment.opening_balance || 0]
    );

    // Update apartment
    await client.query(
      `UPDATE apartments SET occupancy_status = 'occupied', current_tenant_id = $1, updated_at = NOW() WHERE id = $2`,
      [tenantId, apartmentId]
    );

    // Update tenant
    await client.query(
      `UPDATE tenants SET apartment_id = $1, status = 'active', updated_at = NOW() WHERE id = $2`,
      [apartmentId, tenantId]
    );

    // Create lease
    if (leaseData) {
      const leaseId = uuidv4();
      await client.query(
        `INSERT INTO leases (id, tenant_id, apartment_id, commencement_date, expiry_date, 
         monthly_rent, security_deposit, deposit_paid, billing_day, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'active')`,
        [leaseId, tenantId, apartmentId, leaseData.commencement_date || new Date(),
         leaseData.expiry_date, leaseData.monthly_rent || apartment.monthly_rent,
         leaseData.security_deposit || apartment.security_deposit,
         leaseData.deposit_paid || false, leaseData.billing_day || 1]
      );
    }

    return { success: true, historyId };
  });
};

// Check-out tenant from apartment
const checkOut = async ({ tenantId, apartmentId, reason = 'check_out' }) => {
  return transaction(async (client) => {
    // Update tenancy history
    await client.query(
      `UPDATE tenancy_history SET end_date = CURRENT_DATE, reason = $1,
       closing_balance = (SELECT COALESCE(SUM(outstanding_balance), 0) FROM rent_invoices WHERE tenant_id = $2 AND status != 'paid')
       WHERE tenant_id = $2 AND apartment_id = $3 AND end_date IS NULL`,
      [reason, tenantId, apartmentId]
    );

    // Create checkout history
    await client.query(
      `INSERT INTO tenancy_history (id, tenant_id, apartment_id, start_date, end_date, reason, notes)
       VALUES ($1, $2, $3, CURRENT_DATE, CURRENT_DATE, $4, 'Tenant moved out')`,
      [uuidv4(), tenantId, apartmentId, reason]
    );

    // Update apartment
    await client.query(
      `UPDATE apartments SET occupancy_status = 'vacant', current_tenant_id = NULL, updated_at = NOW() WHERE id = $1`,
      [apartmentId]
    );

    // Update tenant
    await client.query(
      `UPDATE tenants SET apartment_id = NULL, status = 'moved_out', updated_at = NOW() WHERE id = $1`,
      [tenantId]
    );

    return { success: true };
  });
};

// Get tenant statement (ledger)
const getStatement = async (tenantId, { startDate, endDate } = {}) => {
  const conditions = ['tenant_id = $1'];
  const params = [tenantId];
  let idx = 2;

  if (startDate) {
    conditions.push(`created_at >= $${idx}`);
    params.push(startDate);
    idx++;
  }
  if (endDate) {
    conditions.push(`created_at <= $${idx}`);
    params.push(endDate);
    idx++;
  }

  const whereClause = conditions.join(' AND ');

  // Get invoices
  const invoices = await query(
    `SELECT 'invoice' as type, id as reference_id, invoice_number as reference, 
     invoice_date as date, description, total_amount as debit, 0 as credit,
     outstanding_balance as balance
     FROM rent_invoices WHERE ${whereClause.replace('tenant_id', 'tenant_id')}
     ORDER BY invoice_date ASC`,
    params
  );

  // Get payments
  const payments = await query(
    `SELECT 'payment' as type, id as reference_id, payment_reference as reference,
     payment_date as date, notes as description, 0 as debit, amount as credit,
     0 as balance
     FROM payments WHERE ${whereClause.replace('tenant_id', 'tenant_id')}
     ORDER BY payment_date ASC`,
    params
  );

  return { invoices: invoices.rows, payments: payments.rows };
};

module.exports = { create, findById, findByPhone, findAll, update, checkIn, checkOut, getStatement };

const { query, transaction } = require('../db/pool');
const { v4: uuidv4 } = require('uuid');

// Create apartment
const create = async (data) => {
  const id = uuidv4();
  const result = await query(
    `INSERT INTO apartments (id, property_id, block, floor, apartment_number, payment_reference, 
     apartment_type, monthly_rent, security_deposit, service_charge, garbage_charge, water_charge, 
     occupancy_status, description)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING *`,
    [id, data.property_id, data.block, data.floor, data.apartment_number,
     data.payment_reference, data.apartment_type, data.monthly_rent || 0,
     data.security_deposit || 0, data.service_charge || 0, data.garbage_charge || 0,
     data.water_charge || 0, data.occupancy_status || 'vacant', data.description]
  );
  return result.rows[0];
};

// Find by ID
const findById = async (id) => {
  const result = await query(
    `SELECT a.*, p.name as property_name, p.code as property_code, t.full_name as tenant_name
     FROM apartments a
     LEFT JOIN properties p ON a.property_id = p.id
     LEFT JOIN tenants t ON a.current_tenant_id = t.id
     WHERE a.id = $1`,
    [id]
  );
  return result.rows[0];
};

// Find by payment reference
const findByPaymentReference = async (reference) => {
  const result = await query(
    `SELECT a.*, p.name as property_name, p.code as property_code, p.landlord_id,
     t.id as tenant_id, t.full_name as tenant_name
     FROM apartments a
     LEFT JOIN properties p ON a.property_id = p.id
     LEFT JOIN tenants t ON a.current_tenant_id = t.id
     WHERE a.payment_reference = $1 AND a.occupancy_status = 'occupied'`,
    [reference]
  );
  return result.rows[0];
};

// Get all apartments
const findAll = async ({ page = 1, limit = 50, propertyId = '', status = '', search = '', block = '' } = {}) => {
  const conditions = [];
  const params = [];
  let idx = 1;

  if (propertyId) {
    conditions.push(`a.property_id = $${idx}`);
    params.push(propertyId);
    idx++;
  }
  if (status) {
    conditions.push(`a.occupancy_status = $${idx}`);
    params.push(status);
    idx++;
  }
  if (block) {
    conditions.push(`a.block = $${idx}`);
    params.push(block);
    idx++;
  }
  if (search) {
    conditions.push(`(a.apartment_number ILIKE $${idx} OR a.payment_reference ILIKE $${idx} OR t.full_name ILIKE $${idx})`);
    params.push(`%${search}%`);
    idx++;
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const countResult = await query(
    `SELECT COUNT(*) FROM apartments a LEFT JOIN tenants t ON a.current_tenant_id = t.id ${whereClause}`,
    params
  );

  params.push(limit, (page - 1) * limit);
  const result = await query(
    `SELECT a.*, p.name as property_name, p.code as property_code, 
     t.full_name as tenant_name, t.phone as tenant_phone, t.id as current_tenant_id
     FROM apartments a
     LEFT JOIN properties p ON a.property_id = p.id
     LEFT JOIN tenants t ON a.current_tenant_id = t.id
     ${whereClause}
     ORDER BY p.code, a.block, a.apartment_number
     LIMIT $${params.length-1} OFFSET $${params.length}`,
    params
  );

  return {
    apartments: result.rows,
    total: parseInt(countResult.rows[0].count),
    page,
    totalPages: Math.ceil(parseInt(countResult.rows[0].count) / limit)
  };
};

// Update apartment
const update = async (id, data) => {
  const allowedFields = ['property_id','block','floor','apartment_number','payment_reference','apartment_type',
    'monthly_rent','security_deposit','service_charge','garbage_charge','water_charge','occupancy_status',
    'current_tenant_id','description'];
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
  const result = await query(`UPDATE apartments SET ${sets.join(', ')} WHERE id = $${idx} RETURNING *`, values);
  return result.rows[0];
};

// Delete apartment
const remove = async (id) => {
  await query('DELETE FROM apartments WHERE id = $1', [id]);
};

// Get blocks for a property
const getBlocks = async (propertyId) => {
  const result = await query(
    'SELECT DISTINCT block FROM apartments WHERE property_id = $1 AND block IS NOT NULL ORDER BY block',
    [propertyId]
  );
  return result.rows.map(r => r.block);
};

module.exports = { create, findById, findByPaymentReference, findAll, update, remove, getBlocks };

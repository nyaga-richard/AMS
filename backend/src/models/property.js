const { query, transaction } = require('../db/pool');
const { v4: uuidv4 } = require('uuid');

// Create property
const create = async (data) => {
  const id = uuidv4();
  const result = await query(
    `INSERT INTO properties (id, name, code, landlord_id, location, address, manager_id, caretaker_id, paybill_number, total_apartments, status, description)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`,
    [id, data.name, data.code, data.landlord_id, data.location, data.address,
     data.manager_id, data.caretaker_id, data.paybill_number, data.total_apartments || 0,
     data.status || 'active', data.description]
  );
  return result.rows[0];
};

// Get property by ID
const findById = async (id) => {
  const result = await query(
    `SELECT p.*, l.name as landlord_name
     FROM properties p
     LEFT JOIN landlords l ON p.landlord_id = l.id
     WHERE p.id = $1`,
    [id]
  );
  return result.rows[0];
};

// Get all properties
const findAll = async ({ page = 1, limit = 50, search = '', landlordId = '', status = '' } = {}) => {
  const conditions = [];
  const params = [];
  let idx = 1;

  if (search) {
    conditions.push(`(p.name ILIKE $${idx} OR p.code ILIKE $${idx})`);
    params.push(`%${search}%`);
    idx++;
  }
  if (landlordId) {
    conditions.push(`p.landlord_id = $${idx}`);
    params.push(landlordId);
    idx++;
  }
  if (status) {
    conditions.push(`p.status = $${idx}`);
    params.push(status);
    idx++;
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const countResult = await query(`SELECT COUNT(*) FROM properties p ${whereClause}`, params);

  params.push(limit, (page - 1) * limit);
  const result = await query(
    `SELECT p.*, l.name as landlord_name,
     (SELECT COUNT(*) FROM apartments a WHERE a.property_id = p.id) as apartment_count,
     (SELECT COUNT(*) FROM apartments a WHERE a.property_id = p.id AND a.occupancy_status = 'occupied') as occupied_count
     FROM properties p
     LEFT JOIN landlords l ON p.landlord_id = l.id
     ${whereClause}
     ORDER BY p.created_at DESC
     LIMIT $${params.length-1} OFFSET $${params.length}`,
    params
  );

  return {
    properties: result.rows,
    total: parseInt(countResult.rows[0].count),
    page,
    totalPages: Math.ceil(parseInt(countResult.rows[0].count) / limit)
  };
};

// Update property
const update = async (id, data) => {
  const allowedFields = ['name','code','landlord_id','location','address','manager_id','caretaker_id','paybill_number','total_apartments','status','description'];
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
  const result = await query(`UPDATE properties SET ${sets.join(', ')} WHERE id = $${idx} RETURNING *`, values);
  return result.rows[0];
};

// Delete property
const remove = async (id) => {
  await query('DELETE FROM properties WHERE id = $1', [id]);
};

// Get property stats
const getStats = async (propertyId) => {
  const result = await query(
    `SELECT 
      COUNT(*) as total_apartments,
      COUNT(*) FILTER (WHERE occupancy_status = 'occupied') as occupied,
      COUNT(*) FILTER (WHERE occupancy_status = 'vacant') as vacant,
      COUNT(*) FILTER (WHERE occupancy_status = 'reserved') as reserved,
      COALESCE(SUM(monthly_rent) FILTER (WHERE occupancy_status = 'occupied'), 0) as expected_rent
     FROM apartments WHERE property_id = $1`,
    [propertyId]
  );
  return result.rows[0];
};

module.exports = { create, findById, findAll, update, remove, getStats };

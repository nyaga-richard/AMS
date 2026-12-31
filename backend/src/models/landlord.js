const { pool, query, transaction } = require('../db/pool');
const { v4: uuidv4 } = require('uuid');

// Create landlord
const createLandlord = async (data) => {
  const result = await query(
    `INSERT INTO landlords (id, name, email, phone, national_id, kra_pin, address, 
     bank_name, bank_account, bank_branch, mpesa_phone, management_fee_type, 
     management_fee_value, status, notes)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) RETURNING *`,
    [uuidv4(), data.name, data.email, data.phone, data.national_id, data.kra_pin,
     data.address, data.bank_name, data.bank_account, data.bank_branch,
     data.mpesa_phone, data.management_fee_type || 'percentage',
     data.management_fee_value, data.status || 'active', data.notes]
  );
  return result.rows[0];
};

// Get landlord by ID
const findById = async (id) => {
  const result = await query('SELECT * FROM landlords WHERE id = $1', [id]);
  return result.rows[0];
};

// Get all landlords
const findAll = async ({ page = 1, limit = 20, search = '' } = {}) => {
  const offset = (page - 1) * limit;
  let where = '';
  const params = [];
  if (search) {
    where = `WHERE name ILIKE $1 OR email ILIKE $1 OR phone ILIKE $1`;
    params.push(`%${search}%`);
  }
  params.push(limit, offset);
  const result = await query(
    `SELECT * FROM landlords ${where} ORDER BY created_at DESC LIMIT $${params.length-1} OFFSET $${params.length}`,
    params
  );
  const countResult = await query(`SELECT COUNT(*) FROM landlords ${where}`, search ? [`%${search}%`] : []);
  return { landlords: result.rows, total: parseInt(countResult.rows[0].count), page, totalPages: Math.ceil(parseInt(countResult.rows[0].count) / limit) };
};

// Update landlord
const update = async (id, data) => {
  const allowedFields = ['name','email','phone','national_id','kra_pin','address','bank_name','bank_account','bank_branch','mpesa_phone','management_fee_type','management_fee_value','status','notes'];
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
  const result = await query(`UPDATE landlords SET ${sets.join(', ')} WHERE id = $${idx} RETURNING *`, values);
  return result.rows[0];
};

// Delete landlord
const remove = async (id) => {
  await query('DELETE FROM landlords WHERE id = $1', [id]);
};

module.exports = { createLandlord, findById, findAll, update, remove };

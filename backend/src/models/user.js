const { pool, query, getClient, transaction } = require('../db/pool');

// Get user by email
const findByEmail = async (email) => {
  const result = await query('SELECT * FROM users WHERE email = $1', [email]);
  return result.rows[0];
};

// Get user by ID
const findById = async (id) => {
  const result = await query('SELECT * FROM users WHERE id = $1', [id]);
  return result.rows[0];
};

// Create user
const create = async ({ email, name, phone, image }) => {
  const result = await query(
    `INSERT INTO users (email, name, phone, image) 
     VALUES ($1, $2, $3, $4) 
     RETURNING *`,
    [email, name, phone || null, image || null]
  );
  return result.rows[0];
};

// Update user
const update = async (id, data) => {
  const fields = [];
  const values = [];
  let idx = 1;

  for (const [key, value] of Object.entries(data)) {
    if (['email', 'name', 'phone', 'image', 'email_verified'].includes(key)) {
      fields.push(`${key} = $${idx}`);
      values.push(value);
      idx++;
    }
  }

  if (fields.length === 0) return findById(id);

  fields.push(`updated_at = NOW()`);
  values.push(id);

  const result = await query(
    `UPDATE users SET ${fields.join(', ')} WHERE id = $${idx} RETURNING *`,
    values
  );
  return result.rows[0];
};

// Get user roles
const getUserRoles = async (userId) => {
  const result = await query(
    `SELECT r.id, r.name, r.description 
     FROM user_roles ur 
     JOIN roles r ON ur.role_id = r.id 
     WHERE ur.user_id = $1`,
    [userId]
  );
  return result.rows;
};

// Assign role to user
const assignRole = async (userId, roleId) => {
  await query(
    `INSERT INTO user_roles (user_id, role_id) VALUES ($1, $2) 
     ON CONFLICT (user_id, role_id) DO NOTHING`,
    [userId, roleId]
  );
};

// Remove role from user
const removeRole = async (userId, roleId) => {
  await query(
    'DELETE FROM user_roles WHERE user_id = $1 AND role_id = $2',
    [userId, roleId]
  );
};

// Check if user has permission
const hasPermission = async (userId, permissionName) => {
  const result = await query(
    `SELECT 1 FROM user_roles ur
     JOIN role_permissions rp ON ur.role_id = rp.role_id
     JOIN permissions p ON rp.permission_id = p.id
     WHERE ur.user_id = $1 AND p.name = $2
     LIMIT 1`,
    [userId, permissionName]
  );
  return result.rows.length > 0;
};

// Check if user has role
const hasRole = async (userId, roleName) => {
  const result = await query(
    `SELECT 1 FROM user_roles ur
     JOIN roles r ON ur.role_id = r.id
     WHERE ur.user_id = $1 AND r.name = $2
     LIMIT 1`,
    [userId, roleName]
  );
  return result.rows.length > 0;
};

// Get all users
const findAll = async ({ page = 1, limit = 20, search = '' } = {}) => {
  const offset = (page - 1) * limit;
  let whereClause = '';
  const params = [];

  if (search) {
    whereClause = `WHERE u.name ILIKE $1 OR u.email ILIKE $1`;
    params.push(`%${search}%`);
  }

  const countResult = await query(
    `SELECT COUNT(*) FROM users u ${whereClause}`,
    params
  );

  params.push(limit, offset);
  const result = await query(
    `SELECT u.*, 
     COALESCE(json_agg(json_build_object('id', r.id, 'name', r.name, 'description', r.description)) 
       FILTER (WHERE r.id IS NOT NULL), '[]') as roles
     FROM users u
     LEFT JOIN user_roles ur ON u.id = ur.user_id
     LEFT JOIN roles r ON ur.role_id = r.id
     ${whereClause}
     GROUP BY u.id
     ORDER BY u.created_at DESC
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );

  return {
    users: result.rows,
    total: parseInt(countResult.rows[0].count),
    page,
    totalPages: Math.ceil(parseInt(countResult.rows[0].count) / limit)
  };
};

module.exports = {
  findByEmail,
  findById,
  create,
  update,
  getUserRoles,
  assignRole,
  removeRole,
  hasPermission,
  hasRole,
  findAll
};

const { query: dbQuery } = require('../db/pool');
const { v4: uuidv4 } = require('uuid');

// Generic audit log function
const logAction = async ({ userId, action, entityType, entityId, oldValues, newValues, description, ipAddress, userAgent }) => {
  try {
    await dbQuery(
      `INSERT INTO audit_logs (id, user_id, action, entity_type, entity_id, old_values, new_values, description, ip_address, user_agent)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [uuidv4(), userId, action, entityType, entityId, 
       oldValues ? JSON.stringify(oldValues) : null, 
       newValues ? JSON.stringify(newValues) : null,
       description, ipAddress, userAgent]
    );
  } catch (error) {
    console.error('Audit log error:', error.message);
  }
};

// Middleware to log actions
const auditMiddleware = (entityType, action) => {
  return async (req, res, next) => {
    const originalSend = res.json;
    res.json = function(data) {
      if (res.statusCode >= 200 && res.statusCode < 300) {
        logAction({
          userId: req.user?.id,
          action,
          entityType,
          entityId: req.params.id || data?.id,
          oldValues: action === 'update' ? req.body._oldValues : undefined,
          newValues: req.body,
          description: `${action} ${entityType}`,
          ipAddress: req.ip,
          userAgent: req.headers['user-agent']
        });
      }
      return originalSend.call(this, data);
    };
    next();
  };
};

// Get audit logs with filters
const getAuditLogs = async ({ userId, entityType, entityId, action, page = 1, limit = 50 } = {}) => {
  const conditions = [];
  const params = [];
  let idx = 1;

  if (userId) {
    conditions.push(`al.user_id = $${idx}`);
    params.push(userId);
    idx++;
  }
  if (entityType) {
    conditions.push(`al.entity_type = $${idx}`);
    params.push(entityType);
    idx++;
  }
  if (entityId) {
    conditions.push(`al.entity_id = $${idx}`);
    params.push(entityId);
    idx++;
  }
  if (action) {
    conditions.push(`al.action = $${idx}`);
    params.push(action);
    idx++;
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  
  const countResult = await dbQuery(
    `SELECT COUNT(*) FROM audit_logs al ${whereClause}`,
    params
  );

  params.push(limit, (page - 1) * limit);
  const result = await dbQuery(
    `SELECT al.*, u.name as user_name, u.email as user_email
     FROM audit_logs al
     LEFT JOIN users u ON al.user_id = u.id
     ${whereClause}
     ORDER BY al.created_at DESC
     LIMIT $${idx} OFFSET $${idx + 1}`,
    params
  );

  return {
    logs: result.rows,
    total: parseInt(countResult.rows[0].count),
    page,
    totalPages: Math.ceil(parseInt(countResult.rows[0].count) / limit)
  };
};

module.exports = { logAction, auditMiddleware, getAuditLogs };

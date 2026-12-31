const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../../middleware/auth');
const { query } = require('../../db/pool');
const { v4: uuidv4 } = require('uuid');
const { auditMiddleware, logAction } = require('../../middleware/audit');

// Get all expenses
router.get('/', authenticate, async (req, res) => {
  try {
    const { page = 1, limit = 50, propertyId, category, startDate, endDate, search } = req.query;
    const conditions = [];
    const params = [];
    let idx = 1;
    if (propertyId) { conditions.push(`e.property_id = $${idx}`); params.push(propertyId); idx++; }
    if (category) { conditions.push(`e.category_id = $${idx}`); params.push(category); idx++; }
    if (startDate) { conditions.push(`e.expense_date >= $${idx}`); params.push(startDate); idx++; }
    if (endDate) { conditions.push(`e.expense_date <= $${idx}`); params.push(endDate); idx++; }
    if (search) { conditions.push(`(e.description ILIKE $${idx} OR e.supplier ILIKE $${idx})`); params.push(`%${search}%`); idx++; }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const countR = await query(`SELECT COUNT(*) FROM expenses e ${where}`, params);
    params.push(limit, (page - 1) * limit);
    const result = await query(
      `SELECT e.*, ec.name as category_name, p.name as property_name, p.code as property_code
       FROM expenses e
       LEFT JOIN expense_categories ec ON e.category_id = ec.id
       LEFT JOIN properties p ON e.property_id = p.id
       ${where} ORDER BY e.expense_date DESC LIMIT $${params.length-1} OFFSET $${params.length}`,
      params
    );
    res.json({ expenses: result.rows, total: parseInt(countR.rows[0].count), page: parseInt(page), totalPages: Math.ceil(parseInt(countR.rows[0].count) / limit) });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get expense by ID
router.get('/:id', authenticate, async (req, res) => {
  try {
    const result = await query(
      `SELECT e.*, ec.name as category_name, p.name as property_name FROM expenses e
       LEFT JOIN expense_categories ec ON e.category_id = ec.id LEFT JOIN properties p ON e.property_id = p.id
       WHERE e.id = $1`, [req.params.id]
    );
    if (!result.rows[0]) return res.status(404).json({ error: 'Expense not found' });
    res.json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Create expense
router.post('/', authenticate, authorize('manage_expenses'), async (req, res) => {
  try {
    const id = uuidv4();
    const { property_id, apartment_id, category_id, expense_date, supplier, description, amount, payment_method, payment_reference } = req.body;
    const expNum = `EXP-${Date.now()}`;
    const result = await query(
      `INSERT INTO expenses (id, expense_number, property_id, apartment_id, category_id, expense_date, supplier, description, amount, payment_method, payment_reference, recorded_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`,
      [id, expNum, property_id, apartment_id, category_id, expense_date || new Date(), supplier, description, amount, payment_method, payment_reference, req.user.id]
    );
    await logAction({ userId: req.user.id, action: 'create', entityType: 'expense', entityId: id, description: `Expense created: KES ${amount}` });
    res.status(201).json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Approve expense
router.post('/:id/approve', authenticate, authorize('manage_expenses'), async (req, res) => {
  try {
    const result = await query(
      `UPDATE expenses SET approval_status = 'approved', approved_by = $1, approved_at = NOW(), updated_at = NOW() WHERE id = $2 RETURNING *`,
      [req.user.id, req.params.id]
    );
    if (!result.rows[0]) return res.status(404).json({ error: 'Expense not found' });
    res.json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get expense categories
router.get('/categories/list', authenticate, async (req, res) => {
  try {
    const result = await query('SELECT * FROM expense_categories ORDER BY name');
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;

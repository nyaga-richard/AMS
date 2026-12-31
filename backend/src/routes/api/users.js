const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../../middleware/auth');
const UserModel = require('../../models/user');
const { query } = require('../../db/pool');
const { logAction } = require('../../middleware/audit');

// Get all users
router.get('/', authenticate, authorize('manage_users'), async (req, res) => {
  try {
    const result = await UserModel.findAll(req.query);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get user by ID
router.get('/:id', authenticate, async (req, res) => {
  try {
    const user = await UserModel.findById(req.params.id);
    if (!user) return res.status(404).json({ error: 'User not found' });
    const roles = await UserModel.getUserRoles(user.id);
    res.json({ ...user, roles });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get all roles
router.get('/roles/list', authenticate, async (req, res) => {
  try {
    const result = await query('SELECT * FROM roles ORDER BY name');
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get all permissions
router.get('/permissions/list', authenticate, async (req, res) => {
  try {
    const result = await query('SELECT * FROM permissions ORDER BY resource, name');
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Assign role to user
router.post('/:id/roles', authenticate, authorize('manage_users'), async (req, res) => {
  try {
    const { role_id } = req.body;
    await UserModel.assignRole(req.params.id, role_id);
    await logAction({ userId: req.user.id, action: 'assign_role', entityType: 'user', entityId: req.params.id, newValues: { role_id }, description: `Role ${role_id} assigned to user ${req.params.id}` });
    res.json({ message: 'Role assigned' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Remove role from user
router.delete('/:id/roles/:roleId', authenticate, authorize('manage_users'), async (req, res) => {
  try {
    await UserModel.removeRole(req.params.id, req.params.roleId);
    res.json({ message: 'Role removed' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update user
router.put('/:id', authenticate, authorize('manage_users'), async (req, res) => {
  try {
    const user = await UserModel.update(req.params.id, req.body);
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json(user);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;

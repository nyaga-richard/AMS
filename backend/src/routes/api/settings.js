const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../../middleware/auth');
const { query } = require('../../db/pool');

// Get all settings
router.get('/', authenticate, async (req, res) => {
  try {
    const result = await query('SELECT * FROM system_settings ORDER BY category, setting_key');
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get setting by key
router.get('/:key', authenticate, async (req, res) => {
  try {
    const result = await query('SELECT * FROM system_settings WHERE setting_key = $1', [req.params.key]);
    if (!result.rows[0]) return res.status(404).json({ error: 'Setting not found' });
    res.json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update setting
router.put('/:key', authenticate, authorize('manage_settings'), async (req, res) => {
  try {
    const { value } = req.body;
    const result = await query(
      `UPDATE system_settings SET setting_value = $1, updated_by = $2, updated_at = NOW() WHERE setting_key = $3 RETURNING *`,
      [value, req.user.id, req.params.key]
    );
    if (!result.rows[0]) return res.status(404).json({ error: 'Setting not found' });
    res.json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Bulk update settings
router.put('/', authenticate, authorize('manage_settings'), async (req, res) => {
  try {
    const { settings } = req.body; // array of {key, value}
    for (const s of settings) {
      await query(
        `UPDATE system_settings SET setting_value = $1, updated_by = $2, updated_at = NOW() WHERE setting_key = $3`,
        [s.value, req.user.id, s.key]
      );
    }
    res.json({ message: 'Settings updated' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;

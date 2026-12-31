const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../../middleware/auth');
const { getAuditLogs } = require('../../middleware/audit');

// Get audit logs
router.get('/', authenticate, authorize('view_audit_logs'), async (req, res) => {
  try {
    const result = await getAuditLogs(req.query);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;

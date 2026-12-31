const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../../middleware/auth');
const TenantModel = require('../../models/tenant');
const { auditMiddleware } = require('../../middleware/audit');

// Get all tenants
router.get('/', authenticate, async (req, res) => {
  try {
    const result = await TenantModel.findAll(req.query);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get tenant by ID
router.get('/:id', authenticate, async (req, res) => {
  try {
    const tenant = await TenantModel.findById(req.params.id);
    if (!tenant) return res.status(404).json({ error: 'Tenant not found' });
    res.json(tenant);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Create tenant
router.post('/', authenticate, authorize('manage_tenants'), auditMiddleware('tenant', 'create'), async (req, res) => {
  try {
    const tenant = await TenantModel.create(req.body);
    res.status(201).json(tenant);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update tenant
router.put('/:id', authenticate, authorize('manage_tenants'), auditMiddleware('tenant', 'update'), async (req, res) => {
  try {
    const tenant = await TenantModel.update(req.params.id, req.body);
    if (!tenant) return res.status(404).json({ error: 'Tenant not found' });
    res.json(tenant);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Check-in tenant
router.post('/:id/check-in', authenticate, authorize('manage_tenants'), async (req, res) => {
  try {
    const { apartment_id, lease_data } = req.body;
    const result = await TenantModel.checkIn({ tenantId: req.params.id, apartmentId: apartment_id, leaseData: lease_data });
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Check-out tenant
router.post('/:id/check-out', authenticate, authorize('manage_tenants'), async (req, res) => {
  try {
    const { apartment_id, reason } = req.body;
    const result = await TenantModel.checkOut({ tenantId: req.params.id, apartmentId: apartment_id, reason });
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get tenant statement
router.get('/:id/statement', authenticate, async (req, res) => {
  try {
    const statement = await TenantModel.getStatement(req.params.id, req.query);
    res.json(statement);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;

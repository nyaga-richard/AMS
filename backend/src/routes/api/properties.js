const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../../middleware/auth');
const PropertyModel = require('../../models/property');
const { auditMiddleware } = require('../../middleware/audit');

// Get all properties
router.get('/', authenticate, async (req, res) => {
  try {
    const result = await PropertyModel.findAll(req.query);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get property by ID
router.get('/:id', authenticate, async (req, res) => {
  try {
    const property = await PropertyModel.findById(req.params.id);
    if (!property) return res.status(404).json({ error: 'Property not found' });
    const stats = await PropertyModel.getStats(req.params.id);
    res.json({ ...property, stats });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Create property
router.post('/', authenticate, authorize('manage_properties'), auditMiddleware('property', 'create'), async (req, res) => {
  try {
    const property = await PropertyModel.create(req.body);
    res.status(201).json(property);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update property
router.put('/:id', authenticate, authorize('manage_properties'), auditMiddleware('property', 'update'), async (req, res) => {
  try {
    const property = await PropertyModel.update(req.params.id, req.body);
    if (!property) return res.status(404).json({ error: 'Property not found' });
    res.json(property);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Delete property
router.delete('/:id', authenticate, authorize('manage_properties'), async (req, res) => {
  try {
    await PropertyModel.remove(req.params.id);
    res.json({ message: 'Property deleted' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get property stats
router.get('/:id/stats', authenticate, async (req, res) => {
  try {
    const stats = await PropertyModel.getStats(req.params.id);
    res.json(stats);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;

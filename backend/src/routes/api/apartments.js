const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../../middleware/auth');
const ApartmentModel = require('../../models/apartment');
const { auditMiddleware } = require('../../middleware/audit');

// Get all apartments
router.get('/', authenticate, async (req, res) => {
  try {
    const result = await ApartmentModel.findAll(req.query);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get apartment by ID
router.get('/:id', authenticate, async (req, res) => {
  try {
    const apartment = await ApartmentModel.findById(req.params.id);
    if (!apartment) return res.status(404).json({ error: 'Apartment not found' });
    res.json(apartment);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Create apartment
router.post('/', authenticate, authorize('manage_apartments'), auditMiddleware('apartment', 'create'), async (req, res) => {
  try {
    const apartment = await ApartmentModel.create(req.body);
    res.status(201).json(apartment);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update apartment
router.put('/:id', authenticate, authorize('manage_apartments'), auditMiddleware('apartment', 'update'), async (req, res) => {
  try {
    const apartment = await ApartmentModel.update(req.params.id, req.body);
    if (!apartment) return res.status(404).json({ error: 'Apartment not found' });
    res.json(apartment);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Delete apartment
router.delete('/:id', authenticate, authorize('manage_apartments'), async (req, res) => {
  try {
    await ApartmentModel.remove(req.params.id);
    res.json({ message: 'Apartment deleted' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get blocks for property
router.get('/property/:propertyId/blocks', authenticate, async (req, res) => {
  try {
    const blocks = await ApartmentModel.getBlocks(req.params.propertyId);
    res.json(blocks);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Find by payment reference
router.get('/reference/:reference', authenticate, async (req, res) => {
  try {
    const apartment = await ApartmentModel.findByPaymentReference(req.params.reference);
    if (!apartment) return res.status(404).json({ error: 'Apartment not found for this reference' });
    res.json(apartment);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;

const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../../middleware/auth');
const LandlordModel = require('../../models/landlord');
const { auditMiddleware } = require('../../middleware/audit');

// Get all landlords
router.get('/', authenticate, async (req, res) => {
  try {
    const result = await LandlordModel.findAll(req.query);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get landlord by ID
router.get('/:id', authenticate, async (req, res) => {
  try {
    const landlord = await LandlordModel.findById(req.params.id);
    if (!landlord) return res.status(404).json({ error: 'Landlord not found' });
    res.json(landlord);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Create landlord
router.post('/', authenticate, authorize('manage_landlords'), auditMiddleware('landlord', 'create'), async (req, res) => {
  try {
    const landlord = await LandlordModel.createLandlord(req.body);
    res.status(201).json(landlord);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update landlord
router.put('/:id', authenticate, authorize('manage_landlords'), auditMiddleware('landlord', 'update'), async (req, res) => {
  try {
    const landlord = await LandlordModel.update(req.params.id, req.body);
    if (!landlord) return res.status(404).json({ error: 'Landlord not found' });
    res.json(landlord);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Delete landlord
router.delete('/:id', authenticate, authorize('manage_landlords'), async (req, res) => {
  try {
    await LandlordModel.remove(req.params.id);
    res.json({ message: 'Landlord deleted' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;

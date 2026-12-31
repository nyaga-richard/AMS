const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../../middleware/auth');
const PaymentModel = require('../../models/payment');
const { auditMiddleware, logAction } = require('../../middleware/audit');

// Get all payments
router.get('/', authenticate, async (req, res) => {
  try {
    const result = await PaymentModel.findAll(req.query);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get payment by ID
router.get('/:id', authenticate, async (req, res) => {
  try {
    const payment = await PaymentModel.findById(req.params.id);
    if (!payment) return res.status(404).json({ error: 'Payment not found' });
    const allocations = await PaymentModel.getAllocations(req.params.id);
    res.json({ ...payment, allocations });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Record payment (manual)
router.post('/', authenticate, authorize('manage_payments'), async (req, res) => {
  try {
    const result = await PaymentModel.recordPayment({
      ...req.body,
      recorded_by: req.user.id
    });
    await logAction({
      userId: req.user.id,
      action: 'payment',
      entityType: 'payment',
      entityId: result.payment.id,
      newValues: { amount: result.payment.amount, method: result.payment.payment_method },
      description: `Payment recorded: KES ${result.payment.amount}`
    });
    res.status(201).json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get payment allocations
router.get('/:id/allocations', authenticate, async (req, res) => {
  try {
    const allocations = await PaymentModel.getAllocations(req.params.id);
    res.json(allocations);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Reverse payment
router.post('/:id/reverse', authenticate, authorize('manage_payments'), async (req, res) => {
  try {
    const { reason } = req.body;
    if (!reason) return res.status(400).json({ error: 'Reason for reversal is required' });
    
    const result = await PaymentModel.reversePayment(req.params.id, reason, req.user.id);
    await logAction({
      userId: req.user.id,
      action: 'reverse_payment',
      entityType: 'payment',
      entityId: req.params.id,
      description: `Payment reversed: ${reason}`
    });
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Daily collections
router.get('/reports/daily/:date', authenticate, async (req, res) => {
  try {
    const data = await PaymentModel.getDailyCollections(req.params.date);
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Monthly collections
router.get('/reports/monthly/:year/:month', authenticate, async (req, res) => {
  try {
    const data = await PaymentModel.getMonthlyCollections(parseInt(req.params.year), parseInt(req.params.month));
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;

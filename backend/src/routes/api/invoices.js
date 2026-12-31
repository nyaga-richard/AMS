const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../../middleware/auth');
const InvoiceModel = require('../../models/invoice');
const { auditMiddleware } = require('../../middleware/audit');

// Get all invoices
router.get('/', authenticate, async (req, res) => {
  try {
    const result = await InvoiceModel.findAll(req.query);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get invoice by ID
router.get('/:id', authenticate, async (req, res) => {
  try {
    const invoice = await InvoiceModel.findById(req.params.id);
    if (!invoice) return res.status(404).json({ error: 'Invoice not found' });
    res.json(invoice);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Create invoice
router.post('/', authenticate, authorize('manage_invoices'), auditMiddleware('invoice', 'create'), async (req, res) => {
  try {
    const invoice = await InvoiceModel.create(req.body);
    res.status(201).json(invoice);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Generate monthly invoices
router.post('/generate-monthly', authenticate, authorize('manage_invoices'), async (req, res) => {
  try {
    const { month, year } = req.body;
    const m = month || new Date().getMonth() + 1;
    const y = year || new Date().getFullYear();
    const result = await InvoiceModel.generateMonthlyInvoices(m, y);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Check duplicate
router.get('/check-duplicate/:apartmentId/:month/:year', authenticate, async (req, res) => {
  try {
    const isDuplicate = await InvoiceModel.checkDuplicate(
      req.params.apartmentId,
      parseInt(req.params.month),
      parseInt(req.params.year)
    );
    res.json({ isDuplicate });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Mark overdue invoices
router.post('/mark-overdue', authenticate, authorize('manage_invoices'), async (req, res) => {
  try {
    const count = await InvoiceModel.markOverdue();
    res.json({ updated: count });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;

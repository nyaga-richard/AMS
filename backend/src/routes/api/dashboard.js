const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../../middleware/auth');
const DashboardModel = require('../../models/dashboard');

// Get dashboard summary
router.get('/summary', authenticate, async (req, res) => {
  try {
    const summary = await DashboardModel.getDashboardSummary(req.query);
    res.json(summary);
  } catch (error) {
    console.error('Dashboard summary error:', error);
    res.status(500).json({ error: 'Failed to get dashboard summary' });
  }
});

// Monthly collection chart
router.get('/chart/monthly-collection', authenticate, async (req, res) => {
  try {
    const year = parseInt(req.query.year) || new Date().getFullYear();
    const data = await DashboardModel.getMonthlyCollectionChart(year, req.query.propertyId);
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: 'Failed to get chart data' });
  }
});

// Outstanding by property
router.get('/chart/outstanding-by-property', authenticate, async (req, res) => {
  try {
    const data = await DashboardModel.getOutstandingByProperty();
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: 'Failed to get data' });
  }
});

// Occupancy by property
router.get('/chart/occupancy', authenticate, async (req, res) => {
  try {
    const data = await DashboardModel.getOccupancyByProperty();
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: 'Failed to get data' });
  }
});

// Arrears ageing
router.get('/chart/arrears-ageing', authenticate, async (req, res) => {
  try {
    const data = await DashboardModel.getArrearsAgeing();
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: 'Failed to get data' });
  }
});

// Income vs expenses
router.get('/chart/income-vs-expenses', authenticate, async (req, res) => {
  try {
    const year = parseInt(req.query.year) || new Date().getFullYear();
    const data = await DashboardModel.getIncomeVsExpenses(year);
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: 'Failed to get data' });
  }
});

// Payment register
router.get('/payment-register', authenticate, async (req, res) => {
  try {
    const month = parseInt(req.query.month) || (new Date().getMonth() + 1);
    const year = parseInt(req.query.year) || new Date().getFullYear();
    const data = await DashboardModel.getPaymentRegister(month, year, req.query.propertyId);
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: 'Failed to get payment register' });
  }
});

module.exports = router;

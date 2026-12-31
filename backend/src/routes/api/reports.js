const express = require('express');
const router = express.Router();
const { authenticate } = require('../../middleware/auth');
const { query } = require('../../db/pool');
const ExcelJS = require('exceljs');
const PDFDocument = require('pdfkit');

// Rent collection register
router.get('/rent-collection', authenticate, async (req, res) => {
  try {
    const { month, year, propertyId } = req.query;
    const m = parseInt(month) || new Date().getMonth() + 1;
    const y = parseInt(year) || new Date().getFullYear();

    const params = [m, y];
    let condition = '';
    if (propertyId) { condition = 'AND a.property_id = $3'; params.push(propertyId); }

    const result = await query(
      `SELECT a.apartment_number, a.payment_reference, a.block, t.full_name as tenant_name,
       a.monthly_rent, p.name as property_name,
       COALESCE(ri.total_amount, 0) as invoiced,
       COALESCE(ri.amount_paid, 0) as paid,
       COALESCE(ri.outstanding_balance, 0) as balance,
       COALESCE(ri.status, 'none') as status
       FROM apartments a
       LEFT JOIN tenants t ON a.current_tenant_id = t.id
       LEFT JOIN properties p ON a.property_id = p.id
       LEFT JOIN rent_invoices ri ON ri.apartment_id = a.id AND ri.billing_month = $1 AND ri.billing_year = $2
       WHERE 1=1 ${condition}
       ORDER BY p.code, a.block, a.apartment_number`,
      params
    );
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Outstanding rent report
router.get('/outstanding', authenticate, async (req, res) => {
  try {
    const { propertyId } = req.query;
    const params = [];
    let condition = '';
    if (propertyId) { condition = 'WHERE ri.property_id = $1'; params.push(propertyId); }
    const result = await query(
      `SELECT ri.invoice_number, ri.billing_month, ri.billing_year, ri.total_amount, ri.amount_paid, ri.outstanding_balance, ri.status,
       t.full_name as tenant_name, a.apartment_number, p.name as property_name
       FROM rent_invoices ri
       JOIN tenants t ON ri.tenant_id = t.id
       JOIN apartments a ON ri.apartment_id = a.id
       JOIN properties p ON ri.property_id = p.id
       ${condition}
       WHERE ri.status IN ('unpaid', 'partial', 'overdue')
       ORDER BY ri.outstanding_balance DESC`,
      params
    );
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Occupancy report
router.get('/occupancy', authenticate, async (req, res) => {
  try {
    const result = await query(
      `SELECT p.name as property_name, p.code,
       COUNT(*) as total,
       COUNT(*) FILTER (WHERE a.occupancy_status = 'occupied') as occupied,
       COUNT(*) FILTER (WHERE a.occupancy_status = 'vacant') as vacant,
       COUNT(*) FILTER (WHERE a.occupancy_status = 'reserved') as reserved,
       COUNT(*) FILTER (WHERE a.occupancy_status = 'under_maintenance') as maintenance
       FROM apartments a JOIN properties p ON a.property_id = p.id
       GROUP BY p.id, p.name, p.code ORDER BY p.name`
    );
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Export to Excel
router.get('/export/excel/:type', authenticate, async (req, res) => {
  try {
    const { type } = req.params;
    const workbook = new ExcelJS.Workbook();
    
    if (type === 'rent-collection') {
      const sheet = workbook.addWorksheet('Rent Collection');
      sheet.columns = [
        { header: 'Property', key: 'property_name', width: 20 },
        { header: 'Apartment', key: 'apartment_number', width: 12 },
        { header: 'Reference', key: 'payment_reference', width: 15 },
        { header: 'Tenant', key: 'tenant_name', width: 25 },
        { header: 'Rent', key: 'monthly_rent', width: 12 },
        { header: 'Invoiced', key: 'invoiced', width: 12 },
        { header: 'Paid', key: 'paid', width: 12 },
        { header: 'Balance', key: 'balance', width: 12 },
        { header: 'Status', key: 'status', width: 12 },
      ];
      
      const m = parseInt(req.query.month) || new Date().getMonth() + 1;
      const y = parseInt(req.query.year) || new Date().getFullYear();
      const params = [m, y];
      let condition = '';
      if (req.query.propertyId) { condition = 'AND a.property_id = $3'; params.push(req.query.propertyId); }
      
      const result = await query(
        `SELECT a.apartment_number, a.payment_reference, t.full_name as tenant_name,
         a.monthly_rent, p.name as property_name,
         COALESCE(ri.total_amount, 0) as invoiced, COALESCE(ri.amount_paid, 0) as paid,
         COALESCE(ri.outstanding_balance, 0) as balance, COALESCE(ri.status, 'none') as status
         FROM apartments a LEFT JOIN tenants t ON a.current_tenant_id = t.id
         LEFT JOIN properties p ON a.property_id = p.id
         LEFT JOIN rent_invoices ri ON ri.apartment_id = a.id AND ri.billing_month = $1 AND ri.billing_year = $2
         WHERE 1=1 ${condition} ORDER BY p.code, a.block, a.apartment_number`,
        params
      );

      for (const row of result.rows) {
        const wsRow = sheet.addRow(row);
        // Conditional formatting via fill
        if (row.status === 'paid') wsRow.font = { color: { argb: 'FF006600' } };
        else if (row.status === 'partial') wsRow.font = { color: { argb: 'FFCC6600' } };
        else if (row.status === 'unpaid' || row.status === 'overdue') wsRow.font = { color: { argb: 'FFCC0000' } };
      }
    } else if (type === 'payments') {
      const sheet = workbook.addWorksheet('Payments');
      sheet.columns = [
        { header: 'Date', key: 'payment_date', width: 15 },
        { header: 'Reference', key: 'payment_reference', width: 20 },
        { header: 'M-Pesa Ref', key: 'mpesa_transaction_id', width: 18 },
        { header: 'Tenant', key: 'tenant_name', width: 25 },
        { header: 'Apartment', key: 'apartment_number', width: 12 },
        { header: 'Amount', key: 'amount', width: 12 },
        { header: 'Method', key: 'payment_method', width: 12 },
        { header: 'Status', key: 'status', width: 12 },
      ];
      
      const params = [];
      let condition = '';
      if (req.query.startDate) { condition += ' AND payment_date >= $1'; params.push(req.query.startDate); }
      if (req.query.endDate) { condition += ` AND payment_date <= $${params.length+1}`; params.push(req.query.endDate); }
      
      const result = await query(
        `SELECT p.*, t.full_name as tenant_name, a.apartment_number
         FROM payments p LEFT JOIN tenants t ON p.tenant_id = t.id LEFT JOIN apartments a ON p.apartment_id = a.id
         WHERE 1=1 ${condition} ORDER BY p.payment_date DESC`,
        params
      );
      for (const row of result.rows) sheet.addRow(row);
    }
    
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename=${type}-${Date.now()}.xlsx`);
    await workbook.xlsx.write(res);
    res.end();
  } catch (error) {
    console.error('Export error:', error);
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;

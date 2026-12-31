const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../../middleware/auth');
const { query, transaction } = require('../../db/pool');
const { v4: uuidv4 } = require('uuid');

// Chart of accounts
router.get('/chart-of-accounts', authenticate, async (req, res) => {
  try {
    const result = await query('SELECT * FROM chart_of_accounts ORDER BY account_code');
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Journal entries
router.get('/journal-entries', authenticate, async (req, res) => {
  try {
    const { page = 1, limit = 50, startDate, endDate } = req.query;
    const conditions = [];
    const params = [];
    let idx = 1;
    if (startDate) { conditions.push(`je.entry_date >= $${idx}`); params.push(startDate); idx++; }
    if (endDate) { conditions.push(`je.entry_date <= $${idx}`); params.push(endDate); idx++; }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    params.push(limit, (page-1)*limit);
    const result = await query(
      `SELECT je.*, u.name as created_by_name FROM journal_entries je
       LEFT JOIN users u ON je.created_by = u.id ${where} ORDER BY je.entry_date DESC LIMIT $${params.length-1} OFFSET $${params.length}`,
      params
    );
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Create journal entry (manual)
router.post('/journal-entries', authenticate, authorize('manage_accounting'), async (req, res) => {
  try {
    const { entry_date, description, reference_type, reference_id, lines } = req.body;
    const entryId = uuidv4();
    const entryNum = `JE-${Date.now()}`;
    
    // Validate debits = credits
    const totalDebit = lines.reduce((sum, l) => sum + parseFloat(l.debit || 0), 0);
    const totalCredit = lines.reduce((sum, l) => sum + parseFloat(l.credit || 0), 0);
    
    if (Math.abs(totalDebit - totalCredit) > 0.01) {
      return res.status(400).json({ error: 'Debits must equal credits' });
    }

    await transaction(async (client) => {
      await client.query(
        `INSERT INTO journal_entries (id, entry_number, entry_date, description, reference_type, reference_id, total_debit, total_credit, created_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [entryId, entryNum, entry_date || new Date(), description, reference_type, reference_id, totalDebit, totalCredit, req.user.id]
      );

      for (const line of lines) {
        await client.query(
          `INSERT INTO journal_lines (id, journal_entry_id, account_id, debit, credit, description)
           VALUES ($1,$2,$3,$4,$5,$6)`,
          [uuidv4(), entryId, line.account_id, line.debit || 0, line.credit || 0, line.description]
        );
      }
    });

    res.status(201).json({ id: entryId, entry_number: entryNum });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Trial Balance
router.get('/trial-balance', authenticate, async (req, res) => {
  try {
    const result = await query(
      `SELECT ca.account_code, ca.account_name, ca.account_type,
       COALESCE(SUM(jl.debit), 0) as total_debit,
       COALESCE(SUM(jl.credit), 0) as total_credit,
       COALESCE(SUM(jl.debit), 0) - COALESCE(SUM(jl.credit), 0) as balance
       FROM chart_of_accounts ca
       LEFT JOIN journal_lines jl ON ca.id = jl.account_id
       LEFT JOIN journal_entries je ON jl.journal_entry_id = je.id AND je.status = 'posted'
       WHERE ca.is_active = true
       GROUP BY ca.id, ca.account_code, ca.account_name, ca.account_type
       ORDER BY ca.account_code`
    );
    
    const totalDebit = result.rows.reduce((s, r) => s + parseFloat(r.total_debit), 0);
    const totalCredit = result.rows.reduce((s, r) => s + parseFloat(r.total_credit), 0);
    
    res.json({ accounts: result.rows, totalDebit, totalCredit, balanced: Math.abs(totalDebit - totalCredit) < 0.01 });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Income statement
router.get('/income-statement', authenticate, async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const conditions = ["je.status = 'posted'"];
    const params = [];
    let idx = 1;
    if (startDate) { conditions.push(`je.entry_date >= $${idx}`); params.push(startDate); idx++; }
    if (endDate) { conditions.push(`je.entry_date <= $${idx}`); params.push(endDate); idx++; }

    const where = `WHERE ${conditions.join(' AND ')}`;
    const result = await query(
      `SELECT ca.account_code, ca.account_name, ca.account_type,
       COALESCE(SUM(jl.credit), 0) - COALESCE(SUM(jl.debit), 0) as amount
       FROM chart_of_accounts ca
       LEFT JOIN journal_lines jl ON ca.id = jl.account_id
       LEFT JOIN journal_entries je ON jl.journal_entry_id = je.id ${where}
       WHERE ca.account_type IN ('income', 'expense')
       GROUP BY ca.id, ca.account_code, ca.account_name, ca.account_type
       ORDER BY ca.account_code`
    );

    const income = result.rows.filter(r => r.account_type === 'income').reduce((s, r) => s + parseFloat(r.amount), 0);
    const expenses = result.rows.filter(r => r.account_type === 'expense').reduce((s, r) => s + parseFloat(r.amount), 0);
    
    res.json({ accounts: result.rows, totalIncome: income, totalExpenses: expenses, netIncome: income - expenses });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Bank accounts
router.get('/bank-accounts', authenticate, async (req, res) => {
  try {
    const result = await query('SELECT * FROM bank_accounts ORDER BY bank_name');
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;

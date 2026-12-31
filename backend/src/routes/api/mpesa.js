const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../../middleware/auth');
const mpesaService = require('../../services/mpesa');
const { query } = require('../../db/pool');
const { v4: uuidv4 } = require('uuid');

// M-Pesa account configuration
router.get('/accounts', authenticate, authorize('manage_mpesa'), async (req, res) => {
  try {
    const result = await query('SELECT id, name, environment, shortcode, confirmation_url, validation_url, property_id, landlord_id, is_default, status, created_at FROM mpesa_accounts ORDER BY created_at DESC');
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Create M-Pesa account configuration
router.post('/accounts', authenticate, authorize('manage_mpesa'), async (req, res) => {
  try {
    const { name, environment, shortcode, consumer_key, consumer_secret, passkey, initiator_name, security_credential, confirmation_url, validation_url, property_id, landlord_id } = req.body;
    const result = await query(
      `INSERT INTO mpesa_accounts (id, name, environment, shortcode, consumer_key, consumer_secret, passkey, initiator_name, security_credential, confirmation_url, validation_url, property_id, landlord_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING id, name, environment, shortcode, status`,
      [uuidv4(), name, environment || 'sandbox', shortcode, consumer_key, consumer_secret, passkey, initiator_name, security_credential, confirmation_url, validation_url, property_id, landlord_id]
    );
    res.status(201).json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Register C2B URLs
router.post('/register-urls', authenticate, authorize('manage_mpesa'), async (req, res) => {
  try {
    const { account_id } = req.body;
    let account = null;
    if (account_id) {
      const accResult = await query('SELECT * FROM mpesa_accounts WHERE id = $1', [account_id]);
      account = accResult.rows[0];
    }
    const result = await mpesaService.registerUrls(account);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// C2B Confirmation callback (public - called by Safaricom)
router.post('/confirmation', express.json(), async (req, res) => {
  try {
    console.log('M-Pesa Confirmation received:', JSON.stringify(req.body));
    const result = await mpesaService.processConfirmation(req.body);
    res.json({ ResultCode: 0, ResultDesc: 'Success' });
  } catch (error) {
    console.error('Confirmation processing error:', error);
    res.json({ ResultCode: 1, ResultDesc: 'Failed' });
  }
});

// C2B Validation callback (public - called by Safaricom)
router.post('/validation', express.json(), async (req, res) => {
  try {
    console.log('M-Pesa Validation received:', JSON.stringify(req.body));
    const result = await mpesaService.processValidation(req.body);
    res.json(result);
  } catch (error) {
    console.error('Validation processing error:', error);
    res.json({ ResultCode: 0, ResultDesc: 'Accepted' });
  }
});

// STK Push
router.post('/stk-push', authenticate, async (req, res) => {
  try {
    const { phone_number, amount, account_reference, description, account_id } = req.body;
    let account = null;
    if (account_id) {
      const accResult = await query('SELECT * FROM mpesa_accounts WHERE id = $1', [account_id]);
      account = accResult.rows[0];
    }
    const result = await mpesaService.stkPush({
      phoneNumber: phone_number,
      amount,
      accountReference: account_reference,
      transactionDesc: description,
      account
    });
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// STK Push callback
router.post('/stk-callback', express.json(), async (req, res) => {
  try {
    console.log('STK Callback:', JSON.stringify(req.body));
    // Process STK push result
    const { ResultCode, ResultDesc, CheckoutRequestID, CallbackMetadata } = req.body;
    if (ResultCode === 0 && CallbackMetadata) {
      // Extract payment details from callback metadata
      const items = {};
      for (const item of CallbackMetadata.Item) {
        items[item.Name] = item.Value;
      }
      // This would trigger the same flow as a C2B confirmation
      console.log('STK Push successful:', items);
    }
    res.json({ ResultCode: 0, ResultDesc: 'Accepted' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Transaction status query
router.post('/transaction-status', authenticate, authorize('manage_mpesa'), async (req, res) => {
  try {
    const { transaction_id, account_id } = req.body;
    let account = null;
    if (account_id) {
      const accResult = await query('SELECT * FROM mpesa_accounts WHERE id = $1', [account_id]);
      account = accResult.rows[0];
    }
    const result = await mpesaService.transactionStatus({ transactionId: transaction_id, account });
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get all M-Pesa transactions
router.get('/transactions', authenticate, async (req, res) => {
  try {
    const result = await mpesaService.getTransactions(req.query);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get unallocated payments
router.get('/unallocated', authenticate, async (req, res) => {
  try {
    const result = await mpesaService.getUnallocatedPayments(req.query);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Allocate unallocated payment
router.post('/unallocated/:id/allocate', authenticate, authorize('manage_payments'), async (req, res) => {
  try {
    const { tenant_id } = req.body;
    const result = await mpesaService.allocateUnallocatedPayment(req.params.id, tenant_id, req.user.id);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;

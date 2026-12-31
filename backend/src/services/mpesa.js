const axios = require('axios');
const crypto = require('crypto');
const { query, transaction } = require('../db/pool');
const { v4: uuidv4 } = require('uuid');
const PaymentModel = require('../models/payment');
const ApartmentModel = require('../models/apartment');
const config = require('../config');

class MpesaService {
  constructor() {
    this.baseUrl = config.mpesa.environment === 'production'
      ? 'https://api.safaricom.co.ke'
      : 'https://sandbox.safaricom.co.ke';
  }

  // Get OAuth access token
  async getAccessToken(account = null) {
    const consumerKey = account?.consumer_key || config.mpesa.consumerKey;
    const consumerSecret = account?.consumer_secret || config.mpesa.consumerSecret;

    if (!consumerKey || !consumerSecret) {
      throw new Error('M-Pesa credentials not configured');
    }

    const auth = Buffer.from(`${consumerKey}:${consumerSecret}`).toString('base64');
    
    try {
      const response = await axios.get(`${this.baseUrl}/oauth/v1/generate?grant_type=client_credentials`, {
        headers: { Authorization: `Basic ${auth}` }
      });
      return response.data.access_token;
    } catch (error) {
      throw new Error(`Failed to get M-Pesa access token: ${error.message}`);
    }
  }

  // Register C2B URLs
  async registerUrls(account) {
    const token = await this.getAccessToken(account);
    const confirmationUrl = account?.confirmation_url || `${config.mpesa.callbackUrl}/confirmation`;
    const validationUrl = account?.validation_url || `${config.mpesa.callbackUrl}/validation`;

    try {
      const response = await axios.post(`${this.baseUrl}/mpesa/c2b/v1/registerurl`, {
        ShortCode: account?.shortcode || config.mpesa.shortcode,
        ResponseType: 'Completed',
        ConfirmationURL: confirmationUrl,
        ValidationURL: validationUrl
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      return response.data;
    } catch (error) {
      throw new Error(`Failed to register C2B URLs: ${error.response?.data || error.message}`);
    }
  }

  // Process C2B Confirmation callback
  async processConfirmation(body) {
    // Record callback for audit
    const callbackId = uuidv4();
    await query(
      `INSERT INTO mpesa_callbacks (id, callback_type, mpesa_transaction_id, raw_body, processed)
       VALUES ($1, 'confirmation', $2, $3, false)`,
      [callbackId, body.TransID, JSON.stringify(body)]
    );

    try {
      // Check for duplicate transaction
      const existing = await PaymentModel.findByMpesaTransactionId(body.TransID);
      if (existing) {
        await query(`UPDATE mpesa_callbacks SET processed = true, error_message = 'Duplicate transaction' WHERE id = $1`, [callbackId]);
        return { status: 'duplicate', message: 'Transaction already processed' };
      }

      // Also check mpesa_transactions table
      const existingTxn = await query(
        'SELECT id FROM mpesa_transactions WHERE trans_id = $1',
        [body.TransID]
      );
      if (existingTxn.rows.length > 0) {
        await query(`UPDATE mpesa_callbacks SET processed = true, error_message = 'Duplicate in mpesa_transactions' WHERE id = $1`, [callbackId]);
        return { status: 'duplicate', message: 'Transaction already exists' };
      }

      // Parse the transaction
      const transTime = this.parseMpesaTime(body.TransTime);
      const billRef = body.BillRefNumber?.trim();

      // Find the apartment by payment reference
      let apartment = null;
      let tenantId = null;
      let propertyId = null;
      let allocationStatus = 'pending';

      if (billRef) {
        apartment = await ApartmentModel.findByPaymentReference(billRef.toUpperCase());
        if (apartment) {
          tenantId = apartment.tenant_id;
          propertyId = apartment.property_id;
          allocationStatus = 'matched';
        } else {
          allocationStatus = 'unallocated';
        }
      } else {
        allocationStatus = 'unallocated';
      }

      // Record M-Pesa transaction
      const mpesaTxnId = uuidv4();
      await query(
        `INSERT INTO mpesa_transactions (id, transaction_type, trans_id, trans_time, trans_amount,
         business_short_code, bill_ref_number, msisdn, apartment_id, tenant_id, property_id,
         allocation_status, raw_payload, processed_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,NOW())`,
        [mpesaTxnId, body.TransactionType || 'Pay Bill', body.TransID, transTime,
         parseFloat(body.TransAmount), body.BusinessShortCode, billRef,
         body.MSISDN, apartment?.id || null, tenantId, propertyId,
         allocationStatus, JSON.stringify(body)]
      );

      // If matched, record payment and allocate
      if (apartment && tenantId) {
        const payment = await PaymentModel.recordPayment({
          tenant_id: tenantId,
          apartment_id: apartment.id,
          property_id: propertyId,
          amount: parseFloat(body.TransAmount),
          payment_method: 'mpesa',
          mpesa_transaction_id: body.TransID,
          mpesa_phone: body.MSISDN,
          paybill_number: body.BusinessShortCode,
          account_reference: billRef,
          payment_date: transTime
        });

        // Update mpesa transaction with payment reference
        await query(
          'UPDATE mpesa_transactions SET payment_id = $1 WHERE id = $2',
          [payment.payment.id, mpesaTxnId]
        );

        // Mark callback as processed
        await query(`UPDATE mpesa_callbacks SET processed = true WHERE id = $1`, [callbackId]);

        return {
          status: 'success',
          message: 'Payment processed successfully',
          payment: payment.payment,
          credit: payment.remainingCredit
        };
      } else {
        // Unallocated payment
        await query(
          `INSERT INTO unallocated_payments (id, mpesa_transaction_id, amount, account_reference, msisdn, trans_id, reason, status)
           VALUES ($1, $2, $3, $4, $5, $6, $7, 'unallocated')`,
          [uuidv4(), mpesaTxnId, parseFloat(body.TransAmount), billRef, body.MSISDN, body.TransID, 'unknown_reference']
        );

        await query(`UPDATE mpesa_callbacks SET processed = true WHERE id = $1`, [callbackId]);

        return { status: 'unallocated', message: 'Payment recorded but could not be matched to an apartment' };
      }
    } catch (error) {
      await query(`UPDATE mpesa_callbacks SET processed = true, error_message = $1 WHERE id = $2`, [error.message, callbackId]);
      throw error;
    }
  }

  // C2B Validation (optional - can accept or reject)
  async processValidation(body) {
    // Record callback
    await query(
      `INSERT INTO mpesa_callbacks (id, callback_type, mpesa_transaction_id, raw_body, processed)
       VALUES ($1, 'validation', $2, $3, true)`,
      [uuidv4(), body.TransID, JSON.stringify(body)]
    );

    // Accept all payments by default
    return {
      ResultCode: 0,
      ResultDesc: 'Accepted'
    };
  }

  // STK Push (optional)
  async stkPush({ phoneNumber, amount, accountReference, transactionDesc, account }) {
    const token = await this.getAccessToken(account);
    const shortcode = account?.shortcode || config.mpesa.shortcode;
    const passkey = account?.passkey || config.mpesa.passkey;
    const timestamp = this.getTimestamp();
    const password = Buffer.from(`${shortcode}${passkey}${timestamp}`).toString('base64');
    const callbackUrl = account?.confirmation_url || `${config.mpesa.callbackUrl}/stk-callback`;

    try {
      const response = await axios.post(`${this.baseUrl}/mpesa/stkpush/v1/processrequest`, {
        BusinessShortCode: shortcode,
        Password: password,
        Timestamp: timestamp,
        TransactionType: 'CustomerPayBillOnline',
        Amount: Math.round(amount),
        PartyA: phoneNumber,
        PartyB: shortcode,
        PhoneNumber: phoneNumber,
        CallBackURL: callbackUrl,
        AccountReference: accountReference,
        TransactionDesc: transactionDesc || 'Rent Payment'
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      return response.data;
    } catch (error) {
      throw new Error(`STK Push failed: ${error.response?.data || error.message}`);
    }
  }

  // Transaction status query
  async transactionStatus({ transactionId, initiator, securityCredential, account }) {
    const token = await this.getAccessToken(account);
    const shortcode = account?.shortcode || config.mpesa.shortcode;
    const timestamp = this.getTimestamp();
    const passkey = account?.passkey || config.mpesa.passkey;
    const password = Buffer.from(`${shortcode}${passkey}${timestamp}`).toString('base64');

    try {
      const response = await axios.post(`${this.baseUrl}/mpesa/transactionstatus/v1/query`, {
        Initiator: initiator || account?.initiator_name,
        SecurityCredential: securityCredential || account?.security_credential,
        CommandID: 'TransactionStatusQuery',
        TransactionID: transactionId,
        PartyA: shortcode,
        IdentifierType: '1',
        ResultURL: `${config.mpesa.callbackUrl}/transaction-status-result`,
        QueueTimeOutURL: `${config.mpesa.callbackUrl}/transaction-status-timeout`,
        Remarks: 'Transaction status query',
        Occasion: ''
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      return response.data;
    } catch (error) {
      throw new Error(`Transaction status query failed: ${error.response?.data || error.message}`);
    }
  }

  // Parse M-Pesa timestamp (format: YYYYMMDDHHmmss)
  parseMpesaTime(timeStr) {
    if (!timeStr) return new Date();
    const year = timeStr.substring(0, 4);
    const month = timeStr.substring(4, 6);
    const day = timeStr.substring(6, 8);
    const hour = timeStr.substring(8, 10);
    const minute = timeStr.substring(10, 12);
    const second = timeStr.substring(12, 14);
    return new Date(`${year}-${month}-${day}T${hour}:${minute}:${second}+03:00`); // Africa/Nairobi
  }

  // Get timestamp for API calls
  getTimestamp() {
    return new Date().toLocaleString('sv', { timeZone: 'Africa/Nairobi' }).replace(/[-: ]/g, '');
  }

  // Get all M-Pesa transactions
  async getTransactions({ page = 1, limit = 50, status = '', propertyId = '', search = '', startDate = '', endDate = '' } = {}) {
    const conditions = [];
    const params = [];
    let idx = 1;

    if (status) { conditions.push(`mt.allocation_status = $${idx}`); params.push(status); idx++; }
    if (propertyId) { conditions.push(`mt.property_id = $${idx}`); params.push(propertyId); idx++; }
    if (search) {
      conditions.push(`(mt.trans_id ILIKE $${idx} OR mt.bill_ref_number ILIKE $${idx} OR mt.msisdn ILIKE $${idx} OR t.full_name ILIKE $${idx})`);
      params.push(`%${search}%`);
      idx++;
    }
    if (startDate) { conditions.push(`mt.trans_time >= $${idx}`); params.push(startDate); idx++; }
    if (endDate) { conditions.push(`mt.trans_time <= $${idx}`); params.push(endDate); idx++; }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const countResult = await query(
      `SELECT COUNT(*) FROM mpesa_transactions mt LEFT JOIN tenants t ON mt.tenant_id = t.id ${whereClause}`,
      params
    );

    params.push(limit, (page - 1) * limit);
    const result = await query(
      `SELECT mt.*, t.full_name as tenant_name, a.apartment_number, p.name as property_name
       FROM mpesa_transactions mt
       LEFT JOIN tenants t ON mt.tenant_id = t.id
       LEFT JOIN apartments a ON mt.apartment_id = a.id
       LEFT JOIN properties p ON mt.property_id = p.id
       ${whereClause}
       ORDER BY mt.trans_time DESC
       LIMIT $${params.length-1} OFFSET $${params.length}`,
      params
    );

    return {
      transactions: result.rows,
      total: parseInt(countResult.rows[0].count),
      page,
      totalPages: Math.ceil(parseInt(countResult.rows[0].count) / limit)
    };
  }

  // Get unallocated payments
  async getUnallocatedPayments({ page = 1, limit = 50 } = {}) {
    const offset = (page - 1) * limit;
    const result = await query(
      `SELECT up.*, mt.trans_id, mt.trans_time, mt.msisdn as payer_phone
       FROM unallocated_payments up
       LEFT JOIN mpesa_transactions mt ON up.mpesa_transaction_id = mt.id
       WHERE up.status = 'unallocated'
       ORDER BY up.created_at DESC
       LIMIT $1 OFFSET $2`,
      [limit, offset]
    );
    const countResult = await query(`SELECT COUNT(*) FROM unallocated_payments WHERE status = 'unallocated'`);
    return {
      payments: result.rows,
      total: parseInt(countResult.rows[0].count),
      page,
      totalPages: Math.ceil(parseInt(countResult.rows[0].count) / limit)
    };
  }

  // Allocate unallocated payment to a tenant
  async allocateUnallocatedPayment(unallocatedId, tenantId, userId) {
    return transaction(async (client) => {
      // Get unallocated payment
      const upResult = await client.query('SELECT * FROM unallocated_payments WHERE id = $1', [unallocatedId]);
      if (upResult.rows.length === 0) throw new Error('Unallocated payment not found');
      const unallocated = upResult.rows[0];
      if (unallocated.status !== 'unallocated') throw new Error('Payment already allocated');

      // Get tenant details
      const tenantResult = await client.query(
        `SELECT t.*, a.id as apartment_id, a.property_id FROM tenants t 
         LEFT JOIN apartments a ON t.apartment_id = a.id WHERE t.id = $1`,
        [tenantId]
      );
      if (tenantResult.rows.length === 0) throw new Error('Tenant not found');
      const tenant = tenantResult.rows[0];

      // Get mpesa transaction
      const txnResult = await client.query('SELECT * FROM mpesa_transactions WHERE id = $1', [unallocated.mpesa_transaction_id]);
      const txn = txnResult.rows[0];

      // Record payment
      const paymentId = uuidv4();
      const paymentRef = `ALLOC-${Date.now()}`;
      await client.query(
        `INSERT INTO payments (id, payment_reference, tenant_id, apartment_id, property_id,
         amount, payment_method, mpesa_transaction_id, mpesa_phone, account_reference,
         payment_date, recorded_by, status, notes)
         VALUES ($1,$2,$3,$4,$5,$6,'mpesa',$7,$8,$9,$10,$11,'completed',$12)`,
        [paymentId, paymentRef, tenantId, tenant.apartment_id, tenant.property_id,
         unallocated.amount, txn?.trans_id, txn?.msisdn, txn?.bill_ref_number,
         txn?.trans_time, userId, `Manually allocated from unallocated payment`]
      );

      // Allocate to invoices (oldest first)
      let remaining = parseFloat(unallocated.amount);
      const invoices = await client.query(
        `SELECT id, outstanding_balance FROM rent_invoices 
         WHERE tenant_id = $1 AND outstanding_balance > 0 
         ORDER BY invoice_date ASC`,
        [tenantId]
      );

      for (const inv of invoices.rows) {
        if (remaining <= 0) break;
        const outstanding = parseFloat(inv.outstanding_balance);
        const alloc = Math.min(remaining, outstanding);
        
        await client.query(
          `INSERT INTO payment_allocations (id, payment_id, invoice_id, allocated_amount, notes)
           VALUES ($1, $2, $3, $4, 'Allocated from unallocated')`,
          [uuidv4(), paymentId, inv.id, alloc]
        );

        await client.query(
          `UPDATE rent_invoices SET 
           amount_paid = amount_paid + $1,
           outstanding_balance = GREATEST(0, outstanding_balance - $1),
           status = CASE WHEN outstanding_balance - $1 <= 0 THEN 'paid' ELSE 'partial' END,
           updated_at = NOW()
           WHERE id = $2`,
          [alloc, inv.id]
        );
        remaining -= alloc;
      }

      // Mark as allocated
      await client.query(
        `UPDATE unallocated_payments SET status = 'allocated', allocated_to_payment_id = $1, allocated_by = $2, allocated_at = NOW(), updated_at = NOW() WHERE id = $3`,
        [paymentId, userId, unallocatedId]
      );

      // Update mpesa transaction
      if (txn) {
        await client.query(
          `UPDATE mpesa_transactions SET tenant_id = $1, apartment_id = $2, property_id = $3, payment_id = $4, allocation_status = 'matched' WHERE id = $5`,
          [tenantId, tenant.apartment_id, tenant.property_id, paymentId, txn.id]
        );
      }

      return { success: true, paymentId };
    });
  }
}

module.exports = new MpesaService();

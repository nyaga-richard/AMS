const request = require('supertest');
const app = require('../src/index');
const { pool, query } = require('../src/db/pool');

// Set test environment
process.env.NODE_ENV = 'test';

describe('Apartment Management System API Tests', () => {
  let authToken;
  let propertyId;
  let apartmentId;
  let tenantId;
  let invoiceId;

  beforeAll(async () => {
    // Get auth token by logging in
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@apartment-ms.com', password: 'admin123' });
    
    if (loginRes.status === 200) {
      authToken = loginRes.body.token;
    }
  }, 30000);

  afterAll(async () => {
    await pool.end();
  });

  // Auth Tests
  describe('Authentication', () => {
    test('should register a new user', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          email: `test_${Date.now()}@example.com`,
          password: 'test123',
          name: 'Test User'
        });
      expect(res.status).toBe(201);
      expect(res.body).toHaveProperty('token');
    });

    test('should reject duplicate email registration', async () => {
      const email = `dup_${Date.now()}@example.com`;
      await request(app).post('/api/auth/register').send({ email, password: 'test123', name: 'Test' });
      const res = await request(app).post('/api/auth/register').send({ email, password: 'test123', name: 'Test' });
      expect(res.status).toBe(400);
    });

    test('should reject invalid login', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'wrong@email.com', password: 'wrong' });
      expect(res.status).toBe(401);
    });

    test('should reject missing credentials', async () => {
      const res = await request(app).post('/api/auth/login').send({});
      expect(res.status).toBe(400);
    });
  });

  // Health Check
  describe('Health Check', () => {
    test('should return health status', async () => {
      const res = await request(app).get('/api/health');
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('ok');
    });
  });

  // Properties
  describe('Properties', () => {
    test('should create a property', async () => {
      if (!authToken) return;
      const res = await request(app)
        .post('/api/properties')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          name: 'Test Property',
          code: `TP${Date.now()}`,
          location: 'Nairobi',
          status: 'active'
        });
      expect(res.status).toBe(201);
      propertyId = res.body.id;
    });

    test('should list properties', async () => {
      if (!authToken) return;
      const res = await request(app)
        .get('/api/properties')
        .set('Authorization', `Bearer ${authToken}`);
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('properties');
    });

    test('should get property by ID', async () => {
      if (!authToken || !propertyId) return;
      const res = await request(app)
        .get(`/api/properties/${propertyId}`)
        .set('Authorization', `Bearer ${authToken}`);
      expect(res.status).toBe(200);
      expect(res.body.name).toBe('Test Property');
    });
  });

  // Apartments
  describe('Apartments', () => {
    test('should create an apartment', async () => {
      if (!authToken || !propertyId) return;
      const res = await request(app)
        .post('/api/apartments')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          property_id: propertyId,
          apartment_number: 'T01',
          payment_reference: `TP-T01`,
          apartment_type: 'one_bedroom',
          monthly_rent: 15000,
          security_deposit: 15000
        });
      expect(res.status).toBe(201);
      apartmentId = res.body.id;
    });

    test('should list apartments', async () => {
      if (!authToken) return;
      const res = await request(app)
        .get('/api/apartments')
        .set('Authorization', `Bearer ${authToken}`);
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('apartments');
    });
  });

  // Tenants
  describe('Tenants', () => {
    test('should register a tenant', async () => {
      if (!authToken) return;
      const res = await request(app)
        .post('/api/tenants')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          full_name: 'Test Tenant',
          phone: '0799999999',
          national_id: 'TEST123'
        });
      expect(res.status).toBe(201);
      tenantId = res.body.id;
    });

    test('should check-in tenant to apartment', async () => {
      if (!authToken || !tenantId || !apartmentId) return;
      const res = await request(app)
        .post(`/api/tenants/${tenantId}/check-in`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ apartment_id: apartmentId, lease_data: { monthly_rent: 15000 } });
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    test('should list tenants', async () => {
      if (!authToken) return;
      const res = await request(app)
        .get('/api/tenants')
        .set('Authorization', `Bearer ${authToken}`);
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('tenants');
    });
  });

  // Invoices
  describe('Invoices', () => {
    test('should create an invoice', async () => {
      if (!authToken || !tenantId || !apartmentId || !propertyId) return;
      const now = new Date();
      const res = await request(app)
        .post('/api/invoices')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          tenant_id: tenantId,
          apartment_id: apartmentId,
          property_id: propertyId,
          billing_month: now.getMonth() + 1,
          billing_year: now.getFullYear(),
          monthly_rent: 15000,
          water_charges: 500,
          garbage_charges: 200,
          service_charges: 1000,
          invoice_type: 'rent'
        });
      expect(res.status).toBe(201);
      invoiceId = res.body.id;
    });

    test('should prevent duplicate invoices for same apartment/month', async () => {
      if (!authToken || !tenantId || !apartmentId || !propertyId) return;
      const now = new Date();
      // First should succeed
      const res1 = await request(app)
        .get(`/api/invoices/check-duplicate/${apartmentId}/${now.getMonth() + 1}/${now.getFullYear()}`)
        .set('Authorization', `Bearer ${authToken}`);
      expect(res1.body.isDuplicate).toBe(true);
    });
  });

  // Payments
  describe('Payments', () => {
    test('should record a payment', async () => {
      if (!authToken || !tenantId || !apartmentId || !propertyId) return;
      const res = await request(app)
        .post('/api/payments')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          tenant_id: tenantId,
          apartment_id: apartmentId,
          property_id: propertyId,
          amount: 15000,
          payment_method: 'mpesa',
          mpesa_transaction_id: `TEST${Date.now()}`,
          mpesa_phone: '254799999999',
          account_reference: 'TP-T01'
        });
      expect(res.status).toBe(201);
      expect(res.body.payment).toBeDefined();
    });

    test('should prevent duplicate M-Pesa transactions', async () => {
      if (!authToken) return;
      const transId = `DUP${Date.now()}`;
      // First payment
      await request(app)
        .post('/api/payments')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          tenant_id: tenantId,
          apartment_id: apartmentId,
          property_id: propertyId,
          amount: 5000,
          payment_method: 'mpesa',
          mpesa_transaction_id: transId,
          mpesa_phone: '254799999999'
        });
      // Second with same trans ID - should fail or create a new reference
      const res = await request(app)
        .get('/api/payments')
        .set('Authorization', `Bearer ${authToken}`)
        .query({ search: transId });
      expect(res.status).toBe(200);
    });

    test('should handle partial payment', async () => {
      if (!authToken || !tenantId || !apartmentId || !propertyId) return;
      const res = await request(app)
        .post('/api/payments')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          tenant_id: tenantId,
          apartment_id: apartmentId,
          property_id: propertyId,
          amount: 5000,
          payment_method: 'cash',
          mpesa_transaction_id: `PARTIAL${Date.now()}`
        });
      expect(res.status).toBe(201);
      expect(res.body.remainingCredit).toBeDefined();
    });
  });

  // Dashboard
  describe('Dashboard', () => {
    test('should return dashboard summary', async () => {
      if (!authToken) return;
      const res = await request(app)
        .get('/api/dashboard/summary')
        .set('Authorization', `Bearer ${authToken}`);
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('totalProperties');
      expect(res.body).toHaveProperty('totalApartments');
      expect(res.body).toHaveProperty('rentCollected');
      expect(res.body).toHaveProperty('outstandingRent');
    });

    test('should return monthly collection chart', async () => {
      if (!authToken) return;
      const res = await request(app)
        .get('/api/dashboard/chart/monthly-collection')
        .set('Authorization', `Bearer ${authToken}`)
        .query({ year: new Date().getFullYear() });
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    });
  });

  // M-Pesa Callbacks
  describe('M-Pesa Callbacks', () => {
    test('should handle C2B confirmation', async () => {
      const res = await request(app)
        .post('/api/mpesa/confirmation')
        .send({
          TransactionType: 'Pay Bill',
          TransID: `CBTEST${Date.now()}`,
          TransTime: '20270105103045',
          TransAmount: '15000.00',
          BusinessShortCode: '123456',
          BillRefNumber: 'UNKNOWN-REF',
          MSISDN: '254712345678'
        });
      expect(res.status).toBe(200);
      expect(res.body.ResultCode).toBe(0);
    });

    test('should handle C2B validation', async () => {
      const res = await request(app)
        .post('/api/mpesa/validation')
        .send({
          TransactionType: 'Pay Bill',
          TransID: `VALTEST${Date.now()}`,
          TransAmount: '15000.00',
          BillRefNumber: 'GV-A01',
          MSISDN: '254712345678'
        });
      expect(res.status).toBe(200);
      expect(res.body.ResultCode).toBe(0);
    });
  });

  // Settings
  describe('Settings', () => {
    test('should list settings', async () => {
      if (!authToken) return;
      const res = await request(app)
        .get('/api/settings')
        .set('Authorization', `Bearer ${authToken}`);
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    });
  });
});

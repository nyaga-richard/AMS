const { Pool } = require('pg');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://ams_user:ams_password@localhost:5432/apartment_ms'
});

const migrationSQL = `
-- ============================================
-- APARTMENT MANAGEMENT SYSTEM - DATABASE SCHEMA
-- ============================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================
-- ROLES AND PERMISSIONS
-- ============================================
CREATE TABLE IF NOT EXISTS roles (
  id SERIAL PRIMARY KEY,
  name VARCHAR(50) UNIQUE NOT NULL,
  description TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS permissions (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) UNIQUE NOT NULL,
  description TEXT,
  resource VARCHAR(50) NOT NULL,
  action VARCHAR(50) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS role_permissions (
  id SERIAL PRIMARY KEY,
  role_id INTEGER REFERENCES roles(id) ON DELETE CASCADE,
  permission_id INTEGER REFERENCES permissions(id) ON DELETE CASCADE,
  UNIQUE(role_id, permission_id)
);

-- ============================================
-- USERS (extends Better Auth)
-- ============================================
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email VARCHAR(255) UNIQUE NOT NULL,
  name VARCHAR(255) NOT NULL,
  email_verified BOOLEAN DEFAULT FALSE,
  image TEXT,
  phone VARCHAR(20),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS sessions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token VARCHAR(255) UNIQUE NOT NULL,
  expires_at TIMESTAMP NOT NULL,
  ip_address VARCHAR(45),
  user_agent TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS accounts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  account_id VARCHAR(255) NOT NULL,
  provider_id VARCHAR(255) NOT NULL,
  access_token TEXT,
  refresh_token TEXT,
  access_token_expires_at TIMESTAMP,
  refresh_token_expires_at TIMESTAMP,
  scope VARCHAR(255),
  password TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS verifications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  identifier VARCHAR(255) NOT NULL,
  value TEXT NOT NULL,
  expires_at TIMESTAMP NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================
-- USER ROLES (many-to-many)
-- ============================================
CREATE TABLE IF NOT EXISTS user_roles (
  id SERIAL PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role_id INTEGER NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  assigned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(user_id, role_id)
);

-- ============================================
-- LANDLORDS
-- ============================================
CREATE TABLE IF NOT EXISTS landlords (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255),
  phone VARCHAR(20),
  national_id VARCHAR(50),
  kra_pin VARCHAR(20),
  address TEXT,
  bank_name VARCHAR(100),
  bank_account VARCHAR(100),
  bank_branch VARCHAR(100),
  mpesa_phone VARCHAR(20),
  management_fee_type VARCHAR(20) DEFAULT 'percentage', -- 'percentage' or 'fixed'
  management_fee_value DECIMAL(10,2),
  status VARCHAR(20) DEFAULT 'active',
  notes TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================
-- PROPERTIES
-- ============================================
CREATE TABLE IF NOT EXISTS properties (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(255) NOT NULL,
  code VARCHAR(20) UNIQUE NOT NULL,
  landlord_id UUID REFERENCES landlords(id),
  location VARCHAR(255),
  address TEXT,
  manager_id UUID REFERENCES users(id),
  caretaker_id UUID REFERENCES users(id),
  paybill_number VARCHAR(20),
  total_apartments INTEGER DEFAULT 0,
  status VARCHAR(20) DEFAULT 'active',
  description TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================
-- PROPERTY USERS (access assignment)
-- ============================================
CREATE TABLE IF NOT EXISTS property_users (
  id SERIAL PRIMARY KEY,
  property_id UUID NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role VARCHAR(20) NOT NULL, -- 'manager', 'caretaker', 'accountant', 'landlord_viewer'
  assigned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(property_id, user_id)
);

-- ============================================
-- APARTMENTS
-- ============================================
CREATE TABLE IF NOT EXISTS apartments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  property_id UUID NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  block VARCHAR(50),
  floor VARCHAR(20),
  apartment_number VARCHAR(20) NOT NULL,
  payment_reference VARCHAR(50) UNIQUE NOT NULL,
  apartment_type VARCHAR(50), -- 'bedsitter', 'single', 'one_bedroom', 'two_bedroom', 'three_bedroom', 'studio'
  monthly_rent DECIMAL(12,2) NOT NULL DEFAULT 0,
  security_deposit DECIMAL(12,2) DEFAULT 0,
  service_charge DECIMAL(12,2) DEFAULT 0,
  garbage_charge DECIMAL(12,2) DEFAULT 0,
  water_charge DECIMAL(12,2) DEFAULT 0,
  occupancy_status VARCHAR(20) DEFAULT 'vacant', -- 'occupied', 'vacant', 'reserved', 'under_maintenance', 'inactive'
  current_tenant_id UUID,
  description TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================
-- TENANTS
-- ============================================
CREATE TABLE IF NOT EXISTS tenants (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  full_name VARCHAR(255) NOT NULL,
  national_id VARCHAR(50),
  passport_number VARCHAR(50),
  kra_pin VARCHAR(20),
  phone VARCHAR(20) NOT NULL,
  email VARCHAR(255),
  alternative_contact VARCHAR(20),
  emergency_contact_name VARCHAR(255),
  emergency_contact_phone VARCHAR(20),
  occupation VARCHAR(100),
  registration_date DATE DEFAULT CURRENT_DATE,
  apartment_id UUID REFERENCES apartments(id),
  status VARCHAR(20) DEFAULT 'active', -- 'active', 'inactive', 'evicted', 'moved_out'
  opening_balance DECIMAL(12,2) DEFAULT 0,
  notes TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Set current_tenant_id reference after tenants table exists
-- (handled in seed/migration logic)

-- ============================================
-- LEASES
-- ============================================
CREATE TABLE IF NOT EXISTS leases (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  apartment_id UUID NOT NULL REFERENCES apartments(id),
  commencement_date DATE NOT NULL,
  expiry_date DATE,
  monthly_rent DECIMAL(12,2) NOT NULL,
  security_deposit DECIMAL(12,2) DEFAULT 0,
  deposit_paid BOOLEAN DEFAULT FALSE,
  billing_day INTEGER DEFAULT 1,
  notice_period_days INTEGER DEFAULT 30,
  status VARCHAR(20) DEFAULT 'active', -- 'active', 'expired', 'terminated', 'renewed'
  terms TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================
-- TENANCY HISTORY
-- ============================================
CREATE TABLE IF NOT EXISTS tenancy_history (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  apartment_id UUID NOT NULL REFERENCES apartments(id),
  start_date DATE NOT NULL,
  end_date DATE,
  opening_balance DECIMAL(12,2) DEFAULT 0,
  closing_balance DECIMAL(12,2) DEFAULT 0,
  reason VARCHAR(50), -- 'check_in', 'check_out', 'transfer'
  notes TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================
-- RENT INVOICES
-- ============================================
CREATE TABLE IF NOT EXISTS rent_invoices (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  invoice_number VARCHAR(50) UNIQUE NOT NULL,
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  apartment_id UUID NOT NULL REFERENCES apartments(id),
  property_id UUID NOT NULL REFERENCES properties(id),
  billing_month INTEGER NOT NULL,
  billing_year INTEGER NOT NULL,
  invoice_date DATE NOT NULL DEFAULT CURRENT_DATE,
  due_date DATE,
  monthly_rent DECIMAL(12,2) DEFAULT 0,
  water_charges DECIMAL(12,2) DEFAULT 0,
  garbage_charges DECIMAL(12,2) DEFAULT 0,
  service_charges DECIMAL(12,2) DEFAULT 0,
  other_charges DECIMAL(12,2) DEFAULT 0,
  previous_balance DECIMAL(12,2) DEFAULT 0,
  credits DECIMAL(12,2) DEFAULT 0,
  discount DECIMAL(12,2) DEFAULT 0,
  total_amount DECIMAL(12,2) NOT NULL,
  amount_paid DECIMAL(12,2) DEFAULT 0,
  outstanding_balance DECIMAL(12,2) NOT NULL,
  status VARCHAR(20) DEFAULT 'unpaid', -- 'paid', 'partial', 'unpaid', 'overdue', 'credit'
  notes TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(apartment_id, billing_month, billing_year, invoice_type)
);

-- Add invoice_type column
ALTER TABLE rent_invoices ADD COLUMN IF NOT EXISTS invoice_type VARCHAR(20) DEFAULT 'rent';
-- Recreate unique constraint with invoice_type
ALTER TABLE rent_invoices DROP CONSTRAINT IF EXISTS rent_invoices_apartment_id_billing_month_billing_year_key;
ALTER TABLE rent_invoices ADD CONSTRAINT rent_invoices_unique_invoice 
  UNIQUE (apartment_id, billing_month, billing_year, invoice_type);

-- ============================================
-- INVOICE ITEMS
-- ============================================
CREATE TABLE IF NOT EXISTS invoice_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  invoice_id UUID NOT NULL REFERENCES rent_invoices(id) ON DELETE CASCADE,
  description VARCHAR(255) NOT NULL,
  quantity DECIMAL(10,2) DEFAULT 1,
  unit_price DECIMAL(12,2) NOT NULL,
  amount DECIMAL(12,2) NOT NULL,
  item_type VARCHAR(30) DEFAULT 'charge', -- 'charge', 'credit', 'adjustment'
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================
-- PAYMENTS
-- ============================================
CREATE TABLE IF NOT EXISTS payments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  payment_reference VARCHAR(50) UNIQUE NOT NULL,
  tenant_id UUID REFERENCES tenants(id),
  apartment_id UUID REFERENCES apartments(id),
  property_id UUID REFERENCES properties(id),
  amount DECIMAL(12,2) NOT NULL,
  payment_method VARCHAR(30) NOT NULL, -- 'mpesa', 'bank_transfer', 'cash', 'cheque'
  mpesa_transaction_id VARCHAR(50),
  mpesa_phone VARCHAR(20),
  paybill_number VARCHAR(20),
  account_reference VARCHAR(50),
  payment_date TIMESTAMP NOT NULL,
  recorded_by UUID REFERENCES users(id),
  status VARCHAR(20) DEFAULT 'completed', -- 'completed', 'pending', 'reversed', 'failed'
  notes TEXT,
  receipt_number VARCHAR(50),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================
-- PAYMENT ALLOCATIONS
-- ============================================
CREATE TABLE IF NOT EXISTS payment_allocations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  payment_id UUID NOT NULL REFERENCES payments(id),
  invoice_id UUID NOT NULL REFERENCES rent_invoices(id),
  allocated_amount DECIMAL(12,2) NOT NULL,
  allocated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  notes TEXT
);

-- ============================================
-- MPESA ACCOUNTS (configuration)
-- ============================================
CREATE TABLE IF NOT EXISTS mpesa_accounts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(100) NOT NULL,
  environment VARCHAR(20) DEFAULT 'sandbox', -- 'sandbox', 'production'
  shortcode VARCHAR(20) NOT NULL,
  consumer_key TEXT NOT NULL,
  consumer_secret TEXT NOT NULL,
  passkey TEXT,
  initiator_name VARCHAR(100),
  security_credential TEXT,
  confirmation_url TEXT,
  validation_url TEXT,
  property_id UUID REFERENCES properties(id),
  landlord_id UUID REFERENCES landlords(id),
  is_default BOOLEAN DEFAULT FALSE,
  status VARCHAR(20) DEFAULT 'active', -- 'active', 'inactive', 'error'
  last_callback_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================
-- MPESA TRANSACTIONS
-- ============================================
CREATE TABLE IF NOT EXISTS mpesa_transactions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  mpesa_account_id UUID REFERENCES mpesa_accounts(id),
  transaction_type VARCHAR(30) NOT NULL,
  trans_id VARCHAR(50) UNIQUE NOT NULL,
  trans_time TIMESTAMP NOT NULL,
  trans_amount DECIMAL(12,2) NOT NULL,
  business_short_code VARCHAR(20),
  bill_ref_number VARCHAR(50),
  msisdn VARCHAR(20),
  sender_name VARCHAR(255),
  paybill_number VARCHAR(20),
  apartment_id UUID REFERENCES apartments(id),
  tenant_id UUID REFERENCES tenants(id),
  property_id UUID REFERENCES properties(id),
  payment_id UUID REFERENCES payments(id),
  allocation_status VARCHAR(20) DEFAULT 'pending', -- 'matched', 'unallocated', 'pending', 'reversed'
  reconciliation_status VARCHAR(20) DEFAULT 'unreconciled', -- 'reconciled', 'unreconciled', 'disputed'
  raw_payload JSONB,
  processed_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================
-- MPESA CALLBACKS (audit log for callbacks)
-- ============================================
CREATE TABLE IF NOT EXISTS mpesa_callbacks (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  callback_type VARCHAR(20) NOT NULL, -- 'confirmation', 'validation'
  mpesa_transaction_id VARCHAR(50),
  raw_body JSONB,
  ip_address VARCHAR(45),
  processed BOOLEAN DEFAULT FALSE,
  error_message TEXT,
  received_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================
-- UNALLOCATED PAYMENTS
-- ============================================
CREATE TABLE IF NOT EXISTS unallocated_payments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  mpesa_transaction_id UUID REFERENCES mpesa_transactions(id),
  payment_id UUID REFERENCES payments(id),
  amount DECIMAL(12,2) NOT NULL,
  account_reference VARCHAR(50),
  msisdn VARCHAR(20),
  trans_id VARCHAR(50),
  reason VARCHAR(50), -- 'unknown_reference', 'amount_mismatch', 'manual_hold'
  notes TEXT,
  allocated_to_payment_id UUID REFERENCES payments(id),
  allocated_by UUID REFERENCES users(id),
  allocated_at TIMESTAMP,
  status VARCHAR(20) DEFAULT 'unallocated', -- 'unallocated', 'allocated', 'refunded'
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================
-- RECONCILIATION
-- ============================================
CREATE TABLE IF NOT EXISTS reconciliation_batches (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(255),
  statement_type VARCHAR(20) DEFAULT 'mpesa', -- 'mpesa', 'bank'
  file_name VARCHAR(255),
  total_transactions INTEGER DEFAULT 0,
  total_amount DECIMAL(12,2) DEFAULT 0,
  matched_count INTEGER DEFAULT 0,
  unmatched_count INTEGER DEFAULT 0,
  discrepancy_count INTEGER DEFAULT 0,
  status VARCHAR(20) DEFAULT 'pending', -- 'pending', 'completed', 'failed'
  imported_by UUID REFERENCES users(id),
  imported_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS reconciliation_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  batch_id UUID NOT NULL REFERENCES reconciliation_batches(id) ON DELETE CASCADE,
  statement_trans_id VARCHAR(50),
  statement_amount DECIMAL(12,2),
  statement_date TIMESTAMP,
  statement_account_ref VARCHAR(50),
  statement_msisdn VARCHAR(20),
  system_trans_id VARCHAR(50),
  system_amount DECIMAL(12,2),
  system_date TIMESTAMP,
  match_status VARCHAR(30) DEFAULT 'pending', -- 'matched', 'missing_in_system', 'missing_in_statement', 'duplicate', 'amount_discrepancy', 'reversed'
  mpesa_transaction_id UUID REFERENCES mpesa_transactions(id),
  resolution_notes TEXT,
  resolved_by UUID REFERENCES users(id),
  resolved_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================
-- WATER METERS
-- ============================================
CREATE TABLE IF NOT EXISTS water_meters (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  apartment_id UUID NOT NULL REFERENCES apartments(id),
  meter_number VARCHAR(50) UNIQUE NOT NULL,
  meter_type VARCHAR(30) DEFAULT 'standard',
  rate_per_unit DECIMAL(10,2) DEFAULT 0,
  fixed_charge DECIMAL(10,2) DEFAULT 0,
  status VARCHAR(20) DEFAULT 'active',
  installed_date DATE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS meter_readings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  meter_id UUID NOT NULL REFERENCES water_meters(id),
  apartment_id UUID NOT NULL REFERENCES apartments(id),
  previous_reading DECIMAL(10,2) NOT NULL,
  current_reading DECIMAL(10,2) NOT NULL,
  consumption DECIMAL(10,2) NOT NULL,
  rate_per_unit DECIMAL(10,2) NOT NULL,
  fixed_charge DECIMAL(10,2) DEFAULT 0,
  total_amount DECIMAL(12,2) NOT NULL,
  reading_date DATE NOT NULL,
  billing_month INTEGER,
  billing_year INTEGER,
  recorded_by UUID REFERENCES users(id),
  invoice_id UUID REFERENCES rent_invoices(id),
  photo_url TEXT,
  notes TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================
-- MAINTENANCE REQUESTS
-- ============================================
CREATE TABLE IF NOT EXISTS maintenance_requests (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  request_number VARCHAR(50) UNIQUE NOT NULL,
  property_id UUID NOT NULL REFERENCES properties(id),
  apartment_id UUID REFERENCES apartments(id),
  tenant_id UUID REFERENCES tenants(id),
  category VARCHAR(50) NOT NULL, -- 'plumbing', 'electrical', 'structural', 'painting', 'security', 'other'
  priority VARCHAR(20) DEFAULT 'medium', -- 'low', 'medium', 'high', 'urgent'
  description TEXT NOT NULL,
  assigned_to VARCHAR(255),
  contractor_id UUID,
  estimated_cost DECIMAL(12,2),
  actual_cost DECIMAL(12,2),
  status VARCHAR(20) DEFAULT 'submitted', -- 'submitted', 'assigned', 'in_progress', 'completed', 'cancelled'
  date_reported TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  completion_date TIMESTAMP,
  photos TEXT[], -- array of photo URLs
  invoice_url TEXT,
  notes TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================
-- CONTRACTORS
-- ============================================
CREATE TABLE IF NOT EXISTS contractors (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(255) NOT NULL,
  phone VARCHAR(20),
  email VARCHAR(255),
  specialty VARCHAR(100),
  national_id VARCHAR(50),
  bank_details TEXT,
  status VARCHAR(20) DEFAULT 'active',
  notes TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================
-- EXPENSES
-- ============================================
CREATE TABLE IF NOT EXISTS expense_categories (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) UNIQUE NOT NULL,
  description TEXT,
  account_code VARCHAR(20),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS expenses (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  expense_number VARCHAR(50) UNIQUE NOT NULL,
  property_id UUID NOT NULL REFERENCES properties(id),
  apartment_id UUID REFERENCES apartments(id),
  category_id INTEGER REFERENCES expense_categories(id),
  expense_date DATE NOT NULL,
  supplier VARCHAR(255),
  description TEXT NOT NULL,
  amount DECIMAL(12,2) NOT NULL,
  payment_method VARCHAR(30), -- 'mpesa', 'bank_transfer', 'cash', 'cheque'
  payment_reference VARCHAR(100),
  receipt_url TEXT,
  approval_status VARCHAR(20) DEFAULT 'pending', -- 'pending', 'approved', 'rejected'
  approved_by UUID REFERENCES users(id),
  approved_at TIMESTAMP,
  recorded_by UUID REFERENCES users(id),
  notes TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================
-- LANDLORD REMITTANCES
-- ============================================
CREATE TABLE IF NOT EXISTS landlord_remittances (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  landlord_id UUID NOT NULL REFERENCES landlords(id),
  reference_number VARCHAR(50) UNIQUE NOT NULL,
  period_start DATE NOT NULL,
  period_end DATE NOT NULL,
  gross_rent DECIMAL(12,2) DEFAULT 0,
  other_income DECIMAL(12,2) DEFAULT 0,
  total_expenses DECIMAL(12,2) DEFAULT 0,
  management_commission DECIMAL(12,2) DEFAULT 0,
  other_deductions DECIMAL(12,2) DEFAULT 0,
  net_amount DECIMAL(12,2) NOT NULL,
  payment_status VARCHAR(20) DEFAULT 'pending', -- 'pending', 'paid', 'partial'
  payment_date DATE,
  payment_reference VARCHAR(100),
  notes TEXT,
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================
-- CHART OF ACCOUNTS (Double Entry)
-- ============================================
CREATE TABLE IF NOT EXISTS chart_of_accounts (
  id SERIAL PRIMARY KEY,
  account_code VARCHAR(20) UNIQUE NOT NULL,
  account_name VARCHAR(255) NOT NULL,
  account_type VARCHAR(30) NOT NULL, -- 'asset', 'liability', 'equity', 'income', 'expense'
  account_category VARCHAR(50) NOT NULL, -- 'current_asset', 'fixed_asset', 'current_liability', 'revenue', etc.
  parent_id INTEGER REFERENCES chart_of_accounts(id),
  is_active BOOLEAN DEFAULT TRUE,
  description TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================
-- JOURNAL ENTRIES
-- ============================================
CREATE TABLE IF NOT EXISTS journal_entries (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  entry_number VARCHAR(50) UNIQUE NOT NULL,
  entry_date DATE NOT NULL DEFAULT CURRENT_DATE,
  description TEXT NOT NULL,
  reference_type VARCHAR(50), -- 'invoice', 'payment', 'expense', 'adjustment', 'manual'
  reference_id UUID,
  total_debit DECIMAL(12,2) NOT NULL DEFAULT 0,
  total_credit DECIMAL(12,2) NOT NULL DEFAULT 0,
  status VARCHAR(20) DEFAULT 'posted', -- 'draft', 'posted', 'reversed'
  created_by UUID REFERENCES users(id),
  posted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS journal_lines (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  journal_entry_id UUID NOT NULL REFERENCES journal_entries(id) ON DELETE CASCADE,
  account_id INTEGER NOT NULL REFERENCES chart_of_accounts(id),
  debit DECIMAL(12,2) DEFAULT 0,
  credit DECIMAL(12,2) DEFAULT 0,
  description TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT journal_lines_check CHECK (debit >= 0 AND credit >= 0),
  CONSTRAINT journal_lines_not_both CHECK (NOT (debit > 0 AND credit > 0))
);

-- ============================================
-- BANK ACCOUNTS
-- ============================================
CREATE TABLE IF NOT EXISTS bank_accounts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  bank_name VARCHAR(100) NOT NULL,
  account_name VARCHAR(255) NOT NULL,
  account_number VARCHAR(50) NOT NULL,
  branch VARCHAR(100),
  account_type VARCHAR(30) DEFAULT 'current',
  chart_account_id INTEGER REFERENCES chart_of_accounts(id),
  is_default BOOLEAN DEFAULT FALSE,
  status VARCHAR(20) DEFAULT 'active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================
-- NOTIFICATIONS
-- ============================================
CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES users(id),
  tenant_id UUID REFERENCES tenants(id),
  type VARCHAR(50) NOT NULL, -- 'invoice', 'payment', 'overdue', 'maintenance', 'lease_expiry'
  channel VARCHAR(20) NOT NULL, -- 'sms', 'email', 'push', 'system'
  recipient VARCHAR(255),
  subject VARCHAR(255),
  message TEXT NOT NULL,
  status VARCHAR(20) DEFAULT 'pending', -- 'pending', 'sent', 'failed', 'delivered'
  sent_at TIMESTAMP,
  error_message TEXT,
  reference_type VARCHAR(50),
  reference_id UUID,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================
-- DOCUMENTS
-- ============================================
CREATE TABLE IF NOT EXISTS documents (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(255) NOT NULL,
  file_name VARCHAR(255) NOT NULL,
  file_path TEXT NOT NULL,
  file_type VARCHAR(50),
  file_size INTEGER,
  mime_type VARCHAR(100),
  entity_type VARCHAR(50), -- 'tenant', 'property', 'apartment', 'invoice', 'payment', 'maintenance', 'expense'
  entity_id UUID,
  uploaded_by UUID REFERENCES users(id),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================
-- AUDIT LOGS
-- ============================================
CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES users(id),
  action VARCHAR(50) NOT NULL, -- 'create', 'update', 'delete', 'login', 'payment', 'allocation', etc.
  entity_type VARCHAR(50) NOT NULL,
  entity_id UUID,
  old_values JSONB,
  new_values JSONB,
  description TEXT,
  ip_address VARCHAR(45),
  user_agent TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================
-- SYSTEM SETTINGS
-- ============================================
CREATE TABLE IF NOT EXISTS system_settings (
  id SERIAL PRIMARY KEY,
  setting_key VARCHAR(100) UNIQUE NOT NULL,
  setting_value TEXT,
  setting_type VARCHAR(20) DEFAULT 'string', -- 'string', 'number', 'boolean', 'json'
  description TEXT,
  category VARCHAR(50) DEFAULT 'general',
  updated_by UUID REFERENCES users(id),
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================
-- INDEXES
-- ============================================
CREATE INDEX IF NOT EXISTS idx_properties_landlord ON properties(landlord_id);
CREATE INDEX IF NOT EXISTS idx_apartments_property ON apartments(property_id);
CREATE INDEX IF NOT EXISTS idx_apartments_payment_ref ON apartments(payment_reference);
CREATE INDEX IF NOT EXISTS idx_apartments_tenant ON apartments(current_tenant_id);
CREATE INDEX IF NOT EXISTS idx_tenants_apartment ON tenants(apartment_id);
CREATE INDEX IF NOT EXISTS idx_tenants_phone ON tenants(phone);
CREATE INDEX IF NOT EXISTS idx_leases_tenant ON leases(tenant_id);
CREATE INDEX IF NOT EXISTS idx_leases_apartment ON leases(apartment_id);
CREATE INDEX IF NOT EXISTS idx_invoices_tenant ON rent_invoices(tenant_id);
CREATE INDEX IF NOT EXISTS idx_invoices_apartment ON rent_invoices(apartment_id);
CREATE INDEX IF NOT EXISTS idx_invoices_property ON rent_invoices(property_id);
CREATE INDEX IF NOT EXISTS idx_invoices_billing ON rent_invoices(billing_month, billing_year);
CREATE INDEX IF NOT EXISTS idx_invoices_status ON rent_invoices(status);
CREATE INDEX IF NOT EXISTS idx_payments_tenant ON payments(tenant_id);
CREATE INDEX IF NOT EXISTS idx_payments_apartment ON payments(apartment_id);
CREATE INDEX IF NOT EXISTS idx_payments_mpesa_txn ON payments(mpesa_transaction_id);
CREATE INDEX IF NOT EXISTS idx_payments_date ON payments(payment_date);
CREATE INDEX IF NOT EXISTS idx_mpesa_trans_id ON mpesa_transactions(trans_id);
CREATE INDEX IF NOT EXISTS idx_mpesa_bill_ref ON mpesa_transactions(bill_ref_number);
CREATE INDEX IF NOT EXISTS idx_mpesa_apartment ON mpesa_transactions(apartment_id);
CREATE INDEX IF NOT EXISTS idx_allocations_payment ON payment_allocations(payment_id);
CREATE INDEX IF NOT EXISTS idx_allocations_invoice ON payment_allocations(invoice_id);
CREATE INDEX IF NOT EXISTS idx_audit_user ON audit_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_entity ON audit_logs(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at);
CREATE INDEX IF NOT EXISTS idx_expenses_property ON expenses(property_id);
CREATE INDEX IF NOT EXISTS idx_expenses_date ON expenses(expense_date);
CREATE INDEX IF NOT EXISTS idx_journal_entries_date ON journal_entries(entry_date);
CREATE INDEX IF NOT EXISTS idx_journal_lines_entry ON journal_lines(journal_entry_id);
CREATE INDEX IF NOT EXISTS idx_journal_lines_account ON journal_lines(account_id);
CREATE INDEX IF NOT EXISTS idx_maintenance_property ON maintenance_requests(property_id);
CREATE INDEX IF NOT EXISTS idx_maintenance_status ON maintenance_requests(status);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_tenant ON notifications(tenant_id);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_token ON sessions(token);

-- ============================================
-- INSERT DEFAULT DATA
-- ============================================

-- Default roles
INSERT INTO roles (name, description) VALUES 
  ('super_admin', 'Full system access'),
  ('property_manager', 'Manage assigned properties'),
  ('accountant', 'Financial management and reconciliation'),
  ('landlord', 'View property financials'),
  ('caretaker', 'Maintenance and meter readings'),
  ('tenant', 'Tenant self-service portal')
ON CONFLICT (name) DO NOTHING;

-- Default permissions
INSERT INTO permissions (name, resource, action, description) VALUES
  ('manage_users', 'users', 'manage', 'Create and manage users'),
  ('manage_roles', 'roles', 'manage', 'Assign roles'),
  ('manage_properties', 'properties', 'manage', 'Create and manage properties'),
  ('manage_apartments', 'apartments', 'manage', 'Create and manage apartments'),
  ('manage_tenants', 'tenants', 'manage', 'Register and manage tenants'),
  ('manage_leases', 'leases', 'manage', 'Create and manage leases'),
  ('manage_invoices', 'invoices', 'manage', 'Create and manage invoices'),
  ('manage_payments', 'payments', 'manage', 'Record and manage payments'),
  ('manage_mpesa', 'mpesa', 'manage', 'Configure M-Pesa integration'),
  ('view_reports', 'reports', 'view', 'View financial reports'),
  ('manage_expenses', 'expenses', 'manage', 'Record and approve expenses'),
  ('manage_maintenance', 'maintenance', 'manage', 'Handle maintenance requests'),
  ('manage_accounting', 'accounting', 'manage', 'Double-entry accounting'),
  ('manage_landlords', 'landlords', 'manage', 'Manage landlord profiles'),
  ('view_dashboard', 'dashboard', 'view', 'Access main dashboard'),
  ('manage_settings', 'settings', 'manage', 'System configuration'),
  ('view_audit_logs', 'audit_logs', 'view', 'Access audit trail'),
  ('manage_notifications', 'notifications', 'manage', 'Configure notifications'),
  ('manage_reconciliation', 'reconciliation', 'manage', 'Payment reconciliation'),
  ('manage_water', 'water', 'manage', 'Water meter management')
ON CONFLICT (name) DO NOTHING;

-- Assign all permissions to super_admin
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.name = 'super_admin'
ON CONFLICT DO NOTHING;

-- Default expense categories
INSERT INTO expense_categories (name, description) VALUES
  ('Repairs & Maintenance', 'Building and fixture repairs'),
  ('Security', 'Security services and equipment'),
  ('Cleaning', 'Cleaning services and supplies'),
  ('Water', 'Water supply costs'),
  ('Electricity', 'Electricity costs for common areas'),
  ('Insurance', 'Property insurance'),
  ('Property Rates', 'Government property rates'),
  ('Management Fees', 'Property management fees'),
  ('Garbage Collection', 'Waste management'),
  ('Contractor Payments', 'External contractor services'),
  ('Other Expenses', 'Miscellaneous expenses')
ON CONFLICT (name) DO NOTHING;

-- Default chart of accounts
INSERT INTO chart_of_accounts (account_code, account_name, account_type, account_category, description) VALUES
  ('1000', 'Current Assets', 'asset', 'current_asset', 'All current assets'),
  ('1010', 'Accounts Receivable - Tenants', 'asset', 'current_asset', 'Tenant receivables'),
  ('1020', 'M-Pesa Clearing Account', 'asset', 'current_asset', 'Pending M-Pesa payments'),
  ('1030', 'Bank - Main Account', 'asset', 'current_asset', 'Primary bank account'),
  ('1040', 'Security Deposits Held', 'asset', 'current_asset', 'Security deposits in bank'),
  ('1100', 'Fixed Assets', 'asset', 'fixed_asset', 'Property and equipment'),
  ('1110', 'Buildings', 'asset', 'fixed_asset', 'Rental properties'),
  ('2000', 'Current Liabilities', 'liability', 'current_liability', 'All current liabilities'),
  ('2010', 'Tenant Security Deposits', 'liability', 'current_liability', 'Deposits owed to tenants'),
  ('2020', 'Landlord Payable', 'liability', 'current_liability', 'Amounts owed to landlords'),
  ('2030', 'Accounts Payable', 'liability', 'current_liability', 'Supplier payables'),
  ('3000', 'Equity', 'equity', 'equity', 'Owner equity'),
  ('3010', 'Owner Capital', 'equity', 'equity', 'Initial capital'),
  ('3020', 'Retained Earnings', 'equity', 'equity', 'Accumulated profits'),
  ('4000', 'Rental Income', 'income', 'revenue', 'Monthly rent income'),
  ('4010', 'Water Income', 'income', 'revenue', 'Water charges income'),
  ('4020', 'Service Charge Income', 'income', 'revenue', 'Service charge income'),
  ('4030', 'Garbage Income', 'income', 'revenue', 'Garbage collection income'),
  ('4040', 'Management Fee Income', 'income', 'revenue', 'Management commission'),
  ('4050', 'Other Income', 'income', 'revenue', 'Miscellaneous income'),
  ('4060', 'Late Payment Penalties', 'income', 'revenue', 'Penalty income'),
  ('5000', 'Operating Expenses', 'expense', 'operating', 'All operating expenses'),
  ('5010', 'Repairs & Maintenance', 'expense', 'operating', 'Maintenance costs'),
  ('5020', 'Security Expenses', 'expense', 'operating', 'Security costs'),
  ('5030', 'Cleaning Expenses', 'expense', 'operating', 'Cleaning costs'),
  ('5040', 'Insurance Expense', 'expense', 'operating', 'Insurance premiums'),
  ('5050', 'Utilities Expense', 'expense', 'operating', 'Utility costs'),
  ('5060', 'Management Fees Expense', 'expense', 'operating', 'Management commission paid'),
  ('5070', 'Other Expenses', 'expense', 'operating', 'Miscellaneous expenses')
ON CONFLICT (account_code) DO NOTHING;

-- Default system settings
INSERT INTO system_settings (setting_key, setting_value, setting_type, description, category) VALUES
  ('billing_day', '1', 'number', 'Day of month to generate invoices', 'billing'),
  ('grace_period_days', '5', 'number', 'Days after due date before marking overdue', 'billing'),
  ('late_penalty_rate', '0', 'number', 'Late payment penalty rate (%)', 'billing'),
  ('currency', 'KES', 'string', 'Default currency', 'general'),
  ('timezone', 'Africa/Nairobi', 'string', 'System timezone', 'general'),
  ('sms_enabled', 'false', 'boolean', 'Enable SMS notifications', 'notifications'),
  ('email_enabled', 'false', 'boolean', 'Enable email notifications', 'notifications'),
  ('auto_generate_invoices', 'true', 'boolean', 'Auto-generate monthly invoices', 'billing'),
  ('payment_allocation_method', 'oldest_first', 'string', 'Payment allocation strategy', 'billing'),
  ('mpesa_sandbox', 'true', 'boolean', 'Use M-Pesa sandbox environment', 'mpesa')
ON CONFLICT (setting_key) DO NOTHING;

-- Add foreign key for apartments.current_tenant_id (now that tenants table exists)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'apartments_current_tenant_fkey'
  ) THEN
    ALTER TABLE apartments ADD CONSTRAINT apartments_current_tenant_fkey 
      FOREIGN KEY (current_tenant_id) REFERENCES tenants(id) ON DELETE SET NULL;
  END IF;
END $$;
`;

async function migrate() {
  try {
    console.log('Running database migrations...');
    await pool.query(migrationSQL);
    console.log('✅ Database migrations completed successfully!');
  } catch (error) {
    console.error('❌ Migration failed:', error.message);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

migrate();

module.exports = { migrate };

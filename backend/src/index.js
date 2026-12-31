const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const config = require('./config');

const app = express();

// Security middleware
app.use(helmet({
  contentSecurityPolicy: false, // Disable for M-Pesa callbacks
  crossOriginEmbedderPolicy: false
}));

// CORS
app.use(cors({
  origin: config.frontendUrl,
  credentials: true
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 1000,
  standardHeaders: true,
  legacyHeaders: false
});
app.use(limiter);

// Stricter rate limit for auth
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { error: 'Too many attempts, please try again later' }
});

// Body parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Logging
if (config.nodeEnv !== 'test') {
  app.use(morgan('combined'));
}

// Static files for uploads
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString(), environment: config.nodeEnv });
});

// API Routes
app.use('/api/auth', authLimiter, require('./routes/api/auth'));
app.use('/api/dashboard', require('./routes/api/dashboard'));
app.use('/api/landlords', require('./routes/api/landlords'));
app.use('/api/properties', require('./routes/api/properties'));
app.use('/api/apartments', require('./routes/api/apartments'));
app.use('/api/tenants', require('./routes/api/tenants'));
app.use('/api/invoices', require('./routes/api/invoices'));
app.use('/api/payments', require('./routes/api/payments'));
app.use('/api/mpesa', require('./routes/api/mpesa'));
app.use('/api/users', require('./routes/api/users'));
app.use('/api/audit-logs', require('./routes/api/auditLogs'));
app.use('/api/expenses', require('./routes/api/expenses'));
app.use('/api/accounting', require('./routes/api/accounting'));
app.use('/api/settings', require('./routes/api/settings'));
app.use('/api/reports', require('./routes/api/reports'));

// Catch-all for API 404s
app.use('/api/*', (req, res) => {
  res.status(404).json({ error: 'API endpoint not found' });
});

// Error handler
app.use((err, req, res, next) => {
  console.error('Server error:', err);
  res.status(500).json({ error: config.nodeEnv === 'production' ? 'Internal server error' : err.message });
});

// Start server
if (config.nodeEnv !== 'test') {
  const PORT = config.port;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`🏢 Apartment Management System API running on port ${PORT}`);
    console.log(`📍 Environment: ${config.nodeEnv}`);
    console.log(`🌐 Frontend URL: ${config.frontendUrl}`);
  });
}

module.exports = app;

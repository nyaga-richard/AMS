const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const UserModel = require('../../models/user');
const config = require('../../config');
const { logAction } = require('../../middleware/audit');

const router = express.Router();

// Register
router.post('/register', async (req, res) => {
  try {
    const { email, password, name, phone } = req.body;
    if (!email || !password || !name) {
      return res.status(400).json({ error: 'Email, password, and name are required' });
    }

    const existing = await UserModel.findByEmail(email);
    if (existing) {
      return res.status(400).json({ error: 'User already exists' });
    }

    // Create user
    const user = await UserModel.create({ email, name, phone });

    // Store password in accounts table (Better Auth compatible)
    const { query } = require('../../db/pool');
    const hashedPassword = await bcrypt.hash(password, 12);
    await query(
      `INSERT INTO accounts (user_id, account_id, provider_id, password)
       VALUES ($1, $2, 'credential', $3)`,
      [user.id, user.id, hashedPassword]
    );

    // Generate token
    const token = jwt.sign({ userId: user.id }, config.jwt.secret, { expiresIn: config.jwt.expiresIn });

    await logAction({ userId: user.id, action: 'create', entityType: 'user', entityId: user.id, description: 'User registered' });

    res.status(201).json({ user: { id: user.id, email: user.email, name: user.name }, token });
  } catch (error) {
    console.error('Register error:', error);
    res.status(500).json({ error: 'Registration failed' });
  }
});

// Login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const user = await UserModel.findByEmail(email);
    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Check password
    const { query } = require('../../db/pool');
    const accountResult = await query(
      `SELECT password FROM accounts WHERE user_id = $1 AND provider_id = 'credential'`,
      [user.id]
    );

    if (accountResult.rows.length === 0 || !accountResult.rows[0].password) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const isValid = await bcrypt.compare(password, accountResult.rows[0].password);
    if (!isValid) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Get roles
    const roles = await UserModel.getUserRoles(user.id);

    // Generate token
    const token = jwt.sign({ userId: user.id }, config.jwt.secret, { expiresIn: config.jwt.expiresIn });

    // Create session
    const { v4: uuidv4 } = require('uuid');
    const sessionToken = uuidv4();
    await query(
      `INSERT INTO sessions (id, user_id, token, expires_at, ip_address, user_agent)
       VALUES ($1, $2, $3, NOW() + INTERVAL '7 days', $4, $5)`,
      [uuidv4(), user.id, sessionToken, req.ip, req.headers['user-agent']]
    );

    await logAction({ userId: user.id, action: 'login', entityType: 'user', entityId: user.id, ipAddress: req.ip, description: 'User logged in' });

    res.json({
      user: { id: user.id, email: user.email, name: user.name, roles },
      token
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Login failed' });
  }
});

// Get current user
router.get('/me', require('../../middleware/auth').authenticate, async (req, res) => {
  try {
    const roles = await UserModel.getUserRoles(req.user.id);
    res.json({ user: { ...req.user, roles } });
  } catch (error) {
    res.status(500).json({ error: 'Failed to get user info' });
  }
});

// Logout
router.post('/logout', require('../../middleware/auth').authenticate, async (req, res) => {
  try {
    const { query } = require('../../db/pool');
    await query('DELETE FROM sessions WHERE user_id = $1', [req.user.id]);
    res.json({ message: 'Logged out successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Logout failed' });
  }
});

module.exports = router;

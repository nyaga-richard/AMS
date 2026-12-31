const jwt = require('jsonwebtoken');
const config = require('../config');
const UserModel = require('../models/user');

// Authenticate JWT token
const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Access denied. No token provided.' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, config.jwt.secret);
    
    const user = await UserModel.findById(decoded.userId);
    if (!user) {
      return res.status(401).json({ error: 'User not found.' });
    }

    req.user = user;
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Token expired.' });
    }
    return res.status(401).json({ error: 'Invalid token.' });
  }
};

// Check if user has required permission
const authorize = (...requiredPermissions) => {
  return async (req, res, next) => {
    try {
      // Super admin has all permissions
      const isSuperAdmin = await UserModel.hasRole(req.user.id, 'super_admin');
      if (isSuperAdmin) {
        return next();
      }

      for (const permission of requiredPermissions) {
        const hasPermission = await UserModel.hasPermission(req.user.id, permission);
        if (!hasPermission) {
          return res.status(403).json({ error: 'Insufficient permissions.' });
        }
      }
      next();
    } catch (error) {
      return res.status(500).json({ error: 'Authorization check failed.' });
    }
  };
};

// Check if user has any of the required roles
const authorizeRole = (...roles) => {
  return async (req, res, next) => {
    try {
      for (const role of roles) {
        const hasRole = await UserModel.hasRole(req.user.id, role);
        if (hasRole) {
          return next();
        }
      }
      return res.status(403).json({ error: 'Insufficient role.' });
    } catch (error) {
      return res.status(500).json({ error: 'Role check failed.' });
    }
  };
};

// Optional auth - attaches user if token present but doesn't block
const optionalAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next();
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, config.jwt.secret);
    const user = await UserModel.findById(decoded.userId);
    if (user) {
      req.user = user;
    }
  } catch (error) {
    // Ignore auth errors for optional auth
  }
  next();
};

module.exports = { authenticate, authorize, authorizeRole, optionalAuth };

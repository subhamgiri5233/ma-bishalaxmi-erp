const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { ROLES } = require('../constants/roles');

const authenticateToken = async (req, res, next) => {
  try {
    let token = null;

    // Check HTTP-only cookie first
    if (req.cookies && req.cookies.token) {
      token = req.cookies.token;
    } else if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
      // Fallback for API clients/Postman
      token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Authentication token missing. Please sign in.',
        error: 'UNAUTHORIZED'
      });
    }

    const secret = process.env.JWT_SECRET || 'maity_sonas_secret_key_development_only_change_in_production_2026';
    const decoded = jwt.verify(token, secret);

    const user = await User.findById(decoded.userId);

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Account not found or deleted.',
        error: 'USER_NOT_FOUND'
      });
    }

    if (user.status !== 'ACTIVE') {
      return res.status(403).json({
        success: false,
        message: 'This account has been deactivated. Please contact your administrator.',
        error: 'ACCOUNT_DEACTIVATED'
      });
    }

    req.user = user;
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Session has expired. Please sign in again.',
        error: 'TOKEN_EXPIRED'
      });
    }

    return res.status(401).json({
      success: false,
      message: 'Invalid authentication token.',
      error: 'INVALID_TOKEN'
    });
  }
};

const requireAdmin = (req, res, next) => {
  if (!req.user || req.user.role !== ROLES.ADMIN) {
    return res.status(403).json({
      success: false,
      message: 'Access denied. Administrative privileges required.',
      error: 'FORBIDDEN_ADMIN_ONLY'
    });
  }
  next();
};

const hasPermission = (permissionKey) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required.',
        error: 'UNAUTHORIZED'
      });
    }

    // Admins always have access to all modules
    if (req.user.role === ROLES.ADMIN) {
      return next();
    }

    // Check specific permission flag
    if (req.user.permissions && req.user.permissions[permissionKey] === true) {
      return next();
    }

    return res.status(403).json({
      success: false,
      message: `Access denied. You do not possess '${permissionKey}' authorization.`,
      error: 'FORBIDDEN_INSUFFICIENT_PERMISSIONS'
    });
  };
};

const requireModule = (moduleName) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required.',
        error: 'UNAUTHORIZED'
      });
    }

    // Admins always have access to all modules
    if (req.user.role === ROLES.ADMIN) {
      return next();
    }

    const userModules = req.user.allowedModules || ['BUSINESS'];
    if (!userModules.includes(moduleName)) {
      return res.status(403).json({
        success: false,
        message: `Access denied. You do not have permission to access the ${moduleName} module.`,
        error: 'FORBIDDEN_MODULE_ACCESS'
      });
    }

    next();
  };
};

const requireFisheryEmployee = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required.',
      error: 'UNAUTHORIZED'
    });
  }

  if (req.user.role === ROLES.ADMIN) {
    return next();
  }

  if (req.user.role === ROLES.FISHERY_EMPLOYEE && req.user.fisheryEmployeeId) {
    return next();
  }

  return res.status(403).json({
    success: false,
    message: 'Access denied. Fishery employee credentials required.',
    error: 'FORBIDDEN_FISHERY_EMPLOYEE_ONLY'
  });
};

module.exports = {
  authenticateToken,
  protect: authenticateToken,
  requireAdmin,
  hasPermission,
  requireModule,
  requireFisheryEmployee
};


const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { logAudit } = require('../services/auditService');

const generateToken = (userId, role) => {
  const secret = process.env.JWT_SECRET || 'maity_sonas_secret_key_development_only_change_in_production_2026';
  return jwt.sign({ userId, role }, secret, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d'
  });
};

const sendTokenCookie = (res, token) => {
  const isProduction = process.env.NODE_ENV === 'production';
  const cookieOptions = {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'strict' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
  };

  res.cookie('token', token, cookieOptions);
};

const login = async (req, res, next) => {
  try {
    const { mobileNumber, password } = req.body;

    const user = await User.findOne({ mobileNumber });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid mobile number or password.',
        error: 'INVALID_CREDENTIALS'
      });
    }

    if (user.status !== 'ACTIVE') {
      return res.status(403).json({
        success: false,
        message: 'Your account has been deactivated. Please contact the administrator.',
        error: 'ACCOUNT_DEACTIVATED'
      });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid mobile number or password.',
        error: 'INVALID_CREDENTIALS'
      });
    }

    user.lastLoginAt = new Date();
    await user.save();

    const token = generateToken(user._id, user.role);
    sendTokenCookie(res, token);

    await logAudit({
      userId: user._id,
      userName: user.name,
      action: 'USER_LOGIN',
      entityType: 'Auth',
      entityId: user._id,
      details: { mobileNumber: user.mobileNumber, role: user.role },
      ipAddress: req.ip,
      userAgent: req.headers['user-agent']
    });

    res.status(200).json({
      success: true,
      message: 'Login successful',
      data: {
        user: user.toJSON(),
        token // Provided for non-browser clients if needed
      }
    });
  } catch (error) {
    next(error);
  }
};

const logout = async (req, res, next) => {
  try {
    const isProduction = process.env.NODE_ENV === 'production';
    res.clearCookie('token', {
      httpOnly: true,
      secure: isProduction,
      sameSite: isProduction ? 'strict' : 'lax'
    });

    if (req.user) {
      await logAudit({
        userId: req.user._id,
        userName: req.user.name,
        action: 'USER_LOGOUT',
        entityType: 'Auth',
        entityId: req.user._id,
        ipAddress: req.ip,
        userAgent: req.headers['user-agent']
      });
    }

    res.status(200).json({
      success: true,
      message: 'Logged out successfully'
    });
  } catch (error) {
    next(error);
  }
};

const getMe = async (req, res, next) => {
  try {
    res.status(200).json({
      success: true,
      data: {
        user: req.user.toJSON()
      }
    });
  } catch (error) {
    next(error);
  }
};

const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user._id);

    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) {
      return res.status(400).json({
        success: false,
        message: 'Current password is incorrect.',
        error: 'INCORRECT_CURRENT_PASSWORD'
      });
    }

    user.passwordHash = await User.hashPassword(newPassword);
    await user.save();

    await logAudit({
      userId: user._id,
      userName: user.name,
      action: 'PASSWORD_CHANGED',
      entityType: 'User',
      entityId: user._id,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent']
    });

    res.status(200).json({
      success: true,
      message: 'Password changed successfully'
    });
  } catch (error) {
    next(error);
  }
};

const updatePreferences = async (req, res, next) => {
  try {
    const { preferredLanguage } = req.body;
    const user = await User.findByIdAndUpdate(
      req.user._id,
      { preferredLanguage },
      { new: true }
    );

    res.status(200).json({
      success: true,
      message: 'Preferences updated successfully',
      data: {
        user: user.toJSON()
      }
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  login,
  logout,
  getMe,
  changePassword,
  updatePreferences
};


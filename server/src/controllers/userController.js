const User = require('../models/User');
const { ROLES } = require('../constants/roles');
const { logAudit } = require('../services/auditService');

const getUsers = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, role, status, search } = req.query;
    const query = {};

    if (role) query.role = role;
    if (status) query.status = status;
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { mobileNumber: { $regex: search, $options: 'i' } }
      ];
    }

    const skip = (Number(page) - 1) * Number(limit);
    const [users, total] = await Promise.all([
      User.find(query).sort({ createdAt: -1 }).skip(skip).limit(Number(limit)),
      User.countDocuments(query)
    ]);

    res.status(200).json({
      success: true,
      data: {
        users,
        pagination: {
          total,
          page: Number(page),
          pages: Math.ceil(total / Number(limit)),
          limit: Number(limit)
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

const createUser = async (req, res, next) => {
  try {
    const { name, mobileNumber, password, role = ROLES.MEMBER, permissions, allowedModules } = req.body;

    const existingUser = await User.findOne({ mobileNumber });
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: 'A user with this mobile number is already registered.',
        error: 'MOBILE_EXISTS'
      });
    }

    const passwordHash = await User.hashPassword(password);
    const newUser = await User.create({
      name,
      mobileNumber,
      passwordHash,
      role,
      permissions: permissions || undefined,
      allowedModules: Array.isArray(allowedModules) ? allowedModules : undefined,
      status: 'ACTIVE'
    });

    await logAudit({
      userId: req.user._id,
      userName: req.user.name,
      action: 'USER_CREATED',
      entityType: 'User',
      entityId: newUser._id,
      details: {
        name: newUser.name,
        mobileNumber: newUser.mobileNumber,
        role: newUser.role,
        allowedModules: newUser.allowedModules
      },
      ipAddress: req.ip,
      userAgent: req.headers['user-agent']
    });

    res.status(201).json({
      success: true,
      message: 'New member account created successfully.',
      data: {
        user: newUser.toJSON()
      }
    });
  } catch (error) {
    next(error);
  }
};

const getUserById = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User account not found.',
        error: 'USER_NOT_FOUND'
      });
    }

    res.status(200).json({
      success: true,
      data: { user: user.toJSON() }
    });
  } catch (error) {
    next(error);
  }
};

const updateUser = async (req, res, next) => {
  try {
    const { name, mobileNumber, permissions, status, newPassword, allowedModules } = req.body;
    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User account not found.',
        error: 'USER_NOT_FOUND'
      });
    }

    // Prevent deactivating or demoting the last active admin
    if (user.role === ROLES.ADMIN && status === 'INACTIVE') {
      const activeAdminCount = await User.countDocuments({ role: ROLES.ADMIN, status: 'ACTIVE' });
      if (activeAdminCount <= 1) {
        return res.status(400).json({
          success: false,
          message: 'Cannot deactivate the sole active administrator account.',
          error: 'CANNOT_DEACTIVATE_LAST_ADMIN'
        });
      }
    }

    if (mobileNumber && mobileNumber !== user.mobileNumber) {
      const duplicate = await User.findOne({ mobileNumber, _id: { $ne: user._id } });
      if (duplicate) {
        return res.status(409).json({
          success: false,
          message: 'Another user with this mobile number already exists.',
          error: 'MOBILE_EXISTS'
        });
      }
      user.mobileNumber = mobileNumber;
    }

    if (name) user.name = name;
    if (permissions) user.permissions = { ...user.permissions, ...permissions };
    if (status) user.status = status;
    if (Array.isArray(allowedModules) && allowedModules.length > 0) user.allowedModules = allowedModules;
    if (newPassword) {
      user.passwordHash = await User.hashPassword(newPassword);
    }

    await user.save();

    await logAudit({
      userId: req.user._id,
      userName: req.user.name,
      action: 'USER_UPDATED',
      entityType: 'User',
      entityId: user._id,
      details: { name: user.name, status: user.status },
      ipAddress: req.ip,
      userAgent: req.headers['user-agent']
    });

    res.status(200).json({
      success: true,
      message: 'User account updated successfully.',
      data: { user: user.toJSON() }
    });
  } catch (error) {
    next(error);
  }
};

const toggleUserStatus = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User account not found.',
        error: 'USER_NOT_FOUND'
      });
    }

    const newStatus = user.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';

    if (user.role === ROLES.ADMIN && newStatus === 'INACTIVE') {
      const activeAdminCount = await User.countDocuments({ role: ROLES.ADMIN, status: 'ACTIVE' });
      if (activeAdminCount <= 1) {
        return res.status(400).json({
          success: false,
          message: 'Cannot deactivate the sole active administrator account.',
          error: 'CANNOT_DEACTIVATE_LAST_ADMIN'
        });
      }
    }

    user.status = newStatus;
    await user.save();

    await logAudit({
      userId: req.user._id,
      userName: req.user.name,
      action: newStatus === 'ACTIVE' ? 'USER_ACTIVATED' : 'USER_DEACTIVATED',
      entityType: 'User',
      entityId: user._id,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent']
    });

    res.status(200).json({
      success: true,
      message: `User successfully ${newStatus === 'ACTIVE' ? 'activated' : 'deactivated'}.`,
      data: { user: user.toJSON() }
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getUsers,
  createUser,
  getUserById,
  updateUser,
  toggleUserStatus
};


const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { ROLES, DEFAULT_MEMBER_PERMISSIONS } = require('../constants/roles');

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'User name is required'],
      trim: true,
      maxlength: [100, 'Name cannot exceed 100 characters']
    },
    mobileNumber: {
      type: String,
      required: [true, 'Mobile number is required'],
      unique: true,
      trim: true,
      match: [/^[6-9]\d{9}$/, 'Please provide a valid 10-digit Indian mobile number']
    },
    passwordHash: {
      type: String,
      required: [true, 'Password is required']
    },
    role: {
      type: String,
      enum: Object.values(ROLES),
      default: ROLES.MEMBER
    },
    permissions: {
      canRecordPurchases: { type: Boolean, default: false },
      canRecordSales: { type: Boolean, default: true },
      canViewReports: { type: Boolean, default: false },
      canViewInventory: { type: Boolean, default: true },
      canManageStockAdjustments: { type: Boolean, default: false },
      // Rice Trading Permissions
      canManageFarmers: { type: Boolean, default: false },
      canDisburseAdvances: { type: Boolean, default: false },
      canProcurePaddy: { type: Boolean, default: false },
      canManagePaddySales: { type: Boolean, default: false },
      canManageTransport: { type: Boolean, default: false },
      // Jewellery Permissions
      canManageJewellery: { type: Boolean, default: true },
      canCreateJewelleryBill: { type: Boolean, default: true }
    },
    status: {
      type: String,
      enum: ['ACTIVE', 'INACTIVE'],
      default: 'ACTIVE'
    },
    allowedModules: {
      type: [String],
      enum: ['BUSINESS', 'JEWELLERY', 'FISHERY', 'RICE_TRADING', 'CONSOLIDATED'],
      default: ['BUSINESS']
    },
    fisheryEmployeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'FisheryEmployee',
      default: null
    },
    preferredLanguage: {
      type: String,
      enum: ['en', 'bn'],
      default: 'en'
    },
    lastLoginAt: {
      type: Date
    }
  },
  {
    timestamps: true
  }
);

// Method to verify password
userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.passwordHash);
};

// Static method to hash password
userSchema.statics.hashPassword = async function (plainPassword) {
  const salt = await bcrypt.genSalt(12);
  return bcrypt.hash(plainPassword, salt);
};

// Transform to remove passwordHash from output
userSchema.methods.toJSON = function () {
  const user = this.toObject();
  delete user.passwordHash;
  if (user.role === ROLES.ADMIN) {
    user.allowedModules = ['BUSINESS', 'JEWELLERY', 'FISHERY', 'RICE_TRADING', 'CONSOLIDATED'];
  }
  return user;
};

// Indexing
userSchema.index({ role: 1, status: 1 });

const User = mongoose.model('User', userSchema);

module.exports = User;


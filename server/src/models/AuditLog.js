const mongoose = require('mongoose');

const auditLogSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    userName: {
      type: String
    },
    action: {
      type: String,
      required: true
    },
    entityType: {
      type: String,
      enum: [
        'User',
        'Product',
        'Category',
        'Customer',
        'EnterpriseCustomerAdvance',
        'Mahajon',
        'MahajonAdvance',
        'Payment',
        'Purchase',
        'Sale',
        'StockAdjustment',
        'Auth',
        'System',
        'FisheryEmployee',
        'FisheryAttendance',
        'FisheryPayroll',
        'FisheryPayment',
        'JewelleryBill',
        'JewelleryAdvance',
        'JewelleryRate',
        'JewelleryItem',
        'Farmer',
        'FarmerAdvance',
        'PaddyProcurement',
        'PaddySale',
        'RiceTradingExpense'
      ],
      required: true
    },
    entityId: {
      type: mongoose.Schema.Types.ObjectId
    },
    details: {
      type: mongoose.Schema.Types.Mixed,
      default: {}
    },
    ipAddress: {
      type: String,
      default: ''
    },
    userAgent: {
      type: String,
      default: ''
    },
    timestamp: {
      type: Date,
      default: Date.now
    }
  },
  {
    timestamps: false
  }
);

auditLogSchema.index({ timestamp: -1 });
auditLogSchema.index({ userId: 1, timestamp: -1 });
auditLogSchema.index({ entityType: 1, entityId: 1 });
auditLogSchema.index({ action: 1 });

const AuditLog = mongoose.model('AuditLog', auditLogSchema);

module.exports = AuditLog;


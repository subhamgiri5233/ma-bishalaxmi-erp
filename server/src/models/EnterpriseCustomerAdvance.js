const mongoose = require('mongoose');

const enterpriseCustomerAdvanceSchema = new mongoose.Schema(
  {
    receiptNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
      index: true
    },
    advanceDate: {
      type: Date,
      default: Date.now,
      index: true
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      required: [true, 'Customer is required for advance deposit'],
      index: true
    },
    customerCode: {
      type: String,
      trim: true,
      default: ''
    },
    customerName: {
      type: String,
      required: [true, 'Customer name is required'],
      trim: true
    },
    customerMobile: {
      type: String,
      trim: true,
      default: ''
    },
    address: {
      type: String,
      trim: true,
      default: ''
    },
    amount: {
      type: Number,
      required: [true, 'Advance amount is required'],
      min: [1, 'Advance amount must be greater than zero']
    },
    paymentMethod: {
      type: String,
      enum: ['CASH', 'UPI', 'ONLINE', 'CARD', 'BANK', 'BANK_TRANSFER'],
      default: 'CASH'
    },
    transactionRef: {
      type: String,
      trim: true,
      default: ''
    },
    purpose: {
      type: String,
      trim: true,
      default: 'Material / Goods Booking Advance'
    },
    notes: {
      type: String,
      trim: true,
      default: ''
    },
    status: {
      type: String,
      enum: ['ACTIVE', 'CANCELLED'],
      default: 'ACTIVE'
    },
    recordedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    }
  },
  {
    timestamps: true
  }
);

enterpriseCustomerAdvanceSchema.index({ advanceDate: -1 });
enterpriseCustomerAdvanceSchema.index({ customerId: 1, advanceDate: -1 });

module.exports = mongoose.model('EnterpriseCustomerAdvance', enterpriseCustomerAdvanceSchema);

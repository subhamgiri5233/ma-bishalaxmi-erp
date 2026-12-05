const mongoose = require('mongoose');

const mahajonAdvanceSchema = new mongoose.Schema(
  {
    voucherNumber: {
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
    mahajonId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Mahajon',
      required: [true, 'Mahajon is required for advance payment'],
      index: true
    },
    mahajonCode: {
      type: String,
      trim: true,
      default: ''
    },
    mahajonName: {
      type: String,
      required: [true, 'Mahajon name is required'],
      trim: true
    },
    mobileNumber: {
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
      default: 'Wholesale Stock Supply Advance'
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

mahajonAdvanceSchema.index({ advanceDate: -1 });
mahajonAdvanceSchema.index({ mahajonId: 1, advanceDate: -1 });

module.exports = mongoose.model('MahajonAdvance', mahajonAdvanceSchema);

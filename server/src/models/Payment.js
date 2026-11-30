const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema(
  {
    receiptNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true
    },
    paymentDate: {
      type: Date,
      default: Date.now,
      required: true
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      default: null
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
    saleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Sale',
      default: null
    },
    amount: {
      type: Number,
      required: [true, 'Payment amount is required'],
      min: [0.01, 'Payment amount must be greater than zero']
    },
    paymentMode: {
      type: String,
      enum: ['ONLINE', 'CASH'],
      required: [true, 'Payment mode is required']
    },
    paymentSource: {
      type: String,
      enum: ['SALE_INSTANT', 'DUE_COLLECTION'],
      default: 'DUE_COLLECTION'
    },
    utrNumber: {
      type: String,
      trim: true,
      default: ''
    },
    receivedBy: {
      type: String,
      trim: true,
      default: ''
    },
    signatureData: {
      type: String, // Base64 data URL (e.g. data:image/png;base64,...)
      default: ''
    },
    notes: {
      type: String,
      trim: true,
      default: ''
    },
    recordedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    }
  },
  {
    timestamps: true
  }
);

paymentSchema.index({ customerId: 1, paymentDate: -1 });
paymentSchema.index({ paymentDate: -1 });

const Payment = mongoose.model('Payment', paymentSchema);

module.exports = Payment;


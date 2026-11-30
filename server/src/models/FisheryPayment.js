const mongoose = require('mongoose');

const fisheryPaymentSchema = new mongoose.Schema(
  {
    receiptNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true
    },
    paymentDate: {
      type: Date,
      required: true,
      default: Date.now
    },
    employeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'FisheryEmployee',
      required: [true, 'Employee reference is required']
    },
    employeeCode: {
      type: String,
      required: true
    },
    employeeName: {
      type: String,
      required: true
    },
    payrollId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'FisheryPayroll',
      default: null
    },
    amount: {
      type: Number,
      required: [true, 'Payment amount is required'],
      min: [1, 'Payment amount must be at least ₹1']
    },
    paymentMode: {
      type: String,
      enum: {
        values: ['CASH', 'ONLINE'],
        message: '{VALUE} is not a valid payment mode'
      },
      required: true,
      default: 'CASH'
    },
    utrNumber: {
      type: String,
      trim: true,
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

fisheryPaymentSchema.index({ employeeId: 1, paymentDate: -1 });
fisheryPaymentSchema.index({ paymentDate: -1 });
fisheryPaymentSchema.index({ paymentMode: 1 });

module.exports = mongoose.model('FisheryPayment', fisheryPaymentSchema);


const mongoose = require('mongoose');

const fisheryPayrollSchema = new mongoose.Schema(
  {
    payrollNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true
    },
    employeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'FisheryEmployee',
      required: true
    },
    employeeCode: {
      type: String,
      required: true
    },
    employeeName: {
      type: String,
      required: true
    },
    month: {
      type: Number,
      required: true,
      min: 1,
      max: 12
    },
    year: {
      type: Number,
      required: true,
      min: 2020
    },
    salaryType: {
      type: String,
      enum: ['DAILY_WAGE', 'MONTHLY_FIXED'],
      required: true
    },
    presentDays: {
      type: Number,
      default: 0
    },
    halfDays: {
      type: Number,
      default: 0
    },
    absentDays: {
      type: Number,
      default: 0
    },
    leaveDays: {
      type: Number,
      default: 0
    },
    baseRate: {
      type: Number,
      required: true,
      min: 0
    },
    grossEarned: {
      type: Number,
      required: true,
      default: 0
    },
    additions: {
      type: Number,
      default: 0 // Bonus / Overtime / Incentives
    },
    deductions: {
      type: Number,
      default: 0 // Advances / Penalties
    },
    netPayable: {
      type: Number,
      required: true,
      default: 0
    },
    amountPaid: {
      type: Number,
      default: 0
    },
    dueBalance: {
      type: Number,
      required: true,
      default: 0
    },
    paymentStatus: {
      type: String,
      enum: ['UNPAID', 'PARTIALLY_PAID', 'PAID'],
      default: 'UNPAID'
    },
    isFinalized: {
      type: Boolean,
      default: false
    },
    finalizedAt: {
      type: Date
    },
    finalizedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    notes: {
      type: String,
      trim: true,
      default: ''
    }
  },
  {
    timestamps: true
  }
);

fisheryPayrollSchema.index({ employeeId: 1, year: 1, month: 1 }, { unique: true });
fisheryPayrollSchema.index({ year: 1, month: 1 });
fisheryPayrollSchema.index({ paymentStatus: 1 });

module.exports = mongoose.model('FisheryPayroll', fisheryPayrollSchema);


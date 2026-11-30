const mongoose = require('mongoose');

const fisheryEmployeeSchema = new mongoose.Schema(
  {
    employeeCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true
    },
    fullName: {
      type: String,
      required: [true, 'Full name is required'],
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
    address: {
      type: String,
      trim: true,
      default: ''
    },
    designation: {
      type: String,
      required: [true, 'Designation is required'],
      trim: true,
      default: 'General Laborer'
    },
    joiningDate: {
      type: Date,
      required: [true, 'Joining date is required'],
      default: Date.now
    },
    salaryType: {
      type: String,
      enum: {
        values: ['DAILY_WAGE', 'MONTHLY_FIXED'],
        message: '{VALUE} is not a valid salary type'
      },
      required: true,
      default: 'DAILY_WAGE'
    },
    baseRate: {
      type: Number,
      required: [true, 'Base salary rate is required'],
      min: [0, 'Base rate cannot be negative']
    },
    status: {
      type: String,
      enum: ['ACTIVE', 'INACTIVE'],
      default: 'ACTIVE'
    },
    totalEarnedSalary: {
      type: Number,
      default: 0
    },
    totalPaidAmount: {
      type: Number,
      default: 0
    },
    outstandingBalance: {
      type: Number,
      default: 0
    },
    lastPaymentDate: {
      type: Date,
      default: null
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

fisheryEmployeeSchema.index({ status: 1 });
fisheryEmployeeSchema.index({ salaryType: 1 });

module.exports = mongoose.model('FisheryEmployee', fisheryEmployeeSchema);

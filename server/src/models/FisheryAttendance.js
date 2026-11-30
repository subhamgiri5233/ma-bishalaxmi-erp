const mongoose = require('mongoose');

const fisheryAttendanceSchema = new mongoose.Schema(
  {
    employeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'FisheryEmployee',
      required: [true, 'Employee reference is required']
    },
    employeeCode: {
      type: String,
      required: true,
      trim: true
    },
    employeeName: {
      type: String,
      required: true,
      trim: true
    },
    attendanceDate: {
      type: Date,
      required: [true, 'Attendance date is required']
    },
    status: {
      type: String,
      enum: {
        values: ['PRESENT', 'ABSENT', 'HALF_DAY', 'LEAVE'],
        message: '{VALUE} is not a valid attendance status'
      },
      required: true,
      default: 'PRESENT'
    },
    wageMultiplier: {
      type: Number,
      required: true,
      default: 1.0 // PRESENT: 1.0, HALF_DAY: 0.5, ABSENT: 0.0, LEAVE: 0.0
    },
    wageEarned: {
      type: Number,
      required: true,
      default: 0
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
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    }
  },
  {
    timestamps: true
  }
);

// Compound unique index: Only one attendance record per employee per calendar date
fisheryAttendanceSchema.index({ employeeId: 1, attendanceDate: 1 }, { unique: true });
fisheryAttendanceSchema.index({ attendanceDate: -1 });
fisheryAttendanceSchema.index({ status: 1 });

module.exports = mongoose.model('FisheryAttendance', fisheryAttendanceSchema);


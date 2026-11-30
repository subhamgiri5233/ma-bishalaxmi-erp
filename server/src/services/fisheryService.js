const mongoose = require('mongoose');
const User = require('../models/User');
const FisheryEmployee = require('../models/FisheryEmployee');
const FisheryAttendance = require('../models/FisheryAttendance');
const FisheryPayroll = require('../models/FisheryPayroll');
const FisheryPayment = require('../models/FisheryPayment');
const { ROLES } = require('../constants/roles');
const { logAudit } = require('./auditService');

// Helper to generate Employee Code e.g. FE-001
const generateEmployeeCode = async () => {
  const count = await FisheryEmployee.countDocuments();
  return `FE-${String(count + 1).padStart(3, '0')}`;
};

// Helper to generate readable sequential numbers
const generateFisheryVoucher = async (prefix, Model) => {
  const date = new Date();
  const yearMonth = `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}`;
  const count = await Model.countDocuments();
  const sequence = String(count + 1).padStart(4, '0');
  return `${prefix}-${yearMonth}-${sequence}`;
};

// Normalize date to UTC midnight (00:00:00.000Z)
const normalizeDate = (d) => {
  const dateObj = new Date(d);
  return new Date(Date.UTC(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate()));
};

/**
 * 1. Create Fishery Employee (Creates User Auth + Fishery Profile)
 */
const createEmployee = async ({
  fullName,
  mobileNumber,
  address,
  designation,
  joiningDate,
  salaryType,
  baseRate,
  password,
  notes,
  user,
  ipAddress,
  userAgent
}) => {
  // Validate mobile number uniqueness across both User and FisheryEmployee
  const existingUser = await User.findOne({ mobileNumber });
  if (existingUser) {
    const error = new Error('An account with this mobile number already exists.');
    error.statusCode = 409;
    throw error;
  }

  const existingEmployee = await FisheryEmployee.findOne({ mobileNumber });
  if (existingEmployee) {
    const error = new Error('An employee with this mobile number already exists.');
    error.statusCode = 409;
    throw error;
  }

  const employeeCode = await generateEmployeeCode();
  const passwordHash = await User.hashPassword(password || 'Fishery@123');

  // Create User auth account for centralized login
  const newUser = await User.create({
    name: fullName.trim(),
    mobileNumber: mobileNumber.trim(),
    passwordHash,
    role: ROLES.FISHERY_EMPLOYEE,
    allowedModules: ['FISHERY'],
    status: 'ACTIVE',
    preferredLanguage: 'bn'
  });

  // Create Fishery Employee Profile
  const employee = await FisheryEmployee.create({
    employeeCode,
    userId: newUser._id,
    fullName: fullName.trim(),
    mobileNumber: mobileNumber.trim(),
    address: address ? address.trim() : '',
    designation: designation.trim(),
    joiningDate: joiningDate ? new Date(joiningDate) : new Date(),
    salaryType: salaryType || 'DAILY_WAGE',
    baseRate: Number(baseRate),
    status: 'ACTIVE',
    notes: notes ? notes.trim() : ''
  });

  // Link employee profile ID in User document
  newUser.fisheryEmployeeId = employee._id;
  await newUser.save();

  await logAudit({
    userId: user._id,
    userName: user.name,
    action: 'FISHERY_EMPLOYEE_CREATED',
    entityType: 'FisheryEmployee',
    entityId: employee._id,
    details: { employeeCode, fullName, designation, salaryType, baseRate },
    ipAddress,
    userAgent
  });

  return employee;
};

/**
 * 2. Update Fishery Employee Details
 */
const updateEmployee = async (id, updateData, user, ipAddress, userAgent) => {
  const employee = await FisheryEmployee.findById(id);
  if (!employee) {
    const error = new Error('Fishery employee not found.');
    error.statusCode = 404;
    throw error;
  }

  if (updateData.fullName) employee.fullName = updateData.fullName.trim();
  if (updateData.address !== undefined) employee.address = updateData.address.trim();
  if (updateData.designation) employee.designation = updateData.designation.trim();
  if (updateData.salaryType) employee.salaryType = updateData.salaryType;
  if (updateData.baseRate !== undefined) employee.baseRate = Number(updateData.baseRate);
  if (updateData.joiningDate) employee.joiningDate = new Date(updateData.joiningDate);
  if (updateData.notes !== undefined) employee.notes = updateData.notes.trim();

  await employee.save();

  // Also update User display name
  await User.findByIdAndUpdate(employee.userId, { name: employee.fullName });

  await logAudit({
    userId: user._id,
    userName: user.name,
    action: 'FISHERY_EMPLOYEE_UPDATED',
    entityType: 'FisheryEmployee',
    entityId: employee._id,
    details: updateData,
    ipAddress,
    userAgent
  });

  return employee;
};

/**
 * 3. Toggle Status (Active / Inactive)
 */
const toggleEmployeeStatus = async (id, user, ipAddress, userAgent) => {
  const employee = await FisheryEmployee.findById(id);
  if (!employee) {
    const error = new Error('Fishery employee not found.');
    error.statusCode = 404;
    throw error;
  }

  employee.status = employee.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
  await employee.save();

  // Sync with User account
  await User.findByIdAndUpdate(employee.userId, { status: employee.status });

  await logAudit({
    userId: user._id,
    userName: user.name,
    action: 'FISHERY_EMPLOYEE_STATUS_TOGGLED',
    entityType: 'FisheryEmployee',
    entityId: employee._id,
    details: { status: employee.status },
    ipAddress,
    userAgent
  });

  return employee;
};

/**
 * 4. Reset Employee Password
 */
const resetEmployeePassword = async (id, newPassword, user, ipAddress, userAgent) => {
  const employee = await FisheryEmployee.findById(id);
  if (!employee) {
    const error = new Error('Fishery employee not found.');
    error.statusCode = 404;
    throw error;
  }

  const passwordHash = await User.hashPassword(newPassword);
  await User.findByIdAndUpdate(employee.userId, { passwordHash });

  await logAudit({
    userId: user._id,
    userName: user.name,
    action: 'FISHERY_EMPLOYEE_PASSWORD_RESET',
    entityType: 'FisheryEmployee',
    entityId: employee._id,
    details: { employeeCode: employee.employeeCode },
    ipAddress,
    userAgent
  });

  return { success: true };
};

/**
 * Helper to recalculate employee's running total earned salary
 */
const recalculateEmployeeEarnings = async (employeeId) => {
  const attendanceAgg = await FisheryAttendance.aggregate([
    { $match: { employeeId: new mongoose.Types.ObjectId(employeeId) } },
    { $group: { _id: null, totalEarned: { $sum: '$wageEarned' } } }
  ]);

  const totalEarnedSalary = attendanceAgg.length > 0 ? Number(attendanceAgg[0].totalEarned.toFixed(2)) : 0;

  const employee = await FisheryEmployee.findById(employeeId);
  if (employee) {
    employee.totalEarnedSalary = totalEarnedSalary;
    employee.outstandingBalance = Number((totalEarnedSalary - (employee.totalPaidAmount || 0)).toFixed(2));
    await employee.save();
  }
};

/**
 * 5. Record Single Attendance
 */
const recordAttendance = async ({
  employeeId,
  attendanceDate,
  status,
  notes,
  user,
  ipAddress,
  userAgent
}) => {
  const employee = await FisheryEmployee.findById(employeeId);
  if (!employee) {
    const error = new Error('Fishery employee not found.');
    error.statusCode = 404;
    throw error;
  }

  const dateNorm = normalizeDate(attendanceDate);

  // Multiplier: PRESENT = 1.0, HALF_DAY = 0.5, ABSENT = 0.0, LEAVE = 0.0
  let wageMultiplier = 0;
  if (status === 'PRESENT') wageMultiplier = 1.0;
  else if (status === 'HALF_DAY') wageMultiplier = 0.5;

  const dailyRate = employee.salaryType === 'DAILY_WAGE'
    ? employee.baseRate
    : Number((employee.baseRate / 30).toFixed(2));

  const wageEarned = Number((wageMultiplier * dailyRate).toFixed(2));

  // Upsert attendance for date
  let attendance = await FisheryAttendance.findOne({
    employeeId: employee._id,
    attendanceDate: dateNorm
  });

  if (attendance) {
    attendance.status = status;
    attendance.wageMultiplier = wageMultiplier;
    attendance.wageEarned = wageEarned;
    attendance.notes = notes ? notes.trim() : '';
    attendance.updatedBy = user._id;
    await attendance.save();
  } else {
    attendance = await FisheryAttendance.create({
      employeeId: employee._id,
      employeeCode: employee.employeeCode,
      employeeName: employee.fullName,
      attendanceDate: dateNorm,
      status,
      wageMultiplier,
      wageEarned,
      notes: notes ? notes.trim() : '',
      recordedBy: user._id
    });
  }

  // Recalculate employee earnings
  await recalculateEmployeeEarnings(employee._id);

  await logAudit({
    userId: user._id,
    userName: user.name,
    action: 'FISHERY_ATTENDANCE_RECORDED',
    entityType: 'FisheryAttendance',
    entityId: attendance._id,
    details: { employeeCode: employee.employeeCode, date: dateNorm, status, wageEarned },
    ipAddress,
    userAgent
  });

  return attendance;
};

/**
 * 6. Record Bulk Attendance for a Date
 */
const recordBulkAttendance = async ({
  attendanceDate,
  records, // [{ employeeId, status, notes }]
  user,
  ipAddress,
  userAgent
}) => {
  const dateNorm = normalizeDate(attendanceDate);
  const updatedIds = new Set();
  const results = [];

  for (const item of records) {
    const employee = await FisheryEmployee.findById(item.employeeId);
    if (!employee) continue;

    let wageMultiplier = 0;
    if (item.status === 'PRESENT') wageMultiplier = 1.0;
    else if (item.status === 'HALF_DAY') wageMultiplier = 0.5;

    const dailyRate = employee.salaryType === 'DAILY_WAGE'
      ? employee.baseRate
      : Number((employee.baseRate / 30).toFixed(2));

    const wageEarned = Number((wageMultiplier * dailyRate).toFixed(2));

    let att = await FisheryAttendance.findOne({
      employeeId: employee._id,
      attendanceDate: dateNorm
    });

    if (att) {
      att.status = item.status;
      att.wageMultiplier = wageMultiplier;
      att.wageEarned = wageEarned;
      att.notes = item.notes ? item.notes.trim() : '';
      att.updatedBy = user._id;
      await att.save();
      results.push(att);
    } else {
      att = await FisheryAttendance.create({
        employeeId: employee._id,
        employeeCode: employee.employeeCode,
        employeeName: employee.fullName,
        attendanceDate: dateNorm,
        status: item.status,
        wageMultiplier,
        wageEarned,
        notes: item.notes ? item.notes.trim() : '',
        recordedBy: user._id
      });
      results.push(att);
    }

    updatedIds.add(employee._id.toString());
  }

  // Recalculate earnings for all affected employees
  for (const empId of updatedIds) {
    await recalculateEmployeeEarnings(empId);
  }

  await logAudit({
    userId: user._id,
    userName: user.name,
    action: 'FISHERY_BULK_ATTENDANCE_RECORDED',
    entityType: 'FisheryAttendance',
    entityId: user._id,
    details: { date: dateNorm, totalRecords: records.length },
    ipAddress,
    userAgent
  });

  return results;
};

/**
 * 7. Calculate Monthly Payroll Preview / Generation
 */
const calculateMonthlyPayroll = async ({ month, year, user }) => {
  const m = Number(month);
  const y = Number(year);

  const startDate = new Date(Date.UTC(y, m - 1, 1));
  const endDate = new Date(Date.UTC(y, m, 0, 23, 59, 59, 999));
  const daysInMonth = new Date(y, m, 0).getDate();

  const employees = await FisheryEmployee.find({ status: 'ACTIVE' }).sort({ employeeCode: 1 });
  const payrollStatements = [];

  for (const emp of employees) {
    // Fetch attendance records for this employee within this month
    const attendances = await FisheryAttendance.find({
      employeeId: emp._id,
      attendanceDate: { $gte: startDate, $lte: endDate }
    });

    let presentDays = 0;
    let halfDays = 0;
    let absentDays = 0;
    let leaveDays = 0;

    for (const a of attendances) {
      if (a.status === 'PRESENT') presentDays++;
      else if (a.status === 'HALF_DAY') halfDays++;
      else if (a.status === 'ABSENT') absentDays++;
      else if (a.status === 'LEAVE') leaveDays++;
    }

    // Gross Earned calculation
    let grossEarned = 0;
    if (emp.salaryType === 'DAILY_WAGE') {
      grossEarned = Number(
        ((presentDays * emp.baseRate) + (halfDays * emp.baseRate * 0.5)).toFixed(2)
      );
    } else {
      // Monthly Fixed: Base - (unpaid absent days * rate/daysInMonth) - (half days * rate/(2*daysInMonth))
      const perDayRate = emp.baseRate / daysInMonth;
      const deductionForAbsent = (absentDays * perDayRate) + (halfDays * perDayRate * 0.5);
      grossEarned = Math.max(0, Number((emp.baseRate - deductionForAbsent).toFixed(2)));
    }

    // Fetch existing payroll record if any
    let payroll = await FisheryPayroll.findOne({
      employeeId: emp._id,
      month: m,
      year: y
    });

    const netPayable = grossEarned; // Baseline before manual additions/deductions

    if (payroll) {
      if (!payroll.isFinalized) {
        payroll.presentDays = presentDays;
        payroll.halfDays = halfDays;
        payroll.absentDays = absentDays;
        payroll.leaveDays = leaveDays;
        payroll.baseRate = emp.baseRate;
        payroll.grossEarned = grossEarned;
        payroll.netPayable = Number((grossEarned + (payroll.additions || 0) - (payroll.deductions || 0)).toFixed(2));
        payroll.dueBalance = Number((payroll.netPayable - (payroll.amountPaid || 0)).toFixed(2));
        payroll.paymentStatus = payroll.dueBalance <= 0 ? 'PAID' : (payroll.amountPaid > 0 ? 'PARTIALLY_PAID' : 'UNPAID');
        await payroll.save();
      }
    } else {
      const payrollNumber = await generateFisheryVoucher('FPR', FisheryPayroll);
      payroll = await FisheryPayroll.create({
        payrollNumber,
        employeeId: emp._id,
        employeeCode: emp.employeeCode,
        employeeName: emp.fullName,
        month: m,
        year: y,
        salaryType: emp.salaryType,
        presentDays,
        halfDays,
        absentDays,
        leaveDays,
        baseRate: emp.baseRate,
        grossEarned,
        additions: 0,
        deductions: 0,
        netPayable,
        amountPaid: 0,
        dueBalance: netPayable,
        paymentStatus: 'UNPAID',
        isFinalized: false
      });
    }

    payrollStatements.push(payroll);
  }

  return payrollStatements;
};

/**
 * 8. Finalize Payroll Statement
 */
const finalizePayroll = async (id, user, ipAddress, userAgent) => {
  const payroll = await FisheryPayroll.findById(id);
  if (!payroll) {
    const error = new Error('Payroll record not found.');
    error.statusCode = 404;
    throw error;
  }

  payroll.isFinalized = true;
  payroll.finalizedAt = new Date();
  payroll.finalizedBy = user._id;
  await payroll.save();

  await logAudit({
    userId: user._id,
    userName: user.name,
    action: 'FISHERY_PAYROLL_FINALIZED',
    entityType: 'FisheryPayroll',
    entityId: payroll._id,
    details: { payrollNumber: payroll.payrollNumber, employeeName: payroll.employeeName },
    ipAddress,
    userAgent
  });

  return payroll;
};

/**
 * 9. Record Salary Payment (Disbursement)
 */
const recordPayment = async ({
  employeeId,
  amount,
  paymentMode,
  utrNumber,
  payrollId,
  notes,
  paymentDate,
  user,
  ipAddress,
  userAgent
}) => {
  const employee = await FisheryEmployee.findById(employeeId);
  if (!employee) {
    const error = new Error('Fishery employee not found.');
    error.statusCode = 404;
    throw error;
  }

  const numAmount = Number(amount);
  if (numAmount <= 0) {
    const error = new Error('Payment amount must be greater than zero.');
    error.statusCode = 400;
    throw error;
  }

  if (paymentMode === 'ONLINE' && (!utrNumber || !utrNumber.trim())) {
    const error = new Error('UTR / Transaction reference number is required for online payments.');
    error.statusCode = 400;
    throw error;
  }

  const receiptNumber = await generateFisheryVoucher('FPAY', FisheryPayment);

  const payment = await FisheryPayment.create({
    receiptNumber,
    paymentDate: paymentDate ? new Date(paymentDate) : new Date(),
    employeeId: employee._id,
    employeeCode: employee.employeeCode,
    employeeName: employee.fullName,
    payrollId: payrollId || null,
    amount: numAmount,
    paymentMode: paymentMode || 'CASH',
    utrNumber: utrNumber ? utrNumber.trim() : '',
    notes: notes ? notes.trim() : '',
    recordedBy: user._id
  });

  // Update employee running totals
  employee.totalPaidAmount = Number(((employee.totalPaidAmount || 0) + numAmount).toFixed(2));
  employee.outstandingBalance = Number(((employee.totalEarnedSalary || 0) - employee.totalPaidAmount).toFixed(2));
  employee.lastPaymentDate = payment.paymentDate;
  await employee.save();

  // If tied to a specific payroll statement, update that payroll statement
  if (payrollId) {
    const payroll = await FisheryPayroll.findById(payrollId);
    if (payroll) {
      payroll.amountPaid = Number(((payroll.amountPaid || 0) + numAmount).toFixed(2));
      payroll.dueBalance = Number(Math.max(0, payroll.netPayable - payroll.amountPaid).toFixed(2));
      payroll.paymentStatus = payroll.dueBalance <= 0 ? 'PAID' : 'PARTIALLY_PAID';
      await payroll.save();
    }
  }

  await logAudit({
    userId: user._id,
    userName: user.name,
    action: 'FISHERY_PAYMENT_RECORDED',
    entityType: 'FisheryPayment',
    entityId: payment._id,
    details: { receiptNumber, employeeName: employee.fullName, amount: numAmount, paymentMode },
    ipAddress,
    userAgent
  });

  return payment;
};

module.exports = {
  createEmployee,
  updateEmployee,
  toggleEmployeeStatus,
  resetEmployeePassword,
  recordAttendance,
  recordBulkAttendance,
  calculateMonthlyPayroll,
  finalizePayroll,
  recordPayment,
  recalculateEmployeeEarnings
};


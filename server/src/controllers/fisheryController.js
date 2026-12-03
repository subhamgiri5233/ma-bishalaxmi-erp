const mongoose = require('mongoose');
const FisheryEmployee = require('../models/FisheryEmployee');
const FisheryAttendance = require('../models/FisheryAttendance');
const FisheryPayroll = require('../models/FisheryPayroll');
const FisheryPayment = require('../models/FisheryPayment');
const fisheryService = require('../services/fisheryService');

// Normalize date to UTC midnight (00:00:00.000Z)
const normalizeDate = (d) => {
  const dateObj = new Date(d);
  return new Date(Date.UTC(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate()));
};

// =========================================================================
// 1. ADMIN DASHBOARD & KPI SUMMARY
// =========================================================================
const getDashboardSummary = async (req, res, next) => {
  try {
    const todayNorm = normalizeDate(new Date());

    const totalEmployees = await FisheryEmployee.countDocuments({ status: 'ACTIVE' });

    // Today's attendance counts
    const todayAttendances = await FisheryAttendance.find({ attendanceDate: todayNorm });
    let presentToday = 0;
    let absentToday = 0;
    let leaveToday = 0;
    let halfDayToday = 0;

    for (const a of todayAttendances) {
      if (a.status === 'PRESENT') presentToday++;
      else if (a.status === 'ABSENT') absentToday++;
      else if (a.status === 'LEAVE') leaveToday++;
      else if (a.status === 'HALF_DAY') halfDayToday++;
    }

    // Financial aggregates across all employees
    const financialAgg = await FisheryEmployee.aggregate([
      {
        $group: {
          _id: null,
          totalEarned: { $sum: '$totalEarnedSalary' },
          totalPaid: { $sum: '$totalPaidAmount' },
          totalOutstanding: { $sum: '$outstandingBalance' }
        }
      }
    ]);

    const totalEarned = financialAgg[0]?.totalEarned || 0;
    const totalPaid = financialAgg[0]?.totalPaid || 0;
    const totalOutstanding = financialAgg[0]?.totalOutstanding || 0;

    // Current Month Salary Expenditure
    const now = new Date();
    const startOfMonth = new Date(Date.UTC(now.getFullYear(), now.getMonth(), 1));
    const endOfMonth = new Date(Date.UTC(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999));

    const monthAttendanceAgg = await FisheryAttendance.aggregate([
      { $match: { attendanceDate: { $gte: startOfMonth, $lte: endOfMonth } } },
      { $group: { _id: null, monthSpend: { $sum: '$wageEarned' } } }
    ]);

    const currentMonthSpend = monthAttendanceAgg[0]?.monthSpend || 0;

    // Recent payments
    const recentPayments = await FisheryPayment.find().sort({ paymentDate: -1 }).limit(5);

    res.status(200).json({
      success: true,
      data: {
        summary: {
          totalEmployees,
          presentToday,
          absentToday,
          leaveToday,
          halfDayToday,
          currentMonthSpend,
          totalEarned,
          totalPaid,
          totalOutstanding
        },
        recentPayments
      }
    });
  } catch (error) {
    next(error);
  }
};

// =========================================================================
// 2. EMPLOYEE MANAGEMENT (ADMIN)
// =========================================================================
const getEmployees = async (req, res, next) => {
  try {
    const { status, search, salaryType } = req.query;
    const query = {};

    if (status) query.status = status;
    if (salaryType) query.salaryType = salaryType;
    if (search) {
      query.$or = [
        { fullName: { $regex: search, $options: 'i' } },
        { employeeCode: { $regex: search, $options: 'i' } },
        { mobileNumber: { $regex: search, $options: 'i' } },
        { designation: { $regex: search, $options: 'i' } }
      ];
    }

    const employees = await FisheryEmployee.find(query).sort({ employeeCode: 1 });

    res.status(200).json({
      success: true,
      data: {
        employees,
        total: employees.length
      }
    });
  } catch (error) {
    next(error);
  }
};

const createEmployee = async (req, res, next) => {
  try {
    const { fullName, mobileNumber, address, designation, joiningDate, salaryType, baseRate, password, notes } = req.body;

    if (!fullName || !mobileNumber || !baseRate) {
      return res.status(400).json({
        success: false,
        message: 'Full name, mobile number, and base salary rate are required.',
        error: 'VALIDATION_ERROR'
      });
    }

    const employee = await fisheryService.createEmployee({
      fullName,
      mobileNumber,
      address,
      designation: designation || 'General Laborer',
      joiningDate,
      salaryType: salaryType || 'DAILY_WAGE',
      baseRate,
      password,
      notes,
      user: req.user,
      ipAddress: req.ip,
      userAgent: req.get('user-agent')
    });

    res.status(201).json({
      success: true,
      message: 'Fishery employee created successfully.',
      data: { employee }
    });
  } catch (error) {
    next(error);
  }
};

const getEmployeeById = async (req, res, next) => {
  try {
    const employee = await FisheryEmployee.findById(req.params.id);
    if (!employee) {
      return res.status(404).json({
        success: false,
        message: 'Employee not found.',
        error: 'EMPLOYEE_NOT_FOUND'
      });
    }

    // Fetch recent attendance and payments
    const recentAttendance = await FisheryAttendance.find({ employeeId: employee._id })
      .sort({ attendanceDate: -1 })
      .limit(30);

    const payments = await FisheryPayment.find({ employeeId: employee._id })
      .sort({ paymentDate: -1 });

    res.status(200).json({
      success: true,
      data: {
        employee,
        recentAttendance,
        payments
      }
    });
  } catch (error) {
    next(error);
  }
};

const updateEmployee = async (req, res, next) => {
  try {
    const employee = await fisheryService.updateEmployee(
      req.params.id,
      req.body,
      req.user,
      req.ip,
      req.get('user-agent')
    );

    res.status(200).json({
      success: true,
      message: 'Employee updated successfully.',
      data: { employee }
    });
  } catch (error) {
    next(error);
  }
};

const toggleEmployeeStatus = async (req, res, next) => {
  try {
    const employee = await fisheryService.toggleEmployeeStatus(
      req.params.id,
      req.user,
      req.ip,
      req.get('user-agent')
    );

    res.status(200).json({
      success: true,
      message: `Employee status changed to ${employee.status}.`,
      data: { employee }
    });
  } catch (error) {
    next(error);
  }
};

const resetEmployeePassword = async (req, res, next) => {
  try {
    const { newPassword } = req.body;
    if (!newPassword || newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters.',
        error: 'INVALID_PASSWORD'
      });
    }

    await fisheryService.resetEmployeePassword(
      req.params.id,
      newPassword,
      req.user,
      req.ip,
      req.get('user-agent')
    );

    res.status(200).json({
      success: true,
      message: 'Employee password reset successfully.'
    });
  } catch (error) {
    next(error);
  }
};

// =========================================================================
// 3. ATTENDANCE MANAGEMENT (ADMIN)
// =========================================================================
const getAttendance = async (req, res, next) => {
  try {
    const { date, employeeId, startDate, endDate, status } = req.query;
    const query = {};

    if (date) {
      query.attendanceDate = normalizeDate(date);
    } else if (startDate || endDate) {
      query.attendanceDate = {};
      if (startDate) query.attendanceDate.$gte = normalizeDate(startDate);
      if (endDate) query.attendanceDate.$lte = normalizeDate(endDate);
    }

    if (employeeId) query.employeeId = employeeId;
    if (status) query.status = status;

    const attendanceRecords = await FisheryAttendance.find(query)
      .sort({ attendanceDate: -1, employeeCode: 1 });

    res.status(200).json({
      success: true,
      data: {
        attendanceRecords,
        total: attendanceRecords.length
      }
    });
  } catch (error) {
    next(error);
  }
};

const getAttendanceMatrix = async (req, res, next) => {
  try {
    const month = Number(req.query.month) || (new Date().getMonth() + 1);
    const year = Number(req.query.year) || new Date().getFullYear();

    const startDate = new Date(Date.UTC(year, month - 1, 1));
    const endDate = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999));
    const daysInMonth = new Date(year, month, 0).getDate();

    const employees = await FisheryEmployee.find({ status: 'ACTIVE' }).sort({ employeeCode: 1 });
    const records = await FisheryAttendance.find({
      attendanceDate: { $gte: startDate, $lte: endDate }
    });

    // Build matrix map: { employeeId: { day: status } }
    const matrix = {};
    for (const r of records) {
      const empId = r.employeeId.toString();
      const day = new Date(r.attendanceDate).getUTCDate();
      if (!matrix[empId]) matrix[empId] = {};
      matrix[empId][day] = r.status;
    }

    res.status(200).json({
      success: true,
      data: {
        month,
        year,
        daysInMonth,
        employees,
        matrix
      }
    });
  } catch (error) {
    next(error);
  }
};

const recordAttendance = async (req, res, next) => {
  try {
    const { employeeId, attendanceDate, status, notes } = req.body;
    if (!employeeId || !attendanceDate || !status) {
      return res.status(400).json({
        success: false,
        message: 'Employee ID, attendance date, and status are required.',
        error: 'VALIDATION_ERROR'
      });
    }

    const attendance = await fisheryService.recordAttendance({
      employeeId,
      attendanceDate,
      status,
      notes,
      user: req.user,
      ipAddress: req.ip,
      userAgent: req.get('user-agent')
    });

    res.status(200).json({
      success: true,
      message: 'Attendance recorded successfully.',
      data: { attendance }
    });
  } catch (error) {
    next(error);
  }
};

const recordBulkAttendance = async (req, res, next) => {
  try {
    const { attendanceDate, records } = req.body;
    if (!attendanceDate || !records || !Array.isArray(records)) {
      return res.status(400).json({
        success: false,
        message: 'Attendance date and records array are required.',
        error: 'VALIDATION_ERROR'
      });
    }

    const results = await fisheryService.recordBulkAttendance({
      attendanceDate,
      records,
      user: req.user,
      ipAddress: req.ip,
      userAgent: req.get('user-agent')
    });

    res.status(200).json({
      success: true,
      message: `Bulk attendance recorded for ${results.length} employees.`,
      data: { count: results.length }
    });
  } catch (error) {
    next(error);
  }
};

// =========================================================================
// 4. PAYROLL & SALARY (ADMIN)
// =========================================================================
const getPayroll = async (req, res, next) => {
  try {
    const { month, year, employeeId, paymentStatus } = req.query;
    const query = {};

    if (month) query.month = Number(month);
    if (year) query.year = Number(year);
    if (employeeId) query.employeeId = employeeId;
    if (paymentStatus) query.paymentStatus = paymentStatus;

    const payrollList = await FisheryPayroll.find(query).sort({ year: -1, month: -1, employeeCode: 1 });

    const totalNetPayable = payrollList.reduce((acc, p) => acc + (p.netPayable || 0), 0);
    const totalAmountPaid = payrollList.reduce((acc, p) => acc + (p.amountPaid || 0), 0);
    const totalDueBalance = payrollList.reduce((acc, p) => acc + (p.dueBalance || 0), 0);

    res.status(200).json({
      success: true,
      data: {
        payrollList,
        summary: {
          totalNetPayable,
          totalAmountPaid,
          totalDueBalance
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

const calculatePayroll = async (req, res, next) => {
  try {
    const { month, year } = req.body;
    if (!month || !year) {
      return res.status(400).json({
        success: false,
        message: 'Month and year are required.',
        error: 'VALIDATION_ERROR'
      });
    }

    const payrollList = await fisheryService.calculateMonthlyPayroll({
      month,
      year,
      user: req.user
    });

    res.status(200).json({
      success: true,
      message: `Payroll calculated for ${payrollList.length} employees.`,
      data: { payrollList }
    });
  } catch (error) {
    next(error);
  }
};

const finalizePayroll = async (req, res, next) => {
  try {
    const payroll = await fisheryService.finalizePayroll(
      req.params.id,
      req.user,
      req.ip,
      req.get('user-agent')
    );

    res.status(200).json({
      success: true,
      message: 'Payroll statement finalized and locked.',
      data: { payroll }
    });
  } catch (error) {
    next(error);
  }
};

// =========================================================================
// 5. EMPLOYEE SALARY PAYMENTS (ADMIN)
// =========================================================================
const getPayments = async (req, res, next) => {
  try {
    const { employeeId, paymentMode, startDate, endDate } = req.query;
    const query = {};

    if (employeeId) query.employeeId = employeeId;
    if (paymentMode) query.paymentMode = paymentMode;
    if (startDate || endDate) {
      query.paymentDate = {};
      if (startDate) query.paymentDate.$gte = new Date(startDate);
      if (endDate) query.paymentDate.$lte = new Date(endDate);
    }

    const payments = await FisheryPayment.find(query).sort({ paymentDate: -1 });
    const totalDisbursed = payments.reduce((acc, p) => acc + p.amount, 0);

    res.status(200).json({
      success: true,
      data: {
        payments,
        summary: { totalDisbursed, count: payments.length }
      }
    });
  } catch (error) {
    next(error);
  }
};

const recordPayment = async (req, res, next) => {
  try {
    const { employeeId, amount, paymentMode, utrNumber, payrollId, notes, paymentDate } = req.body;

    if (!employeeId || !amount) {
      return res.status(400).json({
        success: false,
        message: 'Employee ID and payment amount are required.',
        error: 'VALIDATION_ERROR'
      });
    }

    const payment = await fisheryService.recordPayment({
      employeeId,
      amount,
      paymentMode,
      utrNumber,
      payrollId,
      notes,
      paymentDate,
      user: req.user,
      ipAddress: req.ip,
      userAgent: req.get('user-agent')
    });

    res.status(201).json({
      success: true,
      message: 'Salary payment recorded successfully.',
      data: { payment }
    });
  } catch (error) {
    next(error);
  }
};

// =========================================================================
// 6. REPORTS (ADMIN)
// =========================================================================
const getAttendanceReport = async (req, res, next) => {
  try {
    const month = Number(req.query.month) || (new Date().getMonth() + 1);
    const year = Number(req.query.year) || new Date().getFullYear();

    const startDate = new Date(Date.UTC(year, month - 1, 1));
    const endDate = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999));

    const report = await FisheryAttendance.aggregate([
      { $match: { attendanceDate: { $gte: startDate, $lte: endDate } } },
      {
        $group: {
          _id: { employeeId: '$employeeId', status: '$status' },
          count: { $sum: 1 },
          totalWage: { $sum: '$wageEarned' }
        }
      }
    ]);

    res.status(200).json({
      success: true,
      data: { month, year, report }
    });
  } catch (error) {
    next(error);
  }
};

const getSalaryReport = async (req, res, next) => {
  try {
    const year = Number(req.query.year) || new Date().getFullYear();

    const report = await FisheryPayroll.aggregate([
      { $match: { year } },
      {
        $group: {
          _id: '$month',
          totalGross: { $sum: '$grossEarned' },
          totalPaid: { $sum: '$amountPaid' },
          totalDue: { $sum: '$dueBalance' }
        }
      },
      { $sort: { _id: 1 } }
    ]);

    res.status(200).json({
      success: true,
      data: { year, report }
    });
  } catch (error) {
    next(error);
  }
};

// =========================================================================
// 7. EMPLOYEE SELF-SERVICE PORTAL (STRICT IDOR PROTECTION)
// =========================================================================
const getMyDashboard = async (req, res, next) => {
  try {
    const employeeId = req.user.fisheryEmployeeId;
    if (!employeeId) {
      return res.status(403).json({
        success: false,
        message: 'No associated fishery employee profile found.',
        error: 'NO_EMPLOYEE_PROFILE'
      });
    }

    const employee = await FisheryEmployee.findById(employeeId);
    if (!employee) {
      return res.status(404).json({
        success: false,
        message: 'Employee profile not found.',
        error: 'EMPLOYEE_NOT_FOUND'
      });
    }

    const now = new Date();
    const startOfMonth = new Date(Date.UTC(now.getFullYear(), now.getMonth(), 1));
    const endOfMonth = new Date(Date.UTC(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999));

    const monthAttendance = await FisheryAttendance.find({
      employeeId: employee._id,
      attendanceDate: { $gte: startOfMonth, $lte: endOfMonth }
    });

    let presentDays = 0;
    let halfDays = 0;
    let absentDays = 0;
    let leaveDays = 0;
    let monthEarned = 0;

    for (const a of monthAttendance) {
      if (a.status === 'PRESENT') presentDays++;
      else if (a.status === 'HALF_DAY') halfDays++;
      else if (a.status === 'ABSENT') absentDays++;
      else if (a.status === 'LEAVE') leaveDays++;
      monthEarned += (a.wageEarned || 0);
    }

    // Recent payments for this employee
    const recentPayments = await FisheryPayment.find({ employeeId: employee._id })
      .sort({ paymentDate: -1 })
      .limit(5);

    res.status(200).json({
      success: true,
      data: {
        profile: {
          employeeCode: employee.employeeCode,
          fullName: employee.fullName,
          mobileNumber: employee.mobileNumber,
          designation: employee.designation,
          salaryType: employee.salaryType,
          baseRate: employee.baseRate,
          joiningDate: employee.joiningDate,
          totalEarnedSalary: employee.totalEarnedSalary,
          totalPaidAmount: employee.totalPaidAmount,
          outstandingBalance: employee.outstandingBalance,
          lastPaymentDate: employee.lastPaymentDate
        },
        currentMonth: {
          presentDays,
          halfDays,
          absentDays,
          leaveDays,
          monthEarned: Number(monthEarned.toFixed(2))
        },
        recentPayments
      }
    });
  } catch (error) {
    next(error);
  }
};

const getMyAttendance = async (req, res, next) => {
  try {
    const employeeId = req.user.fisheryEmployeeId;
    if (!employeeId) {
      return res.status(403).json({
        success: false,
        message: 'No associated fishery employee profile found.',
        error: 'NO_EMPLOYEE_PROFILE'
      });
    }

    const { month, year } = req.query;
    const query = { employeeId };

    if (month && year) {
      const m = Number(month);
      const y = Number(year);
      query.attendanceDate = {
        $gte: new Date(Date.UTC(y, m - 1, 1)),
        $lte: new Date(Date.UTC(y, m, 0, 23, 59, 59, 999))
      };
    }

    const attendanceRecords = await FisheryAttendance.find(query)
      .sort({ attendanceDate: -1 });

    res.status(200).json({
      success: true,
      data: { attendanceRecords }
    });
  } catch (error) {
    next(error);
  }
};

const getMySalary = async (req, res, next) => {
  try {
    const employeeId = req.user.fisheryEmployeeId;
    if (!employeeId) {
      return res.status(403).json({
        success: false,
        message: 'No associated fishery employee profile found.',
        error: 'NO_EMPLOYEE_PROFILE'
      });
    }

    const payrollStatements = await FisheryPayroll.find({ employeeId })
      .sort({ year: -1, month: -1 });

    res.status(200).json({
      success: true,
      data: { payrollStatements }
    });
  } catch (error) {
    next(error);
  }
};

const getMyPayments = async (req, res, next) => {
  try {
    const employeeId = req.user.fisheryEmployeeId;
    if (!employeeId) {
      return res.status(403).json({
        success: false,
        message: 'No associated fishery employee profile found.',
        error: 'NO_EMPLOYEE_PROFILE'
      });
    }

    const payments = await FisheryPayment.find({ employeeId })
      .sort({ paymentDate: -1 });

    res.status(200).json({
      success: true,
      data: { payments }
    });
  } catch (error) {
    next(error);
  }
};

const getMyProfile = async (req, res, next) => {
  try {
    const employeeId = req.user.fisheryEmployeeId;
    if (!employeeId) {
      return res.status(403).json({
        success: false,
        message: 'No associated fishery employee profile found.',
        error: 'NO_EMPLOYEE_PROFILE'
      });
    }

    const employee = await FisheryEmployee.findById(employeeId);
    if (!employee) {
      return res.status(404).json({
        success: false,
        message: 'Employee profile not found.',
        error: 'EMPLOYEE_NOT_FOUND'
      });
    }

    res.status(200).json({
      success: true,
      data: { employee }
    });
  } catch (error) {
    next(error);
  }
};

// =========================================================================
// 8. SEED DEMO / REAL FISHERY DATA ON-DEMAND (ADMIN)
// =========================================================================
const seedRealData = async (req, res, next) => {
  try {
    const seedFisheryData = require('../utils/seedFisheryData');
    await seedFisheryData();

    res.status(200).json({
      success: true,
      message: 'Real fishery attendance, employee roster, and payroll data loaded successfully.'
    });
  } catch (error) {
    next(error);
  }
};

const deleteEmployee = async (req, res, next) => {
  try {
    const force = req.query.force === 'true' || req.body?.force === true;
    const result = await fisheryService.deleteEmployee(
      req.params.id,
      force,
      req.user,
      req.ip,
      req.get('user-agent')
    );

    res.status(200).json({
      success: true,
      message: `Employee '${result.fullName}' deleted successfully.`,
      data: result
    });
  } catch (error) {
    next(error);
  }
};

const deleteAttendance = async (req, res, next) => {
  try {
    const force = req.query.force === 'true' || req.body?.force === true;
    const result = await fisheryService.deleteAttendanceRecord(
      req.params.id,
      force,
      req.user,
      req.ip,
      req.get('user-agent')
    );

    res.status(200).json({
      success: true,
      message: 'Attendance log deleted and employee earnings recalculated.',
      data: result
    });
  } catch (error) {
    next(error);
  }
};

const deletePayroll = async (req, res, next) => {
  try {
    const force = req.query.force === 'true' || req.body?.force === true;
    const result = await fisheryService.deletePayrollStatement(
      req.params.id,
      force,
      req.user,
      req.ip,
      req.get('user-agent')
    );

    res.status(200).json({
      success: true,
      message: 'Payroll statement deleted successfully.',
      data: result
    });
  } catch (error) {
    next(error);
  }
};

const deletePayment = async (req, res, next) => {
  try {
    const result = await fisheryService.deletePaymentRecord(
      req.params.id,
      req.user,
      req.ip,
      req.get('user-agent')
    );

    res.status(200).json({
      success: true,
      message: `Payment receipt '${result.receiptNumber}' deleted and employee balance restored.`,
      data: result
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  // Admin handlers
  getDashboardSummary,
  getEmployees,
  createEmployee,
  getEmployeeById,
  updateEmployee,
  toggleEmployeeStatus,
  resetEmployeePassword,
  deleteEmployee,
  getAttendance,
  getAttendanceMatrix,
  recordAttendance,
  recordBulkAttendance,
  deleteAttendance,
  getPayroll,
  calculatePayroll,
  finalizePayroll,
  deletePayroll,
  getPayments,
  recordPayment,
  deletePayment,
  getAttendanceReport,
  getSalaryReport,
  seedRealData,
  // Employee Self-service handlers
  getMyDashboard,
  getMyAttendance,
  getMySalary,
  getMyPayments,
  getMyProfile
};


const mongoose = require('mongoose');
const User = require('../models/User');
const FisheryEmployee = require('../models/FisheryEmployee');
const FisheryAttendance = require('../models/FisheryAttendance');
const FisheryPayroll = require('../models/FisheryPayroll');
const FisheryPayment = require('../models/FisheryPayment');
const { ROLES } = require('../constants/roles');

const normalizeDate = (d) => {
  const dateObj = new Date(d);
  return new Date(Date.UTC(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate()));
};

const seedFisheryData = async () => {
  try {
    // Find or obtain admin user reference for audit attribution
    const adminUser = await User.findOne({ role: ROLES.ADMIN });
    if (!adminUser) {
      console.warn('[Fishery Seed] Admin user not found. Skipping fishery data seeding.');
      return;
    }

    // 1. Seed Fishery Staff / Employees if not already created
    const employeeDefs = [
      {
        employeeCode: 'FE-001',
        fullName: 'Subham Giri',
        mobileNumber: '9800112233',
        designation: 'Pond Supervisor & Feed In-Charge',
        address: 'Contai, Purba Medinipur, WB',
        joiningDate: new Date('2026-05-01'),
        salaryType: 'MONTHLY_FIXED',
        baseRate: 15000,
        notes: 'Oversees 6 culture ponds, feed inventory, and pump operations'
      },
      {
        employeeCode: 'FE-002',
        fullName: 'Bimal Mondal',
        mobileNumber: '9800112234',
        designation: 'Netting & Aeration Specialist',
        address: 'Ramnagar, Purba Medinipur, WB',
        joiningDate: new Date('2026-06-15'),
        salaryType: 'DAILY_WAGE',
        baseRate: 500,
        notes: 'Responsible for daily aerator maintenance and fish sampling'
      },
      {
        employeeCode: 'FE-003',
        fullName: 'Tapan Barman',
        mobileNumber: '9800112235',
        designation: 'Water Quality & Feeding Master',
        address: 'Egra, Purba Medinipur, WB',
        joiningDate: new Date('2026-07-01'),
        salaryType: 'DAILY_WAGE',
        baseRate: 450,
        notes: 'Morning and evening feed broadcasting and dissolved oxygen monitoring'
      },
      {
        employeeCode: 'FE-004',
        fullName: 'Ratan Das',
        mobileNumber: '9800112236',
        designation: 'Harvesting & Farm Maintenance',
        address: 'Kanthi, Purba Medinipur, WB',
        joiningDate: new Date('2026-08-10'),
        salaryType: 'DAILY_WAGE',
        baseRate: 450,
        notes: 'Pond dike upkeep, drainage netting, and logistics loading'
      }
    ];

    const activeEmployees = [];

    for (const def of employeeDefs) {
      let emp = await FisheryEmployee.findOne({ employeeCode: def.employeeCode });
      if (!emp) {
        // Create user account if mobile doesn't exist
        let user = await User.findOne({ mobileNumber: def.mobileNumber });
        if (!user) {
          const passwordHash = await User.hashPassword('Fishery@123');
          user = await User.create({
            name: def.fullName,
            mobileNumber: def.mobileNumber,
            passwordHash,
            role: ROLES.FISHERY_EMPLOYEE,
            allowedModules: ['FISHERY'],
            status: 'ACTIVE',
            preferredLanguage: 'bn'
          });
        }

        emp = await FisheryEmployee.create({
          employeeCode: def.employeeCode,
          userId: user._id,
          fullName: def.fullName,
          mobileNumber: def.mobileNumber,
          address: def.address,
          designation: def.designation,
          joiningDate: def.joiningDate,
          salaryType: def.salaryType,
          baseRate: def.baseRate,
          status: 'ACTIVE',
          notes: def.notes
        });

        user.fisheryEmployeeId = emp._id;
        await user.save();
      }
      activeEmployees.push(emp);
    }

    // 2. Populate Real Attendance Records for Current Month (Nov 2026, Days 1-8)
    const existingAttendanceCount = await FisheryAttendance.countDocuments();
    if (existingAttendanceCount === 0) {
      console.log('[Fishery Seed] Seeding realistic daily attendance for November 2026...');

      // Daily attendance matrix for days 1 through 8
      // [Day, FE-001 (Subham), FE-002 (Bimal), FE-003 (Tapan), FE-004 (Ratan)]
      const attendanceMatrix = [
        { day: 1, statuses: ['PRESENT', 'PRESENT', 'LEAVE', 'PRESENT'], notes: ['Sunday pond maintenance', 'Sunday shift', 'Weekly rest', 'Pump upkeep'] },
        { day: 2, statuses: ['PRESENT', 'PRESENT', 'PRESENT', 'PRESENT'], notes: ['Morning feed check', 'Aeration check', 'Feed broadcast', 'Dike inspection'] },
        { day: 3, statuses: ['PRESENT', 'PRESENT', 'PRESENT', 'PRESENT'], notes: ['Stock sampling', 'Netting pond 1', 'PH testing', 'Drainage clean'] },
        { day: 4, statuses: ['PRESENT', 'PRESENT', 'PRESENT', 'HALF_DAY'], notes: ['Full shift', 'Aeration repair', 'Feed broadcast', 'Left at 1 PM (personal)'] },
        { day: 5, statuses: ['PRESENT', 'PRESENT', 'LEAVE', 'PRESENT'], notes: ['Full shift', 'Netting', 'Sick leave (informed)', 'Feed broadcast'] },
        { day: 6, statuses: ['PRESENT', 'PRESENT', 'PRESENT', 'PRESENT'], notes: ['Fingerling receipt', 'Acclimatization', 'Feed prep', 'Tank sorting'] },
        { day: 7, statuses: ['PRESENT', 'HALF_DAY', 'PRESENT', 'PRESENT'], notes: ['Full shift', 'Half day netting', 'Feed broadcast', 'Cleaning'] },
        { day: 8, statuses: ['PRESENT', 'PRESENT', 'LEAVE', 'LEAVE'], notes: ['Sunday inspection', 'Sunday feeding', 'Sunday off', 'Sunday off'] }
      ];

      for (const entry of attendanceMatrix) {
        const dateStr = `2026-11-${String(entry.day).padStart(2, '0')}`;
        const attDate = normalizeDate(dateStr);

        for (let i = 0; i < activeEmployees.length; i++) {
          const emp = activeEmployees[i];
          const status = entry.statuses[i];
          const note = entry.notes[i];

          let wageMultiplier = 0;
          if (status === 'PRESENT') wageMultiplier = 1.0;
          else if (status === 'HALF_DAY') wageMultiplier = 0.5;

          const dailyRate = emp.salaryType === 'DAILY_WAGE'
            ? emp.baseRate
            : Number((emp.baseRate / 30).toFixed(2));

          const wageEarned = Number((wageMultiplier * dailyRate).toFixed(2));

          await FisheryAttendance.create({
            employeeId: emp._id,
            employeeCode: emp.employeeCode,
            employeeName: emp.fullName,
            attendanceDate: attDate,
            status,
            wageMultiplier,
            wageEarned,
            notes: note,
            recordedBy: adminUser._id
          });
        }
      }

      // Recalculate total earned for each employee
      for (const emp of activeEmployees) {
        const attAgg = await FisheryAttendance.aggregate([
          { $match: { employeeId: emp._id } },
          { $group: { _id: null, totalEarned: { $sum: '$wageEarned' } } }
        ]);

        const totalEarned = attAgg[0]?.totalEarned ? Number(attAgg[0].totalEarned.toFixed(2)) : 0;
        emp.totalEarnedSalary = totalEarned;
        emp.outstandingBalance = totalEarned;
        await emp.save();
      }

      console.log('[Fishery Seed] Attendance populated successfully for November 2026.');
    }

    // 3. Populate Real Salary Statements & Payroll Vouchers
    const existingPayrollCount = await FisheryPayroll.countDocuments();
    if (existingPayrollCount === 0) {
      console.log('[Fishery Seed] Generating realistic payroll statements and disbursements...');

      // A. October 2026 (Finalized Historical Month)
      const octRecords = [
        { emp: activeEmployees[0], present: 30, half: 0, absent: 0, leave: 1, gross: 15000, paid: 15000, mode: 'ONLINE', utr: 'UTR-SBIN2026103101' },
        { emp: activeEmployees[1], present: 25, half: 2, absent: 1, leave: 3, gross: 13000, paid: 13000, mode: 'CASH', utr: '' },
        { emp: activeEmployees[2], present: 26, half: 0, absent: 2, leave: 3, gross: 11700, paid: 11700, mode: 'CASH', utr: '' },
        { emp: activeEmployees[3], present: 24, half: 2, absent: 2, leave: 3, gross: 11250, paid: 11250, mode: 'CASH', utr: '' }
      ];

      for (let i = 0; i < octRecords.length; i++) {
        const item = octRecords[i];
        const payrollNumber = `FPR-202610-000${i + 1}`;
        const payroll = await FisheryPayroll.create({
          payrollNumber,
          employeeId: item.emp._id,
          employeeCode: item.emp.employeeCode,
          employeeName: item.emp.fullName,
          month: 10,
          year: 2026,
          salaryType: item.emp.salaryType,
          presentDays: item.present,
          halfDays: item.half,
          absentDays: item.absent,
          leaveDays: item.leave,
          baseRate: item.emp.baseRate,
          grossEarned: item.gross,
          additions: 0,
          deductions: 0,
          netPayable: item.gross,
          amountPaid: item.paid,
          dueBalance: 0,
          paymentStatus: 'PAID',
          isFinalized: true,
          finalizedAt: new Date('2026-10-31T18:00:00.000Z'),
          finalizedBy: adminUser._id
        });

        // Record October Payment Receipt
        await FisheryPayment.create({
          receiptNumber: `FPAY-202610-000${i + 1}`,
          paymentDate: new Date('2026-10-31T12:00:00.000Z'),
          employeeId: item.emp._id,
          employeeCode: item.emp.employeeCode,
          employeeName: item.emp.fullName,
          payrollId: payroll._id,
          amount: item.paid,
          paymentMode: item.mode,
          utrNumber: item.utr,
          notes: `Full salary settlement for October 2026`,
          recordedBy: adminUser._id
        });
      }

      // B. November 2026 (Running Current Month Payroll)
      for (let i = 0; i < activeEmployees.length; i++) {
        const emp = activeEmployees[i];
        const payrollNumber = `FPR-202611-000${i + 1}`;

        // Get actual attendance stats for Nov 2026
        const startOfMonth = new Date(Date.UTC(2026, 10, 1));
        const endOfMonth = new Date(Date.UTC(2026, 10, 30, 23, 59, 59, 999));

        const attRecords = await FisheryAttendance.find({
          employeeId: emp._id,
          attendanceDate: { $gte: startOfMonth, $lte: endOfMonth }
        });

        let presentDays = 0;
        let halfDays = 0;
        let absentDays = 0;
        let leaveDays = 0;
        let grossEarned = 0;

        for (const r of attRecords) {
          if (r.status === 'PRESENT') presentDays += 1;
          else if (r.status === 'HALF_DAY') halfDays += 1;
          else if (r.status === 'ABSENT') absentDays += 1;
          else if (r.status === 'LEAVE') leaveDays += 1;
          grossEarned += r.wageEarned;
        }

        grossEarned = Number(grossEarned.toFixed(2));

        // Create partial disbursements for demonstration
        let amountPaid = 0;
        let paymentStatus = 'UNPAID';

        if (emp.employeeCode === 'FE-002') {
          // Bimal Mondal received ₹1,500 advance on 05 Nov 2026
          amountPaid = 1500;
          paymentStatus = 'PARTIALLY_PAID';

          await FisheryPayment.create({
            receiptNumber: `FPAY-202611-0001`,
            paymentDate: new Date('2026-11-05T10:30:00.000Z'),
            employeeId: emp._id,
            employeeCode: emp.employeeCode,
            employeeName: emp.fullName,
            amount: 1500,
            paymentMode: 'CASH',
            notes: 'Advance wage disbursement for November 2026',
            recordedBy: adminUser._id
          });
        } else if (emp.employeeCode === 'FE-003') {
          // Tapan Barman received ₹1,000 partial on 06 Nov 2026
          amountPaid = 1000;
          paymentStatus = 'PARTIALLY_PAID';

          await FisheryPayment.create({
            receiptNumber: `FPAY-202611-0002`,
            paymentDate: new Date('2026-11-06T14:15:00.000Z'),
            employeeId: emp._id,
            employeeCode: emp.employeeCode,
            employeeName: emp.fullName,
            amount: 1000,
            paymentMode: 'CASH',
            notes: 'Mid-week cash payment for expenses',
            recordedBy: adminUser._id
          });
        }

        const dueBalance = Number((grossEarned - amountPaid).toFixed(2));

        await FisheryPayroll.create({
          payrollNumber,
          employeeId: emp._id,
          employeeCode: emp.employeeCode,
          employeeName: emp.fullName,
          month: 11,
          year: 2026,
          salaryType: emp.salaryType,
          presentDays,
          halfDays,
          absentDays,
          leaveDays,
          baseRate: emp.baseRate,
          grossEarned,
          additions: 0,
          deductions: 0,
          netPayable: grossEarned,
          amountPaid,
          dueBalance,
          paymentStatus,
          isFinalized: false
        });

        // Update employee summary
        emp.totalPaidAmount = amountPaid;
        emp.outstandingBalance = dueBalance;
        if (amountPaid > 0) {
          emp.lastPaymentDate = new Date();
        }
        await emp.save();
      }

      console.log('[Fishery Seed] Salary statements & payment disbursements initialized successfully.');
    }
  } catch (err) {
    console.error('[Fishery Seed Error]', err.message);
  }
};

module.exports = seedFisheryData;


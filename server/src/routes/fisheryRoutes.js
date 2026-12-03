const express = require('express');
const router = express.Router();
const fisheryController = require('../controllers/fisheryController');
const {
  authenticateToken,
  requireAdmin,
  requireModule,
  requireFisheryEmployee
} = require('../middleware/auth');

// All fishery routes require authentication
router.use(authenticateToken);

// =========================================================================
// 1. FISHERY EMPLOYEE SELF-SERVICE PORTAL (STRICT IDOR PROTECTION)
// =========================================================================
router.get('/my/dashboard', requireFisheryEmployee, fisheryController.getMyDashboard);
router.get('/my/attendance', requireFisheryEmployee, fisheryController.getMyAttendance);
router.get('/my/salary', requireFisheryEmployee, fisheryController.getMySalary);
router.get('/my/payments', requireFisheryEmployee, fisheryController.getMyPayments);
router.get('/my/profile', requireFisheryEmployee, fisheryController.getMyProfile);

// =========================================================================
// 2. FISHERY ADMIN DASHBOARD & KPI SUMMARY
// =========================================================================
router.get(
  '/dashboard/summary',
  requireAdmin,
  requireModule('FISHERY'),
  fisheryController.getDashboardSummary
);

// =========================================================================
// 3. FISHERY EMPLOYEE MANAGEMENT (ADMIN)
// =========================================================================
router.get(
  '/employees',
  requireAdmin,
  requireModule('FISHERY'),
  fisheryController.getEmployees
);
router.post(
  '/employees',
  requireAdmin,
  requireModule('FISHERY'),
  fisheryController.createEmployee
);
router.get(
  '/employees/:id',
  requireAdmin,
  requireModule('FISHERY'),
  fisheryController.getEmployeeById
);
router.put(
  '/employees/:id',
  requireAdmin,
  requireModule('FISHERY'),
  fisheryController.updateEmployee
);
router.patch(
  '/employees/:id/status',
  requireAdmin,
  requireModule('FISHERY'),
  fisheryController.toggleEmployeeStatus
);
router.post(
  '/employees/:id/reset-password',
  requireAdmin,
  requireModule('FISHERY'),
  fisheryController.resetEmployeePassword
);
router.delete(
  '/employees/:id',
  requireAdmin,
  requireModule('FISHERY'),
  fisheryController.deleteEmployee
);

// =========================================================================
// 4. ATTENDANCE MANAGEMENT (ADMIN)
// =========================================================================
router.get(
  '/attendance',
  requireAdmin,
  requireModule('FISHERY'),
  fisheryController.getAttendance
);
router.get(
  '/attendance/matrix',
  requireAdmin,
  requireModule('FISHERY'),
  fisheryController.getAttendanceMatrix
);
router.post(
  '/attendance',
  requireAdmin,
  requireModule('FISHERY'),
  fisheryController.recordAttendance
);
router.post(
  '/attendance/bulk',
  requireAdmin,
  requireModule('FISHERY'),
  fisheryController.recordBulkAttendance
);
router.delete(
  '/attendance/:id',
  requireAdmin,
  requireModule('FISHERY'),
  fisheryController.deleteAttendance
);

// =========================================================================
// 5. SALARY & PAYROLL (ADMIN)
// =========================================================================
router.get(
  '/payroll',
  requireAdmin,
  requireModule('FISHERY'),
  fisheryController.getPayroll
);
router.post(
  '/payroll/calculate',
  requireAdmin,
  requireModule('FISHERY'),
  fisheryController.calculatePayroll
);
router.post(
  '/payroll/:id/finalize',
  requireAdmin,
  requireModule('FISHERY'),
  fisheryController.finalizePayroll
);
router.delete(
  '/payroll/:id',
  requireAdmin,
  requireModule('FISHERY'),
  fisheryController.deletePayroll
);

// =========================================================================
// 6. EMPLOYEE SALARY PAYMENTS (ADMIN)
// =========================================================================
router.get(
  '/payments',
  requireAdmin,
  requireModule('FISHERY'),
  fisheryController.getPayments
);
router.post(
  '/payments',
  requireAdmin,
  requireModule('FISHERY'),
  fisheryController.recordPayment
);
router.delete(
  '/payments/:id',
  requireAdmin,
  requireModule('FISHERY'),
  fisheryController.deletePayment
);

// =========================================================================
// 7. REPORTS (ADMIN)
// =========================================================================
router.get(
  '/reports/attendance',
  requireAdmin,
  requireModule('FISHERY'),
  fisheryController.getAttendanceReport
);
router.get(
  '/reports/salary',
  requireAdmin,
  requireModule('FISHERY'),
  fisheryController.getSalaryReport
);

// =========================================================================
// 8. ON-DEMAND REAL DATA SEEDING (ADMIN)
// =========================================================================
router.post(
  '/seed-real-data',
  requireAdmin,
  requireModule('FISHERY'),
  fisheryController.seedRealData
);

module.exports = router;


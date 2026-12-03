import api from './api';

export const fisheryService = {
  // Admin Dashboard
  getDashboardSummary: async () => {
    return api.get('/fishery/dashboard/summary');
  },

  // Employees
  getEmployees: async (params = {}) => {
    return api.get('/fishery/employees', { params });
  },

  getEmployeeById: async (id) => {
    return api.get(`/fishery/employees/${id}`);
  },

  createEmployee: async (data) => {
    return api.post('/fishery/employees', data);
  },

  updateEmployee: async (id, data) => {
    return api.put(`/fishery/employees/${id}`, data);
  },

  toggleEmployeeStatus: async (id) => {
    return api.patch(`/fishery/employees/${id}/status`);
  },

  resetEmployeePassword: async (id, newPassword) => {
    return api.post(`/fishery/employees/${id}/reset-password`, { newPassword });
  },

  deleteEmployee: async (id, force = false) => {
    return api.delete(`/fishery/employees/${id}`, { params: { force } });
  },

  // Attendance
  getAttendance: async (params = {}) => {
    return api.get('/fishery/attendance', { params });
  },

  getAttendanceMatrix: async (params = {}) => {
    return api.get('/fishery/attendance/matrix', { params });
  },

  recordAttendance: async (data) => {
    return api.post('/fishery/attendance', data);
  },

  recordBulkAttendance: async (data) => {
    return api.post('/fishery/attendance/bulk', data);
  },

  deleteAttendance: async (id, force = false) => {
    return api.delete(`/fishery/attendance/${id}`, { params: { force } });
  },

  // Payroll & Salary
  getPayroll: async (params = {}) => {
    return api.get('/fishery/payroll', { params });
  },

  calculatePayroll: async (data) => {
    return api.post('/fishery/payroll/calculate', data);
  },

  finalizePayroll: async (id) => {
    return api.post(`/fishery/payroll/${id}/finalize`);
  },

  deletePayroll: async (id, force = false) => {
    return api.delete(`/fishery/payroll/${id}`, { params: { force } });
  },

  // Payments
  getPayments: async (params = {}) => {
    return api.get('/fishery/payments', { params });
  },

  recordPayment: async (data) => {
    return api.post('/fishery/payments', data);
  },

  deletePayment: async (id) => {
    return api.delete(`/fishery/payments/${id}`);
  },

  // Reports
  getAttendanceReport: async (params = {}) => {
    return api.get('/fishery/reports/attendance', { params });
  },

  getSalaryReport: async (params = {}) => {
    return api.get('/fishery/reports/salary', { params });
  },

  // Employee Self-Service Portal
  getMyDashboard: async () => {
    return api.get('/fishery/my/dashboard');
  },

  getMyAttendance: async (params = {}) => {
    return api.get('/fishery/my/attendance', { params });
  },

  getMySalary: async () => {
    return api.get('/fishery/my/salary');
  },

  getMyPayments: async () => {
    return api.get('/fishery/my/payments');
  },

  getMyProfile: async () => {
    return api.get('/fishery/my/profile');
  },

  // Seed real demo data
  seedRealData: async () => {
    return api.post('/fishery/seed-real-data');
  }
};


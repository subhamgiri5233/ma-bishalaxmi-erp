import api from './api';

export const jewelleryService = {
  // Rates
  getDailyRates: async () => {
    return api.get('/jewellery/rates');
  },

  updateDailyRates: async (rateData) => {
    return api.post('/jewellery/rates', rateData);
  },

  // Dashboard
  getDashboardMetrics: async () => {
    return api.get('/jewellery/dashboard');
  },

  // Billing
  getBills: async (params = {}) => {
    return api.get('/jewellery/bills', { params });
  },

  getBillById: async (id) => {
    return api.get(`/jewellery/bills/${id}`);
  },

  createBill: async (billData) => {
    return api.post('/jewellery/bills', billData);
  },

  updateBill: async (id, billData) => {
    return api.put(`/jewellery/bills/${id}`, billData);
  },

  deleteBill: async (id) => {
    return api.delete(`/jewellery/bills/${id}`);
  },

  payBillDue: async (id, paymentData) => {
    return api.post(`/jewellery/bills/${id}/pay-due`, paymentData);
  },

  // Customers & Advance Bookings (strictly Jewellery module)
  getCustomers: async (params = {}) => {
    return api.get('/jewellery/customers', { params });
  },

  createCustomer: async (customerData) => {
    return api.post('/jewellery/customers', customerData);
  },

  getAdvances: async (params = {}) => {
    return api.get('/jewellery/advances', { params });
  },

  recordAdvance: async (advanceData) => {
    return api.post('/jewellery/advances', advanceData);
  },

  updateAdvance: async (id, advanceData) => {
    return api.put(`/jewellery/advances/${id}`, advanceData);
  },

  deleteAdvance: async (id, force = false) => {
    return api.delete(`/jewellery/advances/${id}`, { params: { force } });
  },

  // Showcase Stock
  getInventory: async (params = {}) => {
    return api.get('/jewellery/inventory', { params });
  },

  addInventoryItem: async (itemData) => {
    return api.post('/jewellery/inventory', itemData);
  }
};

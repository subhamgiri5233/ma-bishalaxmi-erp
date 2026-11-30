import api from './api';

export const riceService = {
  // Farmer Management
  getFarmers: async (params = {}) => {
    return api.get('/rice/farmers', { params });
  },

  getFarmerById: async (id) => {
    return api.get(`/rice/farmers/${id}`);
  },

  createFarmer: async (farmerData) => {
    return api.post('/rice/farmers', farmerData);
  },

  updateFarmer: async (id, farmerData) => {
    return api.put(`/rice/farmers/${id}`, farmerData);
  },

  getFarmerProfile360: async (id) => {
    return api.get(`/rice/farmers/${id}/profile`);
  },

  // Farmer Advances
  getAdvances: async (params = {}) => {
    return api.get('/rice/advances', { params });
  },

  disburseAdvance: async (advanceData) => {
    return api.post('/rice/advances', advanceData);
  },

  // Paddy Procurement (Purchase from Farmers)
  getProcurements: async (params = {}) => {
    return api.get('/rice/procurements', { params });
  },

  getProcurementById: async (id) => {
    return api.get(`/rice/procurements/${id}`);
  },

  recordProcurement: async (procurementData) => {
    return api.post('/rice/procurements', procurementData);
  },

  payProcurementDue: async (id, paymentData) => {
    return api.post(`/rice/procurements/${id}/pay-due`, paymentData);
  },

  // Paddy Stock & Inventory
  getPaddyInventory: async () => {
    return api.get('/rice/inventory');
  },

  adjustPaddyStock: async (adjustmentData) => {
    return api.post('/rice/inventory/adjust', adjustmentData);
  },

  // Buyer Management (Section 5.E)
  getBuyers: async (params = {}) => {
    return api.get('/rice/buyers', { params });
  },

  getBuyerById: async (id) => {
    return api.get(`/rice/buyers/${id}`);
  },

  createBuyer: async (buyerData) => {
    return api.post('/rice/buyers', buyerData);
  },

  updateBuyer: async (id, buyerData) => {
    return api.put(`/rice/buyers/${id}`, buyerData);
  },

  getBuyerProfile360: async (id) => {
    return api.get(`/rice/buyers/${id}/profile`);
  },

  // Wholesale Paddy Sales (Section 5.E)
  getPaddySales: async (params = {}) => {
    return api.get('/rice/sales', { params });
  },

  getPaddySaleById: async (id) => {
    return api.get(`/rice/sales/${id}`);
  },

  recordPaddySale: async (saleData) => {
    return api.post('/rice/sales', saleData);
  },

  paySaleDue: async (id, paymentData) => {
    return api.post(`/rice/sales/${id}/pay-due`, paymentData);
  },

  // Long-Haul Logistics & Transport (Section 5.G)
  getTransportDispatches: async (params = {}) => {
    return api.get('/rice/transport', { params });
  }
};

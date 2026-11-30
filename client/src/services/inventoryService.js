import api from './api';

export const inventoryService = {
  getOverview: async (params = {}) => {
    return api.get('/inventory', { params });
  },

  getLedger: async (params = {}) => {
    return api.get('/inventory/ledger', { params });
  },

  getAdjustments: async (params = {}) => {
    return api.get('/inventory/adjustments', { params });
  },

  createAdjustment: async (data) => {
    return api.post('/inventory/adjustments', data);
  }
};


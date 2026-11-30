import api from './api';

export const saleService = {
  getSales: async (params = {}) => {
    return api.get('/sales', { params });
  },

  createSale: async (saleData) => {
    return api.post('/sales', saleData);
  },

  getSaleById: async (id) => {
    return api.get(`/sales/${id}`);
  },

  cancelSale: async (id, reason) => {
    return api.post(`/sales/${id}/cancel`, { reason });
  }
};


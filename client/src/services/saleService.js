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

  updateSale: async (id, saleData) => {
    return api.put(`/sales/${id}`, saleData);
  },

  deleteSale: async (id) => {
    return api.delete(`/sales/${id}`);
  },

  cancelSale: async (id, reason) => {
    return api.post(`/sales/${id}/cancel`, { reason });
  }
};


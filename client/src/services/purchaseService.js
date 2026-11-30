import api from './api';

export const purchaseService = {
  getPurchases: async (params = {}) => {
    return api.get('/purchases', { params });
  },

  createPurchase: async (purchaseData) => {
    return api.post('/purchases', purchaseData);
  },

  getPurchaseById: async (id) => {
    return api.get(`/purchases/${id}`);
  },

  cancelPurchase: async (id, reason) => {
    return api.post(`/purchases/${id}/cancel`, { reason });
  }
};


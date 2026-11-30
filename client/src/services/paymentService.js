import api from './api';

export const paymentService = {
  recordPayment: async (paymentData) => {
    return api.post('/payments', paymentData);
  },

  getPayments: async (params = {}) => {
    return api.get('/payments', { params });
  },

  getPaymentById: async (id) => {
    return api.get(`/payments/${id}`);
  }
};


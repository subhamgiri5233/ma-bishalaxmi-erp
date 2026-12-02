import api from './api';

export const customerService = {
  getCustomers: async (params = {}) => {
    return api.get('/customers', { params });
  },

  getCustomerById: async (id) => {
    return api.get(`/customers/${id}`);
  },

  createCustomer: async (customerData) => {
    return api.post('/customers', customerData);
  },

  updateCustomer: async (id, customerData) => {
    return api.put(`/customers/${id}`, customerData);
  },

  deleteCustomer: async (id, force = false) => {
    return api.delete(`/customers/${id}${force ? '?force=true' : ''}`);
  },

  getCustomerProfile360: async (id) => {
    return api.get(`/customers/${id}/profile-360`);
  }
};


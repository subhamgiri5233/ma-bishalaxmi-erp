import api from './api';

export const userService = {
  getUsers: async (params = {}) => {
    return api.get('/users', { params });
  },

  createUser: async (userData) => {
    return api.post('/users', userData);
  },

  getUserById: async (id) => {
    return api.get(`/users/${id}`);
  },

  updateUser: async (id, userData) => {
    return api.put(`/users/${id}`, userData);
  },

  toggleStatus: async (id) => {
    return api.patch(`/users/${id}/status`);
  }
};


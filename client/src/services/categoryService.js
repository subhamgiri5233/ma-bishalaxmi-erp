import api from './api';

export const categoryService = {
  getCategories: async (params = {}) => {
    return api.get('/categories', { params });
  },

  createCategory: async (categoryData) => {
    return api.post('/categories', categoryData);
  },

  getCategoryById: async (id) => {
    return api.get(`/categories/${id}`);
  },

  updateCategory: async (id, categoryData) => {
    return api.put(`/categories/${id}`, categoryData);
  },

  toggleStatus: async (id) => {
    return api.patch(`/categories/${id}/status`);
  },

  deleteCategory: async (id, force = false) => {
    return api.delete(`/categories/${id}${force ? '?force=true' : ''}`);
  }
};


import api from './api';

export const productService = {
  getProducts: async (params = {}) => {
    return api.get('/products', { params });
  },

  createProduct: async (productData) => {
    return api.post('/products', productData);
  },

  getProductById: async (id) => {
    return api.get(`/products/${id}`);
  },

  updateProduct: async (id, productData) => {
    return api.put(`/products/${id}`, productData);
  },

  toggleStatus: async (id) => {
    return api.patch(`/products/${id}/status`);
  }
};


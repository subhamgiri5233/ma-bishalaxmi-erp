import api from './api';

export const analyticsService = {
  getKPIs: async (params = {}) => {
    return api.get('/analytics/kpis', { params });
  },

  getSalesTrend: async (params = {}) => {
    return api.get('/analytics/sales-trend', { params });
  },

  getPurchaseTrend: async (params = {}) => {
    return api.get('/analytics/purchase-trend', { params });
  },

  getTopProducts: async (params = {}) => {
    return api.get('/analytics/top-products', { params });
  },

  getCategoryDistribution: async (params = {}) => {
    return api.get('/analytics/category-distribution', { params });
  },

  getLowStockAlerts: async () => {
    return api.get('/analytics/low-stock-alerts');
  }
};


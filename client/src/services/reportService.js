import api from './api';

export const reportService = {
  getDailySales: async (params = {}) => {
    return api.get('/reports/daily-sales', { params });
  },

  getMonthlySales: async (params = {}) => {
    return api.get('/reports/monthly-sales', { params });
  },

  getProductSales: async (params = {}) => {
    return api.get('/reports/product-sales', { params });
  },

  getPurchaseSummary: async (params = {}) => {
    return api.get('/reports/purchase-summary', { params });
  },

  getStockValuation: async (params = {}) => {
    return api.get('/reports/stock-valuation', { params });
  },

  getProfitLoss: async (params = {}) => {
    return api.get('/reports/profit-loss', { params });
  },

  downloadCSV: (reportType, params = {}) => {
    const query = new URLSearchParams(params).toString();
    const url = `/api/v1/reports/export/${reportType}${query ? `?${query}` : ''}`;
    window.open(url, '_blank');
  }
};


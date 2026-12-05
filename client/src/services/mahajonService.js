import api from './api';

export const mahajonService = {
  getMahajons: async (params = {}) => {
    return api.get('/mahajons', { params });
  },

  createMahajon: async (data) => {
    return api.post('/mahajons', data);
  },

  updateMahajon: async (id, data) => {
    return api.put(`/mahajons/${id}`, data);
  },

  deleteMahajon: async (id, force = false) => {
    return api.delete(`/mahajons/${id}`, { params: { force } });
  },

  getAdvances: async (params = {}) => {
    return api.get('/mahajons/advances', { params });
  },

  recordAdvance: async (data) => {
    return api.post('/mahajons/advances', data);
  },

  updateAdvance: async (id, data) => {
    return api.put(`/mahajons/advances/${id}`, data);
  },

  deleteAdvance: async (id, force = false) => {
    return api.delete(`/mahajons/advances/${id}`, { params: { force } });
  }
};

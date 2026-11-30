import api from './api';

export const partyService = {
  getParties: async (params = {}) => {
    return api.get('/parties', { params });
  },

  searchParties: async (query) => {
    return api.get('/parties/search', { params: { query } });
  },

  getPartyById: async (id) => {
    return api.get(`/parties/${id}`);
  },

  createParty: async (partyData) => {
    return api.post('/parties', partyData);
  },

  updatePartyLinks: async (id, linkData) => {
    return api.put(`/parties/${id}`, linkData);
  }
};

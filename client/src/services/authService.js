import api from './api';

export const authService = {
  login: async (mobileNumber, password) => {
    return api.post('/auth/login', { mobileNumber, password });
  },

  logout: async () => {
    return api.post('/auth/logout');
  },

  getMe: async () => {
    return api.get('/auth/me');
  },

  changePassword: async (currentPassword, newPassword) => {
    return api.put('/auth/change-password', { currentPassword, newPassword });
  },

  updatePreferences: async (preferredLanguage) => {
    return api.put('/auth/preferences', { preferredLanguage });
  }
};


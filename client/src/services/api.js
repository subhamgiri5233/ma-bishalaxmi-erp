import axios from 'axios';

const api = axios.create({
  baseURL: '/api/v1',
  withCredentials: true, // Send HTTP-only cookies with every request
  headers: {
    'Content-Type': 'application/json'
  }
});

// Response interceptor for consistent error extraction
api.interceptors.response.use(
  (response) => response.data,
  (error) => {
    let errorResponse = {
      success: false,
      message: error.message || 'Network communication error. Please check your connection.',
      error: 'NETWORK_ERROR'
    };

    if (error.response) {
      const { status, data } = error.response;

      if (data && typeof data === 'object') {
        errorResponse = {
          ...errorResponse,
          ...data,
          message: data.message || errorResponse.message
        };
      } else if (typeof data === 'string' && data.trim()) {
        if (status >= 500) {
          errorResponse.message = 'Backend API server is unreachable. Please verify server is running on port 5000.';
          errorResponse.error = 'SERVER_UNAVAILABLE';
        } else {
          errorResponse.message = data;
        }
      }

      // If status >= 500 and no specific custom error message was provided
      if (status >= 500 && (!data || !data.message)) {
        errorResponse.message = 'Backend server error or server is temporarily restarting. Please verify the backend server is running on port 5000.';
        errorResponse.error = 'SERVER_ERROR';
      }
    }

    return Promise.reject(errorResponse);
  }
);

export default api;


import axios from 'axios';
import { TOKEN_STORAGE_KEY, isTokenExpired } from '../utils/jwt';

// During Vite development, use relative paths so the Vite dev proxy forwards
// /users, /vendors, /products, and /orders to http://localhost:8080 without CORS issues.
const baseURL =
  import.meta.env.DEV && import.meta.env.VITE_USE_DIRECT_API !== 'true'
    ? ''
    : import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080';

const axiosInstance = axios.create({
  baseURL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

axiosInstance.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (token) {
      if (isTokenExpired(token)) {
        localStorage.removeItem(TOKEN_STORAGE_KEY);
        window.dispatchEvent(new CustomEvent('marketgrid:auth-expired'));
      } else {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }
    if (config.data instanceof FormData && config.headers) {
      if (typeof config.headers.delete === 'function') {
        config.headers.delete('Content-Type');
      } else {
        delete config.headers['Content-Type'];
      }
    }
    return config;
  },
  (error) => Promise.reject(error)
);

axiosInstance.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const requestUrl = error.config?.url || '';
    const isAuthEndpoint =
      requestUrl.includes('/users/login') || requestUrl.includes('/users/signup');

    if (status === 401 && !isAuthEndpoint) {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      window.dispatchEvent(new CustomEvent('marketgrid:unauthorized'));
    }

    return Promise.reject(error);
  }
);

export default axiosInstance;

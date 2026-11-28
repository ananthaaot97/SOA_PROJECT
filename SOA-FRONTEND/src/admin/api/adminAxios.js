import axios from 'axios';
import { ADMIN_TOKEN_STORAGE_KEY, isAdminTokenValid } from '../utils/adminJwt';

const baseURL =
  import.meta.env.DEV && import.meta.env.VITE_USE_DIRECT_API !== 'true'
    ? ''
    : import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080';

const adminAxios = axios.create({
  baseURL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

adminAxios.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem(ADMIN_TOKEN_STORAGE_KEY);
    if (token) {
      if (!isAdminTokenValid(token)) {
        localStorage.removeItem(ADMIN_TOKEN_STORAGE_KEY);
        window.dispatchEvent(new CustomEvent('marketgrid:admin-expired'));
      } else {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }
    return config;
  },
  (error) => Promise.reject(error)
);

adminAxios.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const url = error.config?.url || '';
    const isPublicAuth =
      url.includes('/admin/auth/login') ||
      url.includes('/admin/auth/signup') ||
      url.includes('/admin/auth/validate-invitation') ||
      url.includes('/admin/auth/bootstrap');

    if (status === 401 && !isPublicAuth) {
      localStorage.removeItem(ADMIN_TOKEN_STORAGE_KEY);
      window.dispatchEvent(new CustomEvent('marketgrid:admin-unauthorized'));
    }
    return Promise.reject(error);
  }
);

export default adminAxios;

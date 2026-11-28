import axiosInstance from './axiosInstance';

const ALLOWED_SIGNUP_ROLES = ['USER', 'VENDOR'];

export const authApi = {
  async signup({ name, email, password, role }) {
    const normalizedRole = (role || 'USER').toUpperCase();
    if (!ALLOWED_SIGNUP_ROLES.includes(normalizedRole)) {
      throw new Error('Only USER and VENDOR roles are permitted during registration.');
    }

    const { data } = await axiosInstance.post('/users/signup', {
      name: name.trim(),
      email: email.trim(),
      password,
      role: normalizedRole,
    });
    return data;
  },

  async login({ email, password }) {
    const { data } = await axiosInstance.post('/users/login', {
      email: email.trim(),
      password,
    });
    return data;
  },
};

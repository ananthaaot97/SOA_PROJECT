import axiosInstance from './axiosInstance';

export const userApi = {
  async getUserByEmail(email) {
    const { data } = await axiosInstance.get('/users/by-email', {
      params: { email },
    });
    return data;
  },
};

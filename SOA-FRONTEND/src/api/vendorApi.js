import axiosInstance from './axiosInstance';

export const vendorApi = {
  async createVendor({ name }) {
    const { data } = await axiosInstance.post('/vendors', {
      name: name.trim(),
    });
    return data;
  },

  async getVendorByEmail(email) {
    const { data } = await axiosInstance.get('/vendors/by-email', {
      params: { email },
    });
    return data;
  },

  async getVendorById(id) {
    const { data } = await axiosInstance.get(`/vendors/${id}`);
    return data;
  },

  async getAllVendors() {
    const { data } = await axiosInstance.get('/vendors');
    return Array.isArray(data) ? data : [];
  },

  async deleteVendor(id) {
    const { data } = await axiosInstance.delete(`/vendors/${id}`);
    return data;
  },
};

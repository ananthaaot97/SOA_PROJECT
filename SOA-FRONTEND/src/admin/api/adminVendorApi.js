import adminAxios from './adminAxios';

export const adminVendorApi = {
  async listVendors() {
    const { data } = await adminAxios.get('/admin/vendors');
    return Array.isArray(data) ? data : [];
  },

  async getVendorDetails(id) {
    const { data } = await adminAxios.get(`/admin/vendors/${id}`);
    return data;
  },

  async approveVendor(id) {
    const { data } = await adminAxios.put(`/admin/vendors/${id}/approve`);
    return data;
  },

  async rejectVendor(id, reason) {
    const { data } = await adminAxios.put(`/admin/vendors/${id}/reject`, {
      reason: reason || '',
    });
    return data;
  },

  async updateVendorStatus(id, status) {
    const { data } = await adminAxios.put(`/admin/vendors/${id}/status`, { status });
    return data;
  },
};

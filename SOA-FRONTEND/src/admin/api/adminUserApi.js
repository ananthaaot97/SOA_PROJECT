import adminAxios from './adminAxios';

export const adminUserApi = {
  async listUsers() {
    const { data } = await adminAxios.get('/admin/users');
    return Array.isArray(data) ? data : [];
  },

  async getUserDetails(id) {
    const { data } = await adminAxios.get(`/admin/users/${id}`);
    return data;
  },

  async updateUserStatus(id, status) {
    const { data } = await adminAxios.put(`/admin/users/${id}/status`, { status });
    return data;
  },
};

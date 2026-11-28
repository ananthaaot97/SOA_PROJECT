import adminAxios from './adminAxios';

export const adminAnalyticsApi = {
  async getOverview() {
    const { data } = await adminAxios.get('/admin/dashboard/overview');
    return data;
  },

  async getAnalytics(range = '30d') {
    const { data } = await adminAxios.get('/admin/dashboard/analytics', {
      params: { range },
    });
    return data;
  },

  async getUsersReport(params) {
    const { data } = await adminAxios.get('/admin/reports/users', { params });
    return data;
  },

  async getVendorsReport(params) {
    const { data } = await adminAxios.get('/admin/reports/vendors', { params });
    return data;
  },

  async getOrdersReport(params) {
    const { data } = await adminAxios.get('/admin/reports/orders', { params });
    return data;
  },
};

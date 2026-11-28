import adminAxios from './adminAxios';

export const adminAuditApi = {
  async listLogs(params = {}) {
    const { data } = await adminAxios.get('/admin/audit-logs', { params });
    return Array.isArray(data) ? data : [];
  },
};

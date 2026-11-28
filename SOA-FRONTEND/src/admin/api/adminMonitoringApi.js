import adminAxios from './adminAxios';

export const adminMonitoringApi = {
  async getServicesHealth() {
    const { data } = await adminAxios.get('/admin/monitoring/services');
    return data;
  },
  async getTopology() {
    const { data } = await adminAxios.get('/admin/monitoring/topology');
    return data;
  },
  async syncDatastores() {
    const { data } = await adminAxios.post('/admin/monitoring/sync-datastores');
    return data;
  },
};

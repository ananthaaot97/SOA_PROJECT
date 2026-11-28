import adminAxios from './adminAxios';

export const chaosApi = {
  async getExperiments() {
    const { data } = await adminAxios.get('/admin/chaos/experiments');
    return data;
  },
  async launchExperiment(payload) {
    const { data } = await adminAxios.post('/admin/chaos/experiments', payload);
    return data;
  },
  async stopExperiment(experimentId) {
    const { data } = await adminAxios.post(`/admin/chaos/experiments/${experimentId}/stop`);
    return data;
  },
};

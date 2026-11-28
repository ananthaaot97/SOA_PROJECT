import adminAxios from './adminAxios';

export const adminSystemApi = {
  async getConfig() {
    const { data } = await adminAxios.get('/admin/system/config');
    return data;
  },

  async updateConfig(payload) {
    const { data } = await adminAxios.put('/admin/system/config', payload);
    return data;
  },
};

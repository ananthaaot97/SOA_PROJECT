import adminAxios from './adminAxios';

export const ledgerApi = {
  async getEvents(params = {}) {
    const { data } = await adminAxios.get('/admin/ledger/events', { params });
    return data;
  },
  async verifyChain() {
    const { data } = await adminAxios.post('/admin/ledger/verify');
    return data;
  },
};

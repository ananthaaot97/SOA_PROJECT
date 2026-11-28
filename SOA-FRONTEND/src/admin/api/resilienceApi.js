import adminAxios from './adminAxios';

export const resilienceApi = {
  async getDashboard() {
    const { data } = await adminAxios.get('/admin/resilience/autopilot');
    return data;
  },
  async updateMode(operatingMode) {
    const { data } = await adminAxios.put('/admin/resilience/mode', { operatingMode });
    return data;
  },
  async toggleFallbackCache(engaged, targetService = 'marketgrid-product') {
    const { data } = await adminAxios.post('/admin/resilience/actions/fallback-cache', {
      engaged,
      targetService,
    });
    return data;
  },
  async resetCircuitBreaker(breakerName = 'productService') {
    const { data } = await adminAxios.post('/admin/resilience/actions/reset-circuit-breaker', {
      breakerName,
    });
    return data;
  },
  async toggleTrafficShedding(enabled) {
    const { data } = await adminAxios.post('/admin/resilience/actions/traffic-shedding', {
      enabled,
    });
    return data;
  },
  async mitigateIncident(incidentId) {
    const { data } = await adminAxios.post(`/admin/resilience/incidents/${incidentId}/mitigate`);
    return data;
  },
};

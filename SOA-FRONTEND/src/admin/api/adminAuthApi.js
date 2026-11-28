import adminAxios from './adminAxios';

export const adminAuthApi = {
  async getBootstrapStatus() {
    const { data } = await adminAxios.get('/admin/auth/bootstrap-status');
    return data;
  },

  async bootstrapInitialAdmin({ bootstrapSecret, name, email, password }) {
    const { data } = await adminAxios.post(
      '/admin/auth/bootstrap',
      { name, email, password },
      { headers: { 'X-Bootstrap-Secret': bootstrapSecret } }
    );
    return data;
  },

  async login({ email, password }) {
    const { data } = await adminAxios.post('/admin/auth/login', {
      email: email.trim(),
      password,
    });
    return data;
  },

  async validateInvitation({ invitationToken, email }) {
    const { data } = await adminAxios.post('/admin/auth/validate-invitation', {
      invitationToken: invitationToken.trim(),
      email: email?.trim() || '',
    });
    return data;
  },

  async signupWithInvitation({ invitationToken, name, email, password }) {
    const { data } = await adminAxios.post('/admin/auth/signup', {
      invitationToken: invitationToken.trim(),
      name: name.trim(),
      email: email.trim(),
      password,
    });
    return data;
  },

  async getMe() {
    const { data } = await adminAxios.get('/admin/auth/me');
    return data;
  },

  async logout() {
    const { data } = await adminAxios.post('/admin/auth/logout');
    return data;
  },

  async createInvitation({ email, expiresInHours }) {
    const { data } = await adminAxios.post('/admin/auth/invitations', {
      email: email?.trim() || null,
      expiresInHours: Number(expiresInHours || 24),
    });
    return data;
  },

  async listInvitations() {
    const { data } = await adminAxios.get('/admin/auth/invitations');
    return Array.isArray(data) ? data : [];
  },

  async revokeInvitation(id) {
    const { data } = await adminAxios.put(`/admin/auth/invitations/${id}/revoke`);
    return data;
  },

  async listAccounts() {
    const { data } = await adminAxios.get('/admin/auth/accounts');
    return Array.isArray(data) ? data : [];
  },

  async updateAccountStatus(id, status) {
    const { data } = await adminAxios.put(`/admin/auth/accounts/${id}/status`, { status });
    return data;
  },
};

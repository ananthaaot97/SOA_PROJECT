export const ADMIN_TOKEN_STORAGE_KEY = 'marketgrid_admin_token';

export function decodeAdminJwt(token) {
  if (!token || typeof token !== 'string') return null;

  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;

    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const jsonPayload = decodeURIComponent(
      atob(padded)
        .split('')
        .map((c) => `%${(`00${c.charCodeAt(0).toString(16)}`).slice(-2)}`)
        .join('')
    );

    const payload = JSON.parse(jsonPayload);
    return {
      email: payload.sub || '',
      role: (payload.role || '').toUpperCase(),
      adminId: payload.adminId || null,
      scope: payload.scope || '',
      exp: payload.exp || null,
    };
  } catch {
    return null;
  }
}

export function isAdminTokenValid(token) {
  const decoded = decodeAdminJwt(token);
  if (!decoded) return false;
  if (decoded.role !== 'ADMIN' || decoded.scope !== 'PLATFORM_ADMIN') return false;
  if (decoded.exp && decoded.exp * 1000 <= Date.now() + 5000) return false;
  return true;
}

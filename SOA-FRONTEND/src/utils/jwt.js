export const TOKEN_STORAGE_KEY = 'marketgrid_token';

/**
 * Safely decodes a JWT payload without verifying signature.
 * Backend authorization remains the authoritative source of truth.
 */
export function decodeJwt(token) {
  if (!token || typeof token !== 'string') return null;

  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;

    const base64Url = parts[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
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
      exp: payload.exp || null,
      iat: payload.iat || null,
    };
  } catch {
    return null;
  }
}

export function isTokenExpired(token) {
  const decoded = decodeJwt(token);
  if (!decoded) return true;
  if (!decoded.exp) return false;
  // 5-second safety buffer before exact expiry
  return decoded.exp * 1000 <= Date.now() + 5000;
}

export function getRoleDashboardPath(role) {
  switch ((role || '').toUpperCase()) {
    case 'ADMIN':
      return '/admin/dashboard';
    case 'VENDOR':
      return '/vendor/dashboard';
    case 'USER':
      return '/user/dashboard';
    default:
      return '/';
  }
}

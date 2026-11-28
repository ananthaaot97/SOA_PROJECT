import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { adminAuthApi } from '../api/adminAuthApi';
import { ADMIN_TOKEN_STORAGE_KEY, decodeAdminJwt, isAdminTokenValid } from '../utils/adminJwt';

const AdminAuthContext = createContext(null);

export function AdminAuthProvider({ children }) {
  const [token, setToken] = useState(() => {
    const stored = localStorage.getItem(ADMIN_TOKEN_STORAGE_KEY);
    if (!stored || !isAdminTokenValid(stored)) {
      localStorage.removeItem(ADMIN_TOKEN_STORAGE_KEY);
      return null;
    }
    return stored;
  });

  const [admin, setAdmin] = useState(() => {
    const stored = localStorage.getItem(ADMIN_TOKEN_STORAGE_KEY);
    if (!stored || !isAdminTokenValid(stored)) return null;
    const decoded = decodeAdminJwt(stored);
    return decoded ? { id: decoded.adminId, email: decoded.email, role: 'ADMIN', name: '' } : null;
  });

  const [initializing, setInitializing] = useState(true);

  const clearSession = useCallback((notice) => {
    localStorage.removeItem(ADMIN_TOKEN_STORAGE_KEY);
    setToken(null);
    setAdmin(null);
    if (notice) {
      toast.error(notice, { id: 'admin-session-notice' });
    }
  }, []);

  const hydrateSession = useCallback(
    async (activeToken) => {
      if (!activeToken || !isAdminTokenValid(activeToken)) {
        clearSession();
        setInitializing(false);
        return null;
      }

      try {
        const profile = await adminAuthApi.getMe();
        setAdmin(profile);
        setInitializing(false);
        return profile;
      } catch (err) {
        if (err.response?.status === 401 || err.response?.status === 403) {
          clearSession();
          setInitializing(false);
          return null;
        }
        setInitializing(false);
        return null;
      }
    },
    [clearSession]
  );

  useEffect(() => {
    if (token) {
      hydrateSession(token);
    } else {
      setInitializing(false);
    }
  }, [token, hydrateSession]);

  useEffect(() => {
    const onExpired = () => clearSession('Admin session expired. Please sign in again.');
    const onUnauthorized = () => clearSession('Admin authentication required.');

    window.addEventListener('marketgrid:admin-expired', onExpired);
    window.addEventListener('marketgrid:admin-unauthorized', onUnauthorized);
    return () => {
      window.removeEventListener('marketgrid:admin-expired', onExpired);
      window.removeEventListener('marketgrid:admin-unauthorized', onUnauthorized);
    };
  }, [clearSession]);

  const login = useCallback(async ({ email, password }) => {
    const res = await adminAuthApi.login({ email, password });
    const jwt = res?.token;
    if (!jwt || !isAdminTokenValid(jwt)) {
      throw new Error('Invalid administrator token returned from server.');
    }
    localStorage.setItem(ADMIN_TOKEN_STORAGE_KEY, jwt);
    setToken(jwt);
    setAdmin(res.admin);
    return res;
  }, []);

  const signupWithInvitation = useCallback(async (payload) => {
    const res = await adminAuthApi.signupWithInvitation(payload);
    const jwt = res?.token;
    if (jwt && isAdminTokenValid(jwt)) {
      localStorage.setItem(ADMIN_TOKEN_STORAGE_KEY, jwt);
      setToken(jwt);
      setAdmin(res.admin);
    }
    return res;
  }, []);

  const bootstrapOwner = useCallback(async (payload) => {
    const res = await adminAuthApi.bootstrapInitialAdmin(payload);
    const jwt = res?.token;
    if (jwt && isAdminTokenValid(jwt)) {
      localStorage.setItem(ADMIN_TOKEN_STORAGE_KEY, jwt);
      setToken(jwt);
      setAdmin(res.admin);
    }
    return res;
  }, []);

  const logout = useCallback(
    async ({ onBeforeClear } = {}) => {
      try {
        if (token) {
          await adminAuthApi.logout();
        }
      } catch {
        // Ignore network errors on logout; clear client session regardless
      } finally {
        onBeforeClear?.();
        clearSession();
        toast.success('Signed out of Admin Portal');
      }
    },
    [token, clearSession]
  );

  const value = useMemo(
    () => ({
      token,
      admin,
      isAuthenticated: Boolean(token && admin && isAdminTokenValid(token)),
      initializing,
      login,
      signupWithInvitation,
      bootstrapOwner,
      logout,
      refreshAdmin: () => hydrateSession(token),
    }),
    [token, admin, initializing, login, signupWithInvitation, bootstrapOwner, logout, hydrateSession]
  );

  return <AdminAuthContext.Provider value={value}>{children}</AdminAuthContext.Provider>;
}

export function useAdminAuth() {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) {
    throw new Error('useAdminAuth must be used inside AdminAuthProvider');
  }
  return ctx;
}

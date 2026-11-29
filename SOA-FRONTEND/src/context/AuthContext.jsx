import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { authApi } from '../api/authApi';
import { userApi } from '../api/userApi';
import { vendorApi } from '../api/vendorApi';
import { decodeJwt, isTokenExpired, TOKEN_STORAGE_KEY } from '../utils/jwt';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => {
    const stored = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!stored || isTokenExpired(stored)) {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      return null;
    }
    return stored;
  });

  const [user, setUser] = useState(() => {
    const stored = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!stored || isTokenExpired(stored)) return null;
    const decoded = decodeJwt(stored);
    return decoded ? { email: decoded.email, role: decoded.role, name: '', id: null } : null;
  });

  const [vendorProfile, setVendorProfile] = useState(null);
  const [vendorLoading, setVendorLoading] = useState(false);
  const [initializing, setInitializing] = useState(true);

  const clearAuth = useCallback((notice) => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setToken(null);
    setUser(null);
    setVendorProfile(null);
    if (notice) {
      toast.error(notice, { id: 'auth-session-notice' });
    }
  }, []);

  const refreshVendorProfile = useCallback(async (emailToFetch) => {
    if (!emailToFetch) {
      setVendorProfile(null);
      return null;
    }
    setVendorLoading(true);
    try {
      const profile = await vendorApi.getVendorByEmail(emailToFetch);
      setVendorProfile(profile);
      return profile;
    } catch (err) {
      if (err.response?.status === 404) {
        setVendorProfile(null);
        return null;
      }
      throw err;
    } finally {
      setVendorLoading(false);
    }
  }, []);

  const hydrateUserSession = useCallback(
    async (activeToken) => {
      const decoded = decodeJwt(activeToken);
      if (!decoded || isTokenExpired(activeToken)) {
        clearAuth();
        setInitializing(false);
        return null;
      }

      let hydratedUser = {
        id: null,
        name: '',
        email: decoded.email,
        role: decoded.role,
      };

      try {
        const profile = await userApi.getUserByEmail(decoded.email);
        hydratedUser = {
          id: profile.id ?? null,
          name: profile.name || '',
          email: profile.email || decoded.email,
          role: (profile.role || decoded.role).toUpperCase(),
          status: profile.status || 'ACTIVE',
          createdAt: profile.createdAt || null,
          profileImageUrl: profile.profileImageUrl || null,
        };
      } catch (err) {
        const status = err.response?.status;
        if (status === 401 || status === 403 || status === 404) {
          clearAuth();
          setInitializing(false);
          return null;
        }
      }

      setUser(hydratedUser);

      if (hydratedUser.role === 'VENDOR') {
        try {
          await refreshVendorProfile(hydratedUser.email);
        } catch {
          // Leave vendorProfile as null if backend is unreachable; vendor pages handle retry
        }
      } else {
        setVendorProfile(null);
      }

      setInitializing(false);
      return hydratedUser;
    },
    [clearAuth, refreshVendorProfile]
  );

  useEffect(() => {
    if (token) {
      hydrateUserSession(token);
    } else {
      setInitializing(false);
    }
  }, [token, hydrateUserSession]);

  useEffect(() => {
    const handleExpired = () => clearAuth('Your session has expired. Please sign in again.');
    const handleUnauthorized = () => clearAuth('Session unauthorized. Please sign in again.');

    window.addEventListener('marketgrid:auth-expired', handleExpired);
    window.addEventListener('marketgrid:unauthorized', handleUnauthorized);

    return () => {
      window.removeEventListener('marketgrid:auth-expired', handleExpired);
      window.removeEventListener('marketgrid:unauthorized', handleUnauthorized);
    };
  }, [clearAuth]);

  useEffect(() => {
    if (!token) return undefined;
    const decoded = decodeJwt(token);
    if (!decoded?.exp) return undefined;

    const msRemaining = decoded.exp * 1000 - Date.now();
    if (msRemaining <= 0) {
      clearAuth('Your session has expired. Please sign in again.');
      return undefined;
    }

    const timer = setTimeout(() => {
      clearAuth('Your 10-hour session has expired. Please sign in again.');
    }, Math.min(msRemaining, 2147483647));

    return () => clearTimeout(timer);
  }, [token, clearAuth]);

  const login = useCallback(
    async ({ email, password }) => {
      const response = await authApi.login({ email, password });
      const jwtToken = response?.token;
      if (!jwtToken) {
        throw new Error('Authentication token missing from server response.');
      }

      localStorage.setItem(TOKEN_STORAGE_KEY, jwtToken);
      setToken(jwtToken);

      const hydratedUser = await hydrateUserSession(jwtToken);
      return { token: jwtToken, user: hydratedUser };
    },
    [hydrateUserSession]
  );

  const signup = useCallback(async ({ name, email, password, role }) => {
    return authApi.signup({ name, email, password, role });
  }, []);

  const logout = useCallback(() => {
    clearAuth();
    toast.success('Signed out successfully');
  }, [clearAuth]);

  const updateUserProfileState = useCallback((updatedProfile) => {
    if (!updatedProfile) return;
    setUser((prev) => ({
      ...(prev || {}),
      id: updatedProfile.id ?? prev?.id ?? null,
      name: updatedProfile.name ?? prev?.name ?? '',
      email: updatedProfile.email ?? prev?.email ?? '',
      role: (updatedProfile.role || prev?.role || '').toUpperCase(),
      status: updatedProfile.status ?? prev?.status ?? 'ACTIVE',
      createdAt: updatedProfile.createdAt ?? prev?.createdAt ?? null,
      profileImageUrl:
        updatedProfile.profileImageUrl !== undefined
          ? updatedProfile.profileImageUrl
          : prev?.profileImageUrl ?? null,
    }));
  }, []);

  const value = useMemo(
    () => ({
      token,
      user,
      role: user?.role || null,
      isAuthenticated: Boolean(token && user && !isTokenExpired(token)),
      initializing,
      vendorProfile,
      vendorLoading,
      setVendorProfile,
      refreshVendorProfile,
      updateUserProfileState,
      login,
      signup,
      logout,
    }),
    [
      token,
      user,
      initializing,
      vendorProfile,
      vendorLoading,
      refreshVendorProfile,
      updateUserProfileState,
      login,
      signup,
      logout,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}

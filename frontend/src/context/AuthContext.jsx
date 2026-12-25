import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import * as authService from '../services/authService';

const AuthContext = createContext(null);

/**
 * Holds the logged-in user. The session itself lives in an httpOnly cookie that
 * JavaScript can't read, so on load we ask the API who we are (/auth/me).
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState('loading'); // loading | ready | error

  const refresh = useCallback(async () => {
    try {
      setUser(await authService.fetchCurrentUser());
      setStatus('ready');
    } catch {
      // Server unreachable: treat as logged out but remember it for messaging.
      setUser(null);
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const login = useCallback(async (credentials) => {
    const u = await authService.login(credentials);
    setUser(u);
    setStatus('ready');
    return u;
  }, []);

  const register = useCallback(async (details) => {
    const u = await authService.register(details);
    setUser(u);
    setStatus('ready');
    return u;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } finally {
      setUser(null);
    }
  }, []);

  const value = useMemo(
    () => ({ user, status, isLoading: status === 'loading', login, register, logout, setUser, refresh }),
    [user, status, login, register, logout, refresh],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}

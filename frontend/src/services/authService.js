import { api } from './api';

export const register = (payload) => api('/auth/register', { method: 'POST', body: payload }).then((d) => d.user);
export const login = (payload) => api('/auth/login', { method: 'POST', body: payload }).then((d) => d.user);
export const logout = () => api('/auth/logout', { method: 'POST', body: {} });

/** Returns the logged-in user, or null when there is no valid session. */
export async function fetchCurrentUser() {
  try {
    return (await api('/auth/me')).user;
  } catch (err) {
    if (err.status === 401) return null;
    throw err;
  }
}

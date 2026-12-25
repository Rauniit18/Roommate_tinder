import { api } from './api';

export const updateMyProfile = (profile) => api('/users/me', { method: 'PUT', body: profile }).then((d) => d.user);
export const getPublicProfile = (id) => api(`/users/${id}`).then((d) => d.user);

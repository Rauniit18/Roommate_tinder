import { api } from './api';

// ── Likes ──
export const getLikeState = () => api('/likes/state');
export const likeUser = (userId) => api('/likes', { method: 'POST', body: { userId } });
export const unlikeUser = (userId) => api(`/likes/${userId}`, { method: 'DELETE' });
export const passUser = (userId) => api('/likes/pass', { method: 'POST', body: { userId } });
export const getReceivedLikes = () => api('/likes/received').then((d) => d.items);

// ── Matches & chat ──
export const getMatches = () => api('/matches').then((d) => d.items);
export const unmatch = (matchId) => api(`/matches/${matchId}`, { method: 'DELETE' });
export const getConversation = (id) => api(`/conversations/${id}`);
export const getMessages = (id, before) =>
  api(`/conversations/${id}/messages${before ? `?before=${encodeURIComponent(before)}` : ''}`);
export const sendMessage = (id, text) =>
  api(`/conversations/${id}/messages`, { method: 'POST', body: { text } }).then((d) => d.message);
export const markRead = (id) => api(`/conversations/${id}/read`, { method: 'POST', body: {} });

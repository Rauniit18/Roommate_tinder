import { api } from './api';

/**
 * Listing data access (Express API).
 * getListings returns `{ items, total, page, pages }`. Pass `exclude: 'answered'` (swipe deck)
 * to also leave out people the logged-in user already liked or matched with.
 */

const FILTER_KEYS = ['type', 'city', 'locality', 'minBudget', 'maxBudget', 'occupation', 'moveInBy', 'sort', 'page', 'limit', 'exclude'];

const toQuery = (filters) => {
  const params = new URLSearchParams();
  for (const key of FILTER_KEYS) {
    const value = filters[key];
    if (value !== undefined && value !== null && String(value).trim() !== '') params.set(key, String(value).trim());
  }
  if (filters.preferences?.length) params.set('prefs', filters.preferences.join(','));
  const qs = params.toString();
  return qs ? `?${qs}` : '';
};

export async function getListings(filters = {}) {
  const { items, total, page, pages } = await api(`/listings${toQuery(filters)}`);
  return { items, total, page, pages };
}

/** Returns `{ listing, isOwner }`. */
export async function getListingById(id) {
  const { listing, isOwner } = await api(`/listings/${encodeURIComponent(id)}`);
  return { listing, isOwner };
}

export async function getFeaturedListings(type, count = 3) {
  const { items } = await getListings({ type, limit: count, sort: 'newest' });
  return items;
}

/** Returns `{ items, max }` — the logged-in user's listings, including paused ones. */
export const getMyListings = () => api('/listings/mine').then(({ items, max }) => ({ items, max }));

export const createListing = (data) => api('/listings', { method: 'POST', body: data }).then((d) => d.listing);
export const updateListing = (id, data) => api(`/listings/${id}`, { method: 'PUT', body: data }).then((d) => d.listing);
export const setListingActive = (id, isActive) =>
  api(`/listings/${id}/status`, { method: 'PATCH', body: { isActive } }).then((d) => d.listing);
export const deleteListing = (id) => api(`/listings/${id}`, { method: 'DELETE' });

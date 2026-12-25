/**
 * Thin fetch wrapper for the RoomMatch API.
 *  - Sends the httpOnly auth cookie (credentials: 'include').
 *  - Adds the X-Requested-With header the backend requires for CSRF protection.
 *  - Throws ApiError with the server's message and per-field errors.
 */
const BASE_URL = import.meta.env.VITE_API_URL ?? '/api';

export class ApiError extends Error {
  constructor(message, status, fieldErrors = {}) {
    super(message);
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

export async function api(path, { method = 'GET', body, signal } = {}) {
  let res;
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      method,
      signal,
      credentials: 'include',
      headers: {
        'X-Requested-With': 'RoomMatch',
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new ApiError('Can’t reach the server. Check your connection and try again.', 0);
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const fallback = res.status >= 500 ? 'Something went wrong on our side. Please try again.' : 'Request failed.';
    throw new ApiError(data.message || fallback, res.status, data.errors ?? {});
  }
  return data;
}

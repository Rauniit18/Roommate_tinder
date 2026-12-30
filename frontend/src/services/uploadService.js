import { api } from './api';

/**
 * Uploads one photo (a File from <input type="file">) and returns its Cloudinary URL.
 * The file goes to our API, which uploads it to Cloudinary; the API secret never reaches the browser.
 */
export function uploadPhoto(file) {
  const form = new FormData();
  form.append('photo', file);
  return api('/uploads/photo', { method: 'POST', body: form }).then((d) => d.url);
}

import { useRef, useState } from 'react';
import { uploadPhoto } from '../services/uploadService';
import { PHOTO_TYPES, photoFileError } from '../services/validation';

/**
 * Picking and uploading photos. Render `<input {...inputProps} />` (it's hidden) and call
 * `pick()` from a button. Each picked file is checked, uploaded, and the new URLs are passed
 * to `onUploaded` in the order they were picked. `onError` gets a message, or '' to clear it.
 *  - `limit`: how many more photos fit, not counting uploads in progress (the hook subtracts those).
 *  - `uploading`: how many uploads are in progress (show placeholders, block saving).
 */
export default function usePhotoUpload({ multiple = false, limit = 1, onUploaded, onError }) {
  const inputRef = useRef(null);
  const [uploading, setUploading] = useState(0);

  const upload = async (files) => {
    if (!files.length) return;
    const problems = [];
    let accepted = files.filter((file) => {
      const problem = photoFileError(file);
      if (problem) problems.push(problem);
      return !problem;
    });
    const room = Math.max(0, limit - uploading);
    if (accepted.length > room) {
      problems.push(room ? `Only ${room} more ${room === 1 ? 'photo fits' : 'photos fit'}, so the rest were skipped.` : 'You’ve reached the photo limit.');
      accepted = accepted.slice(0, room);
    }
    onError(problems.join(' '));
    if (!accepted.length) return;

    setUploading((n) => n + accepted.length);
    const results = await Promise.allSettled(accepted.map(uploadPhoto));
    setUploading((n) => n - accepted.length);

    const urls = results.filter((r) => r.status === 'fulfilled').map((r) => r.value);
    if (urls.length) onUploaded(urls);
    const failed = results.find((r) => r.status === 'rejected');
    if (failed) onError([...problems, failed.reason.message].join(' '));
  };

  return {
    uploading,
    pick: () => inputRef.current?.click(),
    inputProps: {
      ref: inputRef,
      type: 'file',
      accept: PHOTO_TYPES.join(','),
      multiple,
      hidden: true,
      onChange: (e) => {
        const files = [...e.target.files];
        e.target.value = ''; // so picking the same file again still triggers onChange
        upload(files);
      },
    },
  };
}

import { useEffect } from 'react';

export default function useDocumentTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} · RoomMatch` : 'RoomMatch — Find your perfect roommate';
  }, [title]);
}

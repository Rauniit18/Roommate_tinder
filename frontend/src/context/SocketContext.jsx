import { createContext, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';

const SocketContext = createContext(null);

/**
 * One Socket.IO connection per logged-in tab. It authenticates with the same
 * httpOnly session cookie as the API, so there is no token to manage here.
 * The socket only receives events (new messages, matches, read receipts);
 * sending goes through the REST API.
 */
export function SocketProvider({ children }) {
  const { user } = useAuth();
  const userId = user?.id;
  const [socket, setSocket] = useState(null);

  useEffect(() => {
    if (!userId) return undefined;
    const s = io(import.meta.env.VITE_API_URL ? new URL(import.meta.env.VITE_API_URL).origin : undefined, {
      withCredentials: true,
    });
    setSocket(s);
    return () => {
      s.disconnect();
      setSocket(null);
    };
  }, [userId]);

  return <SocketContext.Provider value={socket}>{children}</SocketContext.Provider>;
}

/** The live socket, or null when logged out / not yet connected. */
export const useSocket = () => useContext(SocketContext);

/** Subscribe to a socket event for the lifetime of the component. */
export function useSocketEvent(event, handler) {
  const socket = useSocket();
  useEffect(() => {
    if (!socket) return undefined;
    socket.on(event, handler);
    return () => socket.off(event, handler);
  }, [socket, event, handler]);
}

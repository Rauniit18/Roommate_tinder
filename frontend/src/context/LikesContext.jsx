import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';
import { useSocketEvent } from './SocketContext';
import MatchModal from '../components/MatchModal';
import { getLikeState, likeUser, unlikeUser } from '../services/socialService';
import { firstName } from '../utils/format';

/**
 * Likes, matches and unread counts for the logged-in user.
 *
 * Likes are between people: liking any of someone's listings likes that person.
 * A like in both directions is a match, which opens a chat. Server state is the
 * source of truth; socket events trigger a refresh so badges stay current.
 */
const LikesContext = createContext(null);
const EMPTY_STATE = { liked: new Set(), matches: new Map(), receivedCount: 0, unreadCount: 0 };

export function LikesProvider({ children }) {
  const { user } = useAuth();
  const userId = user?.id;
  const { notify } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [state, setState] = useState(EMPTY_STATE);
  const [celebration, setCelebration] = useState(null);
  const pending = useRef(new Set());
  const activeConversation = useRef(null);
  const refreshTimer = useRef(null);

  // Phase 1 kept likes in localStorage; they are server-side now.
  useEffect(() => {
    try {
      localStorage.removeItem('roommatch:likes');
    } catch {
      /* storage unavailable */
    }
  }, []);

  const refresh = useCallback(async () => {
    if (!userId) return;
    try {
      const s = await getLikeState();
      setState({
        liked: new Set(s.likedUserIds),
        matches: new Map(s.matches.map((m) => [m.userId, m])),
        receivedCount: s.receivedCount,
        unreadCount: s.unreadCount,
      });
    } catch {
      /* keep the last known state; the next event or page load retries */
    }
  }, [userId]);

  const refreshSoon = useCallback(() => {
    clearTimeout(refreshTimer.current);
    refreshTimer.current = setTimeout(refresh, 250);
  }, [refresh]);

  useEffect(() => {
    if (userId) refresh();
    else {
      setState(EMPTY_STATE);
      setCelebration(null);
    }
    return () => clearTimeout(refreshTimer.current);
  }, [userId, refresh]);

  // ── Live updates ──
  useSocketEvent('like:received', refreshSoon);
  useSocketEvent('match:removed', refreshSoon);
  useSocketEvent('conversation:read', refreshSoon);
  useSocketEvent(
    'match:new',
    useCallback(
      ({ match }) => {
        notify(`It’s a match! You and ${firstName(match.user.name)} like each other.`);
        refreshSoon();
      },
      [notify, refreshSoon],
    ),
  );
  useSocketEvent(
    'message:new',
    useCallback(
      ({ message }) => {
        // The open chat marks itself read, which triggers its own refresh.
        if (message.senderId !== userId && message.conversationId !== activeConversation.current) refreshSoon();
      },
      [userId, refreshSoon],
    ),
  );

  const isLiked = useCallback((personId) => state.liked.has(personId), [state.liked]);
  const matchFor = useCallback((personId) => state.matches.get(personId) ?? null, [state.matches]);

  /** Returns false (and sends the user somewhere useful) when they can't like yet. */
  const canLike = useCallback(() => {
    if (!user) {
      notify('Log in to like people and get matches.', { tone: 'info' });
      navigate('/login', { state: { from: location } });
      return false;
    }
    if (!user.profileCompleted) {
      notify('Finish your profile first. It’s what people see when you like them.', { tone: 'info' });
      navigate('/profile/setup');
      return false;
    }
    return true;
  }, [user, notify, navigate, location]);

  const setLiked = (personId, on) =>
    setState((s) => {
      const liked = new Set(s.liked);
      if (on) liked.add(personId);
      else liked.delete(personId);
      return { ...s, liked };
    });

  const like = useCallback(
    async (listing) => {
      const personId = listing.user.id;
      if (!canLike() || pending.current.has(personId)) return false;
      pending.current.add(personId);
      setLiked(personId, true);
      try {
        const { match } = await likeUser(personId);
        if (match) {
          setState((s) => ({
            ...s,
            matches: new Map(s.matches).set(personId, { matchId: match.id, userId: personId, conversationId: match.conversationId }),
          }));
          setCelebration(match);
        } else {
          notify(`You liked ${firstName(listing.user.name)}. If they like you back, it’s a match!`);
        }
        return true;
      } catch (err) {
        setLiked(personId, false);
        notify(err.message, { tone: 'info' });
        return false;
      } finally {
        pending.current.delete(personId);
      }
    },
    [canLike, notify],
  );

  const unlike = useCallback(
    async (listing) => {
      const personId = listing.user.id;
      if (pending.current.has(personId)) return;
      pending.current.add(personId);
      setLiked(personId, false);
      try {
        await unlikeUser(personId);
        notify(`Removed ${firstName(listing.user.name)} from your likes.`, { tone: 'info' });
      } catch (err) {
        setLiked(personId, true);
        notify(err.message, { tone: 'info' });
      } finally {
        pending.current.delete(personId);
      }
    },
    [notify],
  );

  const toggleLike = useCallback(
    (listing) => (state.liked.has(listing.user.id) ? unlike(listing) : like(listing)),
    [state.liked, like, unlike],
  );

  const setActiveConversation = useCallback((id) => {
    activeConversation.current = id;
  }, []);

  const value = useMemo(
    () => ({
      isLiked,
      matchFor,
      like,
      toggleLike,
      refresh,
      setActiveConversation,
      receivedCount: state.receivedCount,
      unreadCount: state.unreadCount,
      matchCount: state.matches.size,
    }),
    [isLiked, matchFor, like, toggleLike, refresh, setActiveConversation, state.receivedCount, state.unreadCount, state.matches.size],
  );

  return (
    <LikesContext.Provider value={value}>
      {children}
      {celebration && <MatchModal match={celebration} me={user} onClose={() => setCelebration(null)} />}
    </LikesContext.Provider>
  );
}

export function useLikes() {
  const ctx = useContext(LikesContext);
  if (!ctx) throw new Error('useLikes must be used inside <LikesProvider>');
  return ctx;
}

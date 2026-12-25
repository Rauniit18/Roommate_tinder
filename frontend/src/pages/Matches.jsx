import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertCircle, Heart, MessageCircle, Search, X } from 'lucide-react';
import ChatPanel from '../components/ChatPanel';
import SafeImage from '../components/SafeImage';
import Button from '../components/Button';
import Spinner from '../components/Spinner';
import useDocumentTitle from '../hooks/useDocumentTitle';
import { useLikes } from '../context/LikesContext';
import { useSocketEvent } from '../context/SocketContext';
import { useToast } from '../context/ToastContext';
import { getMatches, getReceivedLikes, passUser } from '../services/socialService';
import { cn, firstName, formatInboxTime } from '../utils/format';

/**
 * Inbox. /matches shows the list; /matches/:conversationId opens a chat.
 * Desktop: list and chat side by side. Mobile: one at a time.
 */
export default function Matches() {
  const { conversationId } = useParams();
  const { unreadCount, receivedCount, refresh } = useLikes();
  const [tab, setTab] = useState('messages'); // messages | liked
  const [matches, setMatches] = useState(null);
  const [error, setError] = useState('');
  const reloadTimer = useRef(null);

  useDocumentTitle(unreadCount ? `(${unreadCount}) Matches` : 'Matches');

  // Opening a chat (e.g. right after liking someone back) shows it in the Messages list.
  useEffect(() => {
    if (conversationId) setTab('messages');
  }, [conversationId]);

  const loadMatches = useCallback(async () => {
    try {
      setMatches(await getMatches());
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }, []);

  const reloadSoon = useCallback(() => {
    clearTimeout(reloadTimer.current);
    reloadTimer.current = setTimeout(loadMatches, 300);
  }, [loadMatches]);

  useEffect(() => {
    loadMatches();
    return () => clearTimeout(reloadTimer.current);
  }, [loadMatches]);

  // Keep previews, order and unread badges current.
  useSocketEvent('message:new', reloadSoon);
  useSocketEvent('match:new', reloadSoon);
  useSocketEvent('match:removed', reloadSoon);
  useSocketEvent('conversation:read', reloadSoon);

  return (
    <div className="container-page h-[calc(100dvh-4.5rem)] py-0 lg:py-6">
      <div className="grid h-full grid-cols-[minmax(0,1fr)] overflow-hidden bg-white lg:grid-cols-[360px_minmax(0,1fr)] lg:rounded-3xl lg:border lg:border-navy-100 lg:shadow-card">
        {/* ── Sidebar ── */}
        <aside className={cn('flex min-h-0 flex-col border-navy-100 lg:border-r', conversationId && 'hidden lg:flex')} aria-label="Matches">
          <div className="px-4 pt-5 pb-3 sm:px-5">
            <h1 className="text-2xl font-bold">Matches</h1>
            <div className="mt-4 grid grid-cols-2 rounded-full bg-navy-50 p-1" role="tablist" aria-label="Inbox sections">
              {[
                { key: 'messages', label: 'Messages', count: unreadCount },
                { key: 'liked', label: 'Liked you', count: receivedCount },
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  role="tab"
                  aria-selected={tab === t.key}
                  onClick={() => setTab(t.key)}
                  className={cn(
                    'flex h-10 cursor-pointer items-center justify-center gap-2 rounded-full text-sm font-semibold transition-[background-color,color,box-shadow]',
                    tab === t.key ? 'bg-white text-navy-900 shadow-card' : 'text-navy-500 hover:text-navy-900',
                  )}
                >
                  {t.label}
                  {t.count > 0 && <span className="min-w-5 rounded-full bg-coral-600 px-1.5 text-xs leading-5 text-white">{t.count}</span>}
                </button>
              ))}
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-4 sm:px-3" role="tabpanel">
            {tab === 'messages' ? (
              <MatchList matches={matches} error={error} onRetry={loadMatches} activeId={conversationId} />
            ) : (
              <LikedYou
                onChanged={() => {
                  refresh();
                  loadMatches();
                }}
              />
            )}
          </div>
        </aside>

        {/* ── Chat ── */}
        <section className={cn('min-h-0', !conversationId && 'hidden lg:block')} aria-label="Conversation">
          {conversationId ? (
            <ChatPanel key={conversationId} conversationId={conversationId} />
          ) : (
            <div className="flex h-full flex-col items-center justify-center px-6 text-center">
              <span className="grid size-16 place-items-center rounded-3xl bg-coral-50 text-coral-600">
                <MessageCircle className="size-8" aria-hidden />
              </span>
              <h2 className="mt-5 text-xl font-semibold">Your conversations</h2>
              <p className="mt-2 max-w-sm text-navy-500">
                {matches?.length ? 'Pick a match on the left to start chatting.' : 'When you and someone like each other, you can chat here.'}
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function MatchList({ matches, error, onRetry, activeId }) {
  if (error && !matches) {
    return (
      <div className="flex flex-col items-center px-4 py-10 text-center">
        <AlertCircle className="size-7 text-coral-600" aria-hidden />
        <p className="mt-3 text-navy-600">{error}</p>
        <Button size="sm" className="mt-4" onClick={onRetry}>
          Try again
        </Button>
      </div>
    );
  }
  if (!matches) {
    return (
      <div className="grid place-items-center py-12" role="status" aria-label="Loading matches">
        <Spinner className="size-7 text-coral-600" />
      </div>
    );
  }
  if (!matches.length) {
    return (
      <div className="flex flex-col items-center px-4 py-10 text-center">
        <span className="grid size-14 place-items-center rounded-2xl bg-coral-50 text-coral-600">
          <Heart className="size-7" aria-hidden />
        </span>
        <p className="mt-4 font-semibold">No matches yet</p>
        <p className="mt-1 text-sm text-navy-500">Like people you’d live with. When they like you back, they’ll show up here.</p>
        <Button to="/discover" size="sm" className="mt-5">
          <Search className="size-4" aria-hidden /> Find roommates
        </Button>
      </div>
    );
  }

  return (
    <ul className="space-y-1">
      {matches.map((m) => {
        const active = m.conversationId === activeId;
        const unread = m.unreadCount > 0;
        return (
          <li key={m.id}>
            <Link
              to={`/matches/${m.conversationId}`}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex items-center gap-3 rounded-2xl p-3 transition-colors',
                active ? 'bg-coral-50' : 'hover:bg-navy-50',
              )}
            >
              <SafeImage src={m.user.profilePhoto} alt="" name={m.user.name} className="size-13 shrink-0 rounded-full" />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <p className={cn('truncate', unread ? 'font-bold text-navy-900' : 'font-semibold text-navy-800')}>{m.user.name}</p>
                  <span className={cn('shrink-0 text-xs', unread ? 'font-semibold text-coral-700' : 'text-navy-400')}>
                    {formatInboxTime(m.lastMessage?.createdAt ?? m.createdAt)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <p className={cn('truncate text-sm', unread ? 'font-medium text-navy-800' : 'text-navy-500')}>
                    {m.lastMessage ? (
                      <>
                        {m.lastMessage.mine && 'You: '}
                        {m.lastMessage.text}
                      </>
                    ) : (
                      <span className="text-coral-700">New match. Say hi!</span>
                    )}
                  </p>
                  {unread && (
                    <span className="min-w-5 shrink-0 rounded-full bg-coral-600 px-1.5 text-center text-xs leading-5 font-semibold text-white">
                      <span className="sr-only">Unread messages: </span>
                      {m.unreadCount}
                    </span>
                  )}
                </div>
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** People who liked you that you haven't answered. Like back = instant match. */
function LikedYou({ onChanged }) {
  const { like } = useLikes();
  const { notify } = useToast();
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(null);

  const load = useCallback(() => {
    setError('');
    getReceivedLikes()
      .then(setItems)
      .catch((err) => setError(err.message));
  }, []);

  useEffect(load, [load]);
  useSocketEvent('like:received', load);

  const answer = async (item, yes) => {
    setBusy(item.user.id);
    try {
      if (yes) {
        if (!(await like({ user: item.user }))) return;
      } else {
        await passUser(item.user.id);
        notify(`Okay, ${firstName(item.user.name)} won’t be shown here again.`, { tone: 'info' });
      }
      setItems((list) => list.filter((i) => i.user.id !== item.user.id));
      onChanged();
    } catch (err) {
      notify(err.message, { tone: 'info' });
    } finally {
      setBusy(null);
    }
  };

  if (error) {
    return (
      <div className="flex flex-col items-center px-4 py-10 text-center">
        <p className="text-navy-600">{error}</p>
        <Button size="sm" className="mt-4" onClick={load}>
          Try again
        </Button>
      </div>
    );
  }
  if (!items) {
    return (
      <div className="grid place-items-center py-12" role="status" aria-label="Loading likes">
        <Spinner className="size-7 text-coral-600" />
      </div>
    );
  }
  if (!items.length) {
    return (
      <div className="px-4 py-10 text-center">
        <p className="font-semibold">No new likes</p>
        <p className="mt-1 text-sm text-navy-500">When someone likes you, they’ll appear here so you can like them back.</p>
      </div>
    );
  }

  return (
    <ul className="space-y-2 pt-1">
      {items.map((item) => {
        const u = item.user;
        const details = [u.age, u.occupation, u.city].filter(Boolean).join(' · ');
        return (
          <li key={u.id} className="rounded-2xl border border-navy-100 p-3">
            <div className="flex items-center gap-3">
              <SafeImage src={u.profilePhoto} alt="" name={u.name} className="size-13 shrink-0 rounded-full" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{u.name}</p>
                <p className="truncate text-sm text-navy-500">{details}</p>
              </div>
            </div>
            {u.bio && <p className="mt-2 line-clamp-2 text-sm text-navy-500">{u.bio}</p>}
            <div className="mt-3 flex gap-2">
              <Button size="sm" className="flex-1" onClick={() => answer(item, true)} disabled={busy === u.id}>
                {busy === u.id ? <Spinner /> : <Heart className="size-4" aria-hidden />} Like back
              </Button>
              {item.listingId && (
                <Button to={`/profile/${item.listingId}`} variant="outline" size="sm">
                  View
                </Button>
              )}
              <Button variant="outline" size="sm" onClick={() => answer(item, false)} disabled={busy === u.id} aria-label={`Not interested in ${u.name}`}>
                <X className="size-4" aria-hidden />
              </Button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

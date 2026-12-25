import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, ExternalLink, MoreVertical, RotateCw, SendHorizontal, ShieldCheck, UserX } from 'lucide-react';
import SafeImage from './SafeImage';
import Button from './Button';
import Spinner from './Spinner';
import { useAuth } from '../context/AuthContext';
import { useLikes } from '../context/LikesContext';
import { useSocket, useSocketEvent } from '../context/SocketContext';
import { useToast } from '../context/ToastContext';
import { getConversation, getMessages, markRead, sendMessage, unmatch } from '../services/socialService';
import { cn, firstName, formatClock, formatDate, formatDayLabel } from '../utils/format';

const MAX_LENGTH = 2000;
const NEAR_BOTTOM_PX = 120;
const TYPING_SHOW_MS = 3500;
const TYPING_SEND_EVERY_MS = 1500;

const QUICK_STARTS = ['Hi! Is the room still available?', 'Hi! When are you planning to move in?', 'Would you like to meet for a visit this week?'];

/** One conversation: header, scrollable messages, composer. Real-time via Socket.IO. */
export default function ChatPanel({ conversationId }) {
  const { user } = useAuth();
  const { refresh, setActiveConversation } = useLikes();
  const { notify } = useToast();
  const socket = useSocket();
  const navigate = useNavigate();

  const [header, setHeader] = useState(null);
  const [status, setStatus] = useState('loading'); // loading | ready | missing | error
  const [messages, setMessages] = useState([]);
  const [hasMore, setHasMore] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [otherReadAt, setOtherReadAt] = useState(null);
  const [typing, setTyping] = useState(false);
  const [draft, setDraft] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmUnmatch, setConfirmUnmatch] = useState(false);

  const scroller = useRef(null);
  const composer = useRef(null);
  const stickToBottom = useRef(true);
  const preserveFrom = useRef(null); // scrollHeight before prepending older messages
  const typingTimer = useRef(null);
  const lastTypingSent = useRef(0);
  const tempId = useRef(0);

  const otherId = header?.user.id;
  const name = header ? firstName(header.user.name) : '';

  // ── Load ──
  const load = useCallback(async () => {
    setStatus('loading');
    try {
      const [{ conversation, otherReadAt: readAt }, page] = await Promise.all([getConversation(conversationId), getMessages(conversationId)]);
      setHeader(conversation);
      setOtherReadAt(readAt);
      setMessages(page.items);
      setHasMore(page.hasMore);
      stickToBottom.current = true;
      setStatus('ready');
    } catch (err) {
      setStatus(err.status === 404 ? 'missing' : 'error');
    }
  }, [conversationId]);

  useEffect(() => {
    setHeader(null);
    setMessages([]);
    setDraft('');
    setTyping(false);
    setConfirmUnmatch(false);
    setMenuOpen(false);
    load();
  }, [load]);

  // ── Read receipts: while this chat is open and visible, everything is read ──
  const markAsRead = useCallback(() => {
    if (document.visibilityState !== 'visible') return;
    markRead(conversationId).catch(() => {});
  }, [conversationId]);

  useEffect(() => {
    setActiveConversation(conversationId);
    return () => setActiveConversation(null);
  }, [conversationId, setActiveConversation]);

  useEffect(() => {
    if (status !== 'ready') return undefined;
    markAsRead();
    document.addEventListener('visibilitychange', markAsRead);
    return () => document.removeEventListener('visibilitychange', markAsRead);
  }, [status, markAsRead]);

  // ── Live events ──
  useSocketEvent(
    'message:new',
    useCallback(
      ({ message }) => {
        if (message.conversationId !== conversationId) return;
        setMessages((list) => (list.some((m) => m.id === message.id) ? list : [...list, message]));
        if (message.senderId !== user.id) {
          setTyping(false);
          markAsRead();
        }
      },
      [conversationId, user.id, markAsRead],
    ),
  );
  useSocketEvent(
    'conversation:read',
    useCallback(
      ({ conversationId: id, userId, readAt }) => {
        if (id === conversationId && userId !== user.id) setOtherReadAt(readAt);
      },
      [conversationId, user.id],
    ),
  );
  useSocketEvent(
    'typing',
    useCallback(
      ({ conversationId: id }) => {
        if (id !== conversationId) return;
        setTyping(true);
        clearTimeout(typingTimer.current);
        typingTimer.current = setTimeout(() => setTyping(false), TYPING_SHOW_MS);
      },
      [conversationId],
    ),
  );
  useSocketEvent(
    'match:removed',
    useCallback(
      ({ conversationId: id }) => {
        if (id === conversationId) setStatus('missing');
      },
      [conversationId],
    ),
  );
  useEffect(() => () => clearTimeout(typingTimer.current), []);

  // ── Scrolling ──
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    if (preserveFrom.current !== null) {
      el.scrollTop = el.scrollHeight - preserveFrom.current;
      preserveFrom.current = null;
    } else if (stickToBottom.current) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages, typing]);

  const onScroll = () => {
    const el = scroller.current;
    stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_BOTTOM_PX;
  };

  const loadOlder = async () => {
    if (loadingOlder || !messages.length) return;
    setLoadingOlder(true);
    try {
      const page = await getMessages(conversationId, messages.find((m) => !m.id.startsWith('temp-'))?.id);
      preserveFrom.current = scroller.current.scrollHeight;
      setMessages((list) => [...page.items, ...list]);
      setHasMore(page.hasMore);
    } catch (err) {
      notify(err.message, { tone: 'info' });
    } finally {
      setLoadingOlder(false);
    }
  };

  // ── Sending ──
  const deliver = async (text, id) => {
    try {
      const saved = await sendMessage(conversationId, text);
      setMessages((list) => {
        const withoutTemp = list.filter((m) => m.id !== id);
        return withoutTemp.some((m) => m.id === saved.id) ? withoutTemp : [...withoutTemp, saved];
      });
    } catch (err) {
      setMessages((list) => list.map((m) => (m.id === id ? { ...m, pending: false, failed: true } : m)));
      if (err.status === 404) setStatus('missing');
      else notify(err.message, { tone: 'info' });
    }
  };

  const send = (textArg) => {
    const text = (textArg ?? draft).trim();
    if (!text || text.length > MAX_LENGTH) return;
    const id = `temp-${++tempId.current}`;
    stickToBottom.current = true;
    setMessages((list) => [...list, { id, conversationId, senderId: user.id, text, createdAt: new Date().toISOString(), pending: true }]);
    if (textArg === undefined) setDraft('');
    composer.current?.focus();
    deliver(text, id);
  };

  const retry = (m) => {
    setMessages((list) => list.map((x) => (x.id === m.id ? { ...x, pending: true, failed: false } : x)));
    deliver(m.text, m.id);
  };

  const onDraftChange = (e) => {
    setDraft(e.target.value);
    const now = Date.now();
    if (socket && e.target.value && now - lastTypingSent.current > TYPING_SEND_EVERY_MS) {
      lastTypingSent.current = now;
      socket.emit('typing', { conversationId });
    }
  };

  const onKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      send();
    }
  };

  // Grow the composer with its content (up to ~6 lines).
  useLayoutEffect(() => {
    const el = composer.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [draft]);

  const doUnmatch = async () => {
    try {
      await unmatch(header.id);
      notify(`You unmatched ${name}. The chat was deleted for both of you.`, { tone: 'info' });
      refresh();
      navigate('/matches', { replace: true });
    } catch (err) {
      notify(err.message, { tone: 'info' });
      setConfirmUnmatch(false);
    }
  };

  // ── Render ──
  if (status === 'missing') {
    return (
      <PanelMessage
        icon={UserX}
        title="This chat is no longer available"
        text="The match was removed, so the conversation was deleted."
        action={<Button to="/matches">Back to matches</Button>}
      />
    );
  }
  if (status === 'error') {
    return <PanelMessage icon={AlertCircle} title="We couldn’t load this chat" text="Check your connection and try again." action={<Button onClick={load}>Try again</Button>} />;
  }
  if (status === 'loading' || !header) {
    return (
      <div className="grid h-full place-items-center" role="status" aria-label="Loading chat">
        <Spinner className="size-7 text-coral-600" />
      </div>
    );
  }

  const lastMineSeen = [...messages].reverse().find((m) => m.senderId === user.id && !m.pending && !m.failed);
  const seen = lastMineSeen && otherReadAt && new Date(otherReadAt) >= new Date(lastMineSeen.createdAt);

  return (
    <div className="flex h-full min-h-0 min-w-0 flex-col">
      {/* ── Header ── */}
      <header className="flex items-center gap-3 border-b border-navy-100 bg-white px-3 py-2.5 sm:px-5">
        <Link to="/matches" className="grid size-10 shrink-0 place-items-center rounded-full text-navy-600 hover:bg-navy-50 lg:hidden" aria-label="Back to matches">
          <ArrowLeft className="size-5" aria-hidden />
        </Link>
        <SafeImage src={header.user.profilePhoto} alt="" name={header.user.name} className="size-11 shrink-0 rounded-full" />
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-base font-semibold">
            {header.user.name}
            {header.user.age ? <span className="font-medium text-navy-400">, {header.user.age}</span> : null}
          </h2>
          <p className="truncate text-sm text-navy-400" aria-live="polite">
            {typing ? <span className="text-coral-600">typing…</span> : [header.user.occupation, header.user.city].filter(Boolean).join(' · ')}
          </p>
        </div>
        {header.listingId && (
          <div className="hidden sm:block">
            <Button to={`/profile/${header.listingId}`} variant="outline" size="sm">
              <ExternalLink className="size-4" aria-hidden /> View listing
            </Button>
          </div>
        )}
        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            aria-label="Chat options"
            className="grid size-10 cursor-pointer place-items-center rounded-full text-navy-500 transition-colors hover:bg-navy-50 hover:text-navy-900"
          >
            <MoreVertical className="size-5" aria-hidden />
          </button>
          {menuOpen && (
            <div role="menu" className="absolute right-0 z-20 mt-1 w-52 rounded-2xl border border-navy-100 bg-white p-1.5 shadow-card-hover">
              {header.listingId && (
                <Link role="menuitem" to={`/profile/${header.listingId}`} className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm text-navy-700 hover:bg-navy-50 sm:hidden">
                  <ExternalLink className="size-4 text-navy-400" aria-hidden /> View listing
                </Link>
              )}
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  setConfirmUnmatch(true);
                }}
                className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-xl px-3 text-left text-sm text-coral-700 hover:bg-coral-50"
              >
                <UserX className="size-4" aria-hidden /> Unmatch
              </button>
            </div>
          )}
        </div>
      </header>

      {confirmUnmatch && (
        <div role="alertdialog" aria-label="Confirm unmatch" className="flex flex-wrap items-center gap-3 border-b border-coral-200 bg-coral-50 px-4 py-3 sm:px-5">
          <p className="flex-1 text-sm text-coral-700">
            Unmatch {name}? The chat is deleted for both of you and can’t be recovered.
          </p>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => setConfirmUnmatch(false)}>
              Cancel
            </Button>
            <Button size="sm" onClick={doUnmatch}>
              Unmatch
            </Button>
          </div>
        </div>
      )}

      {/* ── Messages ── */}
      <div ref={scroller} onScroll={onScroll} className="min-h-0 flex-1 overflow-y-auto bg-navy-50/40 px-3 py-4 sm:px-6" aria-label={`Messages with ${name}`}>
        {hasMore && (
          <div className="mb-4 flex justify-center">
            <Button variant="outline" size="sm" onClick={loadOlder} disabled={loadingOlder}>
              {loadingOlder ? <Spinner /> : 'Load earlier messages'}
            </Button>
          </div>
        )}

        {messages.length === 0 ? (
          <div className="mx-auto flex max-w-sm flex-col items-center py-10 text-center">
            <SafeImage src={header.user.profilePhoto} alt="" name={header.user.name} className="size-20 rounded-3xl shadow-card" />
            <p className="mt-4 font-heading text-lg font-semibold">You matched with {name} on {formatDate(header.createdAt, { day: 'numeric', month: 'short' })}</p>
            <p className="mt-1 text-sm text-navy-500">Break the ice. Here are a few ways to start:</p>
            <div className="mt-4 flex flex-col items-stretch gap-2 self-stretch">
              {QUICK_STARTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => send(q)}
                  className="min-h-11 cursor-pointer rounded-2xl border border-navy-100 bg-white px-4 py-2.5 text-sm text-navy-700 transition-colors hover:border-coral-200 hover:bg-coral-50 hover:text-coral-700"
                >
                  {q}
                </button>
              ))}
            </div>
            <p className="mt-6 flex items-start gap-2 text-left text-xs text-navy-400">
              <ShieldCheck className="size-4 shrink-0 text-navy-300" aria-hidden />
              Stay safe: visit the place in person and never pay a deposit before you’ve seen it.
            </p>
          </div>
        ) : (
          <ol className="space-y-1.5">
            {messages.map((m, i) => {
              const mine = m.senderId === user.id;
              const prev = messages[i - 1];
              const newDay = !prev || new Date(prev.createdAt).toDateString() !== new Date(m.createdAt).toDateString();
              const grouped = prev && !newDay && prev.senderId === m.senderId;
              return (
                <Fragment key={m.id}>
                  {newDay && (
                    <li className="py-3 text-center text-xs font-medium text-navy-400" aria-hidden>
                      {formatDayLabel(m.createdAt)}
                    </li>
                  )}
                  <li className={cn('flex', mine ? 'justify-end' : 'justify-start', !grouped && 'pt-2')}>
                    <div className={cn('flex max-w-[80%] flex-col sm:max-w-[65%]', mine ? 'items-end' : 'items-start')}>
                      <p
                        className={cn(
                          'rounded-3xl px-4 py-2.5 text-[15px] leading-relaxed break-words whitespace-pre-wrap',
                          mine ? 'rounded-br-lg bg-coral-600 text-white' : 'rounded-bl-lg bg-white text-navy-900 shadow-card',
                          m.pending && 'opacity-60',
                          m.failed && 'bg-coral-100 text-coral-700',
                        )}
                      >
                        <span className="sr-only">{mine ? 'You: ' : `${name}: `}</span>
                        {m.text}
                      </p>
                      <span className="mt-1 px-1 text-[11px] text-navy-400">
                        {m.failed ? (
                          <button type="button" onClick={() => retry(m)} className="inline-flex cursor-pointer items-center gap-1 font-medium text-coral-700 hover:underline">
                            <RotateCw className="size-3" aria-hidden /> Not sent. Tap to retry
                          </button>
                        ) : m.pending ? (
                          'Sending…'
                        ) : (
                          <>
                            {formatClock(m.createdAt)}
                            {seen && m.id === lastMineSeen.id && ' · Seen'}
                          </>
                        )}
                      </span>
                    </div>
                  </li>
                </Fragment>
              );
            })}
          </ol>
        )}

        {typing && (
          <div className="mt-2 flex" aria-hidden>
            <span className="inline-flex gap-1 rounded-3xl rounded-bl-lg bg-white px-4 py-3.5 shadow-card">
              {[0, 1, 2].map((d) => (
                <span key={d} className="size-1.5 rounded-full bg-navy-300 motion-safe:animate-bounce" style={{ animationDelay: `${d * 150}ms` }} />
              ))}
            </span>
          </div>
        )}
      </div>

      {/* ── Composer ── */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
        className="flex items-end gap-2 border-t border-navy-100 bg-white px-3 py-3 sm:px-5"
      >
        <label htmlFor="chat-composer" className="sr-only">
          Message {name}
        </label>
        <textarea
          id="chat-composer"
          ref={composer}
          rows={1}
          value={draft}
          onChange={onDraftChange}
          onKeyDown={onKeyDown}
          maxLength={MAX_LENGTH}
          placeholder={`Message ${name}…`}
          className="input-base max-h-40 min-h-12 flex-1 resize-none rounded-3xl py-3 leading-snug"
        />
        <button
          type="submit"
          disabled={!draft.trim()}
          aria-label="Send message"
          className="grid size-12 shrink-0 cursor-pointer place-items-center rounded-full bg-coral-600 text-white shadow-glow transition-[background-color,transform,opacity] hover:bg-coral-700 active:scale-90 disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none"
        >
          <SendHorizontal className="size-5" aria-hidden />
        </button>
      </form>
    </div>
  );
}

function PanelMessage({ icon: Icon, title, text, action }) {
  return (
    <div className="flex h-full flex-col items-center justify-center px-6 text-center">
      <span className="grid size-14 place-items-center rounded-2xl bg-coral-50 text-coral-600">
        <Icon className="size-7" aria-hidden />
      </span>
      <h2 className="mt-4 text-xl font-semibold">{title}</h2>
      <p className="mt-2 max-w-sm text-navy-500">{text}</p>
      <div className="mt-6">{action}</div>
    </div>
  );
}

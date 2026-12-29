import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Briefcase, Heart, MapPin, X } from 'lucide-react';
import SafeImage from './SafeImage';
import PreferenceChip from './PreferenceChip';
import Button from './Button';
import CompatibilityBadge from './CompatibilityBadge';
import { useLikes } from '../context/LikesContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { passUser } from '../services/socialService';
import { preferenceLabel } from '../constants/preferences';
import { cn, firstName, formatCurrencyShort, placeLabel } from '../utils/format';

const SWIPE_THRESHOLD = 110;
const EXIT_MS = 320;

/** One card per person, leaving out the people already answered during this visit. */
const unanswered = (listings, answered) => {
  const seen = new Set(answered);
  return listings.filter((l) => {
    if (seen.has(l.user.id)) return false;
    seen.add(l.user.id);
    return true;
  });
};

/**
 * Tinder-style card stack. Drag the top card (mouse or touch) or use the
 * Pass / Like buttons. Likes go through LikesContext like everywhere else.
 * Guests can play with the deck (it loops); a right swipe only nudges them to sign up.
 * Logged-in users see each person once: likes and passes are saved, and an empty
 * state shows when the cards run out.
 */
export default function SwipeDeck({ listings }) {
  const { isLiked, matchFor, like, refresh } = useLikes();
  const { user } = useAuth();
  const { notify } = useToast();
  const nudged = useRef(false);
  const [index, setIndex] = useState(0); // guests only
  const [answered, setAnswered] = useState(() => new Set()); // logged in: people swiped this visit
  const [dragX, setDragX] = useState(0);
  const [exiting, setExiting] = useState(null); // 'left' | 'right' | null
  const start = useRef(null);

  const cards = user ? unanswered(listings, answered) : listings;
  if (!cards.length) return user ? <DeckFinished /> : null;

  const at = (offset) => (user ? cards[offset] : cards[(index + offset) % cards.length]);
  const top = at(0);

  const decide = (direction) => {
    if (exiting) return;
    const personId = top.user.id;
    const alreadyDecided = isLiked(personId) || Boolean(matchFor(personId));
    if (direction === 'right') {
      if (!user) {
        if (!nudged.current) notify('Sign up to like people for real and get matches.', { tone: 'info' });
        nudged.current = true;
      } else if (!alreadyDecided) {
        like(top);
      }
    } else if (user?.profileCompleted && !alreadyDecided) {
      // Saved as "not interested", so they leave your deck, discovery and "Liked you" list.
      passUser(personId).then(refresh, (err) => notify(err.message, { tone: 'info' }));
    }
    setExiting(direction);
    setTimeout(() => {
      if (user) setAnswered((s) => new Set(s).add(personId));
      else setIndex((i) => (i + 1) % cards.length);
      setExiting(null);
      setDragX(0);
    }, EXIT_MS);
  };

  const onPointerDown = (e) => {
    if (exiting || e.target.closest('a,button')) return;
    start.current = e.clientX;
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e) => {
    if (start.current !== null) setDragX(e.clientX - start.current);
  };
  const onPointerUp = () => {
    if (start.current === null) return;
    start.current = null;
    if (Math.abs(dragX) > SWIPE_THRESHOLD) decide(dragX > 0 ? 'right' : 'left');
    else setDragX(0);
  };

  const dragging = start.current !== null;
  const offsetX = exiting === 'right' ? 520 : exiting === 'left' ? -520 : dragX;
  const intent = exiting ?? (dragX > 40 ? 'right' : dragX < -40 ? 'left' : null);
  const stampOpacity = exiting ? 1 : Math.min(Math.abs(dragX) / SWIPE_THRESHOLD, 1);

  return (
    <div className="relative mx-auto w-full max-w-[340px]">
      <div className="relative aspect-[3/4]">
        {/* Background cards */}
        {[2, 1].filter((depth) => at(depth)).map((depth) => (
          <DeckCard
            key={`${at(depth).id}-${depth}`}
            listing={at(depth)}
            aria-hidden
            className="pointer-events-none"
            style={{
              transform: `translateY(${depth * 14}px) scale(${1 - depth * 0.05}) rotate(${depth === 1 ? 3 : -4}deg)`,
              opacity: depth === 2 ? 0.6 : 1,
              transition: `transform ${EXIT_MS}ms var(--ease-out-soft)`,
            }}
          />
        ))}

        {/* Top card */}
        <DeckCard
          key={top.id}
          listing={top}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          className="cursor-grab touch-pan-y select-none active:cursor-grabbing"
          style={{
            transform: `translateX(${offsetX}px) rotate(${offsetX / 18}deg)`,
            opacity: exiting ? 0 : 1,
            transition: dragging ? 'none' : `transform ${EXIT_MS}ms var(--ease-out-soft), opacity ${EXIT_MS}ms ease`,
          }}
        >
          {intent && (
            <span
              className={cn(
                'absolute top-8 z-10 rounded-xl border-4 px-3 py-1 font-heading text-3xl font-extrabold tracking-wider uppercase',
                intent === 'right'
                  ? 'left-6 -rotate-12 border-emerald-400 text-emerald-400'
                  : 'right-6 rotate-12 border-coral-400 text-coral-400',
              )}
              style={{ opacity: stampOpacity }}
              aria-hidden
            >
              {intent === 'right' ? 'Like' : 'Nope'}
            </span>
          )}
        </DeckCard>
      </div>

      <div className="relative z-10 mt-8 flex items-center justify-center gap-5">
        <button
          type="button"
          onClick={() => decide('left')}
          aria-label={`Pass on ${firstName(top.user.name)}`}
          className="grid size-14 cursor-pointer place-items-center rounded-full bg-white text-navy-500 shadow-card ring-1 ring-navy-100 transition-[transform,color,box-shadow] duration-200 hover:scale-105 hover:text-navy-900 hover:shadow-card-hover active:scale-95"
        >
          <X className="size-6" strokeWidth={2.5} aria-hidden />
        </button>
        <button
          type="button"
          onClick={() => decide('right')}
          aria-label={`Like ${firstName(top.user.name)}`}
          className="grid size-16 cursor-pointer place-items-center rounded-full bg-gradient-to-br from-coral-500 to-pink-accent text-white shadow-glow transition-transform duration-200 hover:scale-105 active:scale-95"
        >
          <Heart className="size-7 fill-current" aria-hidden />
        </button>
      </div>
      <p className="mt-3 text-center text-xs text-navy-400">Drag the card, or tap a button</p>
    </div>
  );
}

function DeckFinished() {
  return (
    <div
      role="status"
      className="mx-auto flex aspect-[3/4] w-full max-w-[340px] flex-col items-center justify-center rounded-[28px] border border-dashed border-navy-200 bg-white/70 p-8 text-center backdrop-blur"
    >
      <span className="grid size-14 place-items-center rounded-2xl bg-coral-50 text-coral-600">
        <Heart className="size-7" aria-hidden />
      </span>
      <p className="mt-5 font-heading text-xl font-semibold text-navy-900">No one new to swipe</p>
      <p className="mt-2 text-sm text-navy-500">
        You’ve answered everyone in this stack. Browse all listings, or come back later for new people.
      </p>
      <Button to="/discover" className="mt-6">
        Browse listings
      </Button>
    </div>
  );
}

function DeckCard({ listing, className, style, children, ...props }) {
  const isRoom = listing.listingType === 'HAVE_ROOM';
  const price = isRoom ? `${formatCurrencyShort(listing.rentPerPerson)}/mo` : `Budget ${formatCurrencyShort(listing.budgetMax)}`;

  return (
    <div
      className={cn('absolute inset-0 overflow-hidden rounded-[28px] bg-navy-900 shadow-card-hover ring-1 ring-black/5', className)}
      style={style}
      {...props}
    >
      <SafeImage src={listing.user.photo} alt="" name={listing.user.name} className="size-full" loading="eager" draggable={false} />
      <div className="absolute inset-0 bg-gradient-to-t from-navy-950/95 via-navy-950/25 to-transparent" />
      <span className="absolute top-4 right-4 rounded-full bg-white/95 px-3 py-1 text-sm font-bold text-navy-900 shadow-sm">{price}</span>
      <CompatibilityBadge score={listing.compatibility} className="absolute top-4 left-4" />

      <div className="absolute inset-x-0 bottom-0 space-y-3 p-5 text-white">
        <div>
          <Link
            to={`/profile/${listing.id}`}
            className="font-heading text-2xl font-semibold text-white underline-offset-4 hover:underline"
            draggable={false}
          >
            {listing.user.name}, <span className="font-medium">{listing.user.age}</span>
          </Link>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-white/85">
            <Briefcase className="size-4" aria-hidden /> {listing.user.occupation}
          </p>
          <p className="flex items-center gap-1.5 text-sm text-white/85">
            <MapPin className="size-4" aria-hidden /> {placeLabel(listing)}
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {listing.preferences.slice(0, 3).map((p) => (
            <PreferenceChip key={p} label={preferenceLabel(p)} size="sm" tone="glass" />
          ))}
        </div>
      </div>
      {children}
    </div>
  );
}

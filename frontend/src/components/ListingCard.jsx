import { Link } from 'react-router-dom';
import { Briefcase, CalendarDays, Home, MapPin, Search } from 'lucide-react';
import SafeImage from './SafeImage';
import PreferenceChip from './PreferenceChip';
import LikeButton from './LikeButton';
import Button from './Button';
import CompatibilityBadge from './CompatibilityBadge';
import { useAuth } from '../context/AuthContext';
import { preferenceLabel } from '../constants/preferences';
import { budgetLabel, formatAvailability, formatCurrency, placeLabel } from '../utils/format';

const MAX_CHIPS = 3;

/**
 * Discovery card for both listing types.
 *  - HAVE_ROOM: property photo leads (Airbnb-style) with the host's avatar on top.
 *  - NEED_ROOM: the person's photo leads (Tinder-style).
 */
export default function ListingCard({ listing }) {
  const isRoom = listing.listingType === 'HAVE_ROOM';
  const { user } = listing;
  const { user: me } = useAuth();
  const isMine = me?.id === user.id;
  const extraChips = listing.preferences.length - MAX_CHIPS;
  const heroImage = isRoom ? listing.propertyPhotos?.[0] : user.photo;
  const profileUrl = `/profile/${listing.id}`;

  return (
    <article className="group flex flex-col overflow-hidden rounded-3xl border border-navy-100/70 bg-white shadow-card transition-[box-shadow,transform] duration-300 ease-[var(--ease-out-soft)] hover:-translate-y-1 hover:shadow-card-hover">
      {/* ── Media ── */}
      <Link to={profileUrl} className="relative block aspect-[4/3] overflow-hidden" tabIndex={-1} aria-hidden>
        <SafeImage
          src={heroImage}
          alt=""
          name={user.name}
          className="size-full"
          imgClassName="transition-transform duration-500 ease-[var(--ease-out-soft)] group-hover:scale-[1.03]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-navy-950/80 via-navy-950/10 to-transparent" />

        <span className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1 text-xs font-semibold text-navy-900 shadow-sm backdrop-blur">
          {isRoom ? <Home className="size-3.5 text-coral-600" aria-hidden /> : <Search className="size-3.5 text-coral-600" aria-hidden />}
          {isRoom ? 'Room available' : 'Looking for a room'}
        </span>
        <CompatibilityBadge score={listing.compatibility} className="absolute top-3 right-3" />

        <div className="absolute right-4 bottom-4 left-4 flex items-end gap-3">
          {isRoom && (
            <SafeImage
              src={user.photo}
              alt=""
              name={user.name}
              className="size-12 shrink-0 rounded-full ring-3 ring-white"
            />
          )}
          <div className="min-w-0">
            <h3 className="truncate text-xl font-semibold text-white">
              {user.name}, <span className="font-medium">{user.age}</span>
            </h3>
            <p className="flex items-center gap-1 truncate text-sm text-white/85">
              <MapPin className="size-3.5 shrink-0" aria-hidden />
              {isRoom ? placeLabel(listing) : `Prefers ${placeLabel(listing)}`}
            </p>
          </div>
        </div>
      </Link>

      {/* ── Details ── */}
      <div className="flex flex-1 flex-col gap-4 p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium tracking-wide text-navy-400 uppercase">
              {isRoom ? 'Rent per person' : 'Monthly budget'}
            </p>
            <p className="font-heading text-2xl font-bold text-navy-900">
              {isRoom ? (
                <>
                  {formatCurrency(listing.rentPerPerson)}
                  <span className="text-sm font-medium text-navy-400"> /mo</span>
                </>
              ) : (
                budgetLabel(listing.budgetMin, listing.budgetMax)
              )}
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs font-medium tracking-wide text-navy-400 uppercase">{isRoom ? 'Available' : 'Move-in'}</p>
            <p className="flex items-center justify-end gap-1 font-semibold text-navy-800">
              <CalendarDays className="size-4 text-coral-600" aria-hidden />
              {formatAvailability(isRoom ? listing.availableFrom : listing.moveInDate)}
            </p>
          </div>
        </div>

        <dl className="grid gap-2 text-sm text-navy-600">
          {isRoom && (
            <div className="flex items-center gap-2">
              <dt className="sr-only">Property</dt>
              <Home className="size-4 shrink-0 text-navy-300" aria-hidden />
              <dd className="truncate">
                {[listing.propertyType, listing.furnished].filter(Boolean).join(' · ')}
              </dd>
            </div>
          )}
          <div className="flex items-center gap-2">
            <dt className="sr-only">Occupation</dt>
            <Briefcase className="size-4 shrink-0 text-navy-300" aria-hidden />
            <dd className="truncate">{user.occupation}</dd>
          </div>
        </dl>

        {isRoom && (listing.description || user.bio) && (
          <p className="line-clamp-2 text-sm leading-relaxed text-navy-500">{listing.description || user.bio}</p>
        )}

        <ul className="flex flex-wrap gap-1.5" aria-label="Lifestyle preferences">
          {listing.preferences.slice(0, MAX_CHIPS).map((p) => (
            <li key={p}>
              <PreferenceChip label={preferenceLabel(p)} size="sm" />
            </li>
          ))}
          {extraChips > 0 && (
            <li>
              <PreferenceChip label={`+${extraChips} more`} size="sm" />
            </li>
          )}
        </ul>

        <div className="mt-auto flex items-center gap-2 pt-1">
          <Button to={profileUrl} variant="outline" className="flex-1" aria-label={`View ${user.name}'s profile`}>
            {isMine ? 'View your listing' : 'View Profile'}
          </Button>
          {!isMine && <LikeButton listing={listing} />}
        </div>
      </div>
    </article>
  );
}

export function ListingCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-3xl border border-navy-100/70 bg-white shadow-card" aria-hidden>
      <div className="aspect-[4/3] animate-pulse bg-navy-50" />
      <div className="space-y-4 p-5">
        <div className="flex justify-between">
          <div className="h-8 w-32 animate-pulse rounded-lg bg-navy-50" />
          <div className="h-8 w-16 animate-pulse rounded-lg bg-navy-50" />
        </div>
        <div className="h-4 w-3/4 animate-pulse rounded bg-navy-50" />
        <div className="flex gap-2">
          <div className="h-7 w-20 animate-pulse rounded-full bg-navy-50" />
          <div className="h-7 w-24 animate-pulse rounded-full bg-navy-50" />
        </div>
        <div className="h-11 animate-pulse rounded-full bg-navy-50" />
      </div>
    </div>
  );
}

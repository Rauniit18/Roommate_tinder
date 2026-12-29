import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  BedDouble,
  Briefcase,
  CalendarDays,
  Home,
  IndianRupee,
  Lock,
  MapPin,
  MessageCircle,
  PauseCircle,
  PencilLine,
  Sofa,
  UserRound,
  Wallet,
} from 'lucide-react';
import SafeImage from '../components/SafeImage';
import PreferenceChip from '../components/PreferenceChip';
import LikeButton from '../components/LikeButton';
import { useLikes } from '../context/LikesContext';
import { useAuth } from '../context/AuthContext';
import Button from '../components/Button';
import CompatibilityBadge from '../components/CompatibilityBadge';
import useDocumentTitle from '../hooks/useDocumentTitle';
import { getListingById } from '../services/listingService';
import { PREFERENCE_GROUPS } from '../constants/preferences';
import { budgetLabel, cn, firstName, formatCurrency, formatDate, placeLabel } from '../utils/format';

export default function ProfileDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [listing, setListing] = useState(null);
  const [isOwner, setIsOwner] = useState(false);
  const { matchFor } = useLikes();
  const { user: me } = useAuth();
  const [status, setStatus] = useState('loading'); // loading | ready | missing
  const loadedId = useRef(null);
  // The server decides what each viewer may see (e.g. the address after a match),
  // so load again quietly when the viewer or the match state changes.
  const matched = Boolean(listing && matchFor(listing.user.id));

  useDocumentTitle(listing ? listing.user.name : 'Profile');

  useEffect(() => {
    let active = true;
    if (loadedId.current !== id) setStatus('loading');
    getListingById(id)
      .then(({ listing: l, isOwner: mine }) => {
        if (!active) return;
        loadedId.current = id;
        setListing(l);
        setIsOwner(mine);
        setStatus('ready');
      })
      // A failed quiet reload keeps the page that is already showing.
      .catch(() => active && loadedId.current !== id && setStatus('missing'));
    return () => {
      active = false;
    };
  }, [id, me?.id, matched]);

  if (status === 'loading') return <ProfileSkeleton />;

  if (status === 'missing') {
    return (
      <div className="container-page py-24 text-center">
        <h1 className="text-3xl font-bold">Profile not found</h1>
        <p className="mt-3 text-navy-500">This listing may have been removed by its owner.</p>
        <Button to="/discover" className="mt-8">
          Back to discovery
        </Button>
      </div>
    );
  }

  const { user } = listing;
  const isRoom = listing.listingType === 'HAVE_ROOM';
  const name = firstName(user.name);
  const groups = PREFERENCE_GROUPS.map((g) => ({
    ...g,
    selected: g.options.filter((o) => listing.preferences.includes(o.id)),
  })).filter((g) => g.selected.length);

  const facts = (
    isRoom
      ? [
          { icon: IndianRupee, label: 'Rent per person', value: `${formatCurrency(listing.rentPerPerson)}/mo` },
          { icon: Wallet, label: 'Total rent', value: listing.totalRent ? `${formatCurrency(listing.totalRent)}/mo` : null },
          { icon: Home, label: 'Property type', value: listing.propertyType },
          { icon: Sofa, label: 'Furnishing', value: listing.furnished },
          { icon: BedDouble, label: 'Rooms available', value: listing.availableRooms },
          { icon: CalendarDays, label: 'Available from', value: formatDate(listing.availableFrom) },
        ]
      : [
          { icon: Wallet, label: 'Monthly budget', value: budgetLabel(listing.budgetMin, listing.budgetMax, formatCurrency) },
          { icon: CalendarDays, label: 'Move-in date', value: formatDate(listing.moveInDate) },
          { icon: Home, label: 'Looking for', value: listing.accommodationType },
          { icon: MapPin, label: 'Preferred city', value: listing.city },
        ]
  ).filter((f) => f.value);
  const photos = listing.propertyPhotos ?? [];

  return (
    <div className="container-page pt-6 pb-24 sm:pt-10">
      <button
        type="button"
        onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/discover'))}
        className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full pr-3 text-sm font-medium text-navy-500 transition-colors hover:text-navy-900"
      >
        <ArrowLeft className="size-4" aria-hidden /> Back
      </button>

      {/* ── Photos ── */}
      {isOwner && !listing.isActive && (
        <p role="status" className="mt-4 flex items-center gap-3 rounded-2xl border border-navy-200 bg-navy-50 p-4 text-sm text-navy-700">
          <PauseCircle className="size-5 shrink-0" aria-hidden />
          This listing is paused, so only you can see it. Resume it from My listings to show it in discovery again.
        </p>
      )}

      {isRoom && photos.length > 0 ? (
        <div
          className={cn(
            'mt-4 grid gap-3 overflow-hidden rounded-3xl sm:h-[440px]',
            photos.length === 2 && 'sm:grid-cols-2',
            photos.length >= 3 && 'sm:grid-cols-[2fr_1fr] sm:grid-rows-2',
          )}
        >
          <SafeImage
            src={photos[0]}
            alt={`${listing.propertyType} in ${placeLabel(listing)}`}
            className={cn('aspect-[4/3] sm:aspect-auto', photos.length >= 3 && 'sm:row-span-2')}
            loading="eager"
          />
          {photos.slice(1, 3).map((src, i) => (
            <SafeImage key={src} src={src} alt={`Property photo ${i + 2}`} className="hidden sm:block" loading="eager" />
          ))}
        </div>
      ) : null}

      <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_360px]">
        {/* ── Main column ── */}
        <div className="min-w-0">
          <div className="flex items-center gap-5">
            <SafeImage
              src={user.photo}
              alt={user.name}
              name={user.name}
              loading="eager"
              className={isRoom ? 'size-20 shrink-0 rounded-full ring-4 ring-white shadow-card' : 'size-28 shrink-0 rounded-3xl shadow-card'}
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center rounded-full bg-coral-50 px-3 py-1 text-xs font-semibold text-coral-700">
                  {isRoom ? 'Has a room' : 'Needs a room'}
                </span>
                <CompatibilityBadge score={listing.compatibility} tone="light" />
              </div>
              <h1 className="mt-2 text-3xl font-bold sm:text-4xl">
                {user.name}, <span className="font-semibold text-navy-500">{user.age}</span>
              </h1>
              <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-navy-500">
                <span className="inline-flex items-center gap-1.5">
                  <Briefcase className="size-4" aria-hidden /> {user.occupation}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="size-4" aria-hidden /> {placeLabel(listing)}
                </span>
                {user.gender && (
                  <span className="inline-flex items-center gap-1.5">
                    <UserRound className="size-4" aria-hidden /> {user.gender}
                  </span>
                )}
              </p>
            </div>
          </div>

          {user.bio && (
            <section className="mt-10">
              <h2 className="text-xl font-semibold">About {name}</h2>
              <p className="mt-3 text-lg leading-relaxed whitespace-pre-line text-navy-600">{user.bio}</p>
            </section>
          )}

          <section className="mt-10">
            <h2 className="text-xl font-semibold">{isRoom ? 'The place' : 'What they’re looking for'}</h2>
            {listing.description && (
              <p className="mt-3 text-lg leading-relaxed whitespace-pre-line text-navy-600">{listing.description}</p>
            )}
            <dl className="mt-4 grid gap-3 sm:grid-cols-2">
              {facts.map(({ icon: Icon, label, value }) => (
                <div key={label} className="flex items-center gap-4 rounded-2xl border border-navy-100 p-4">
                  <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-navy-50 text-navy-700">
                    <Icon className="size-5" aria-hidden />
                  </span>
                  <div>
                    <dt className="text-sm text-navy-400">{label}</dt>
                    <dd className="font-semibold text-navy-900">{value}</dd>
                  </div>
                </div>
              ))}
            </dl>
            {isRoom && listing.address && (
              <p className="mt-4 flex items-center gap-2 text-navy-500">
                <MapPin className="size-4 text-coral-600" aria-hidden /> Approximate location: {listing.address}
              </p>
            )}
            {isRoom && !listing.address && listing.addressHidden && (
              <p className="mt-4 flex items-center gap-2 text-navy-500">
                <Lock className="size-4 text-coral-600" aria-hidden /> {name} added a street or landmark. You’ll see it once you match.
              </p>
            )}
            {!isRoom && listing.preferredLocalities?.length > 0 && (
              <div className="mt-5">
                <p className="text-sm font-medium text-navy-500">Preferred localities</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {listing.preferredLocalities.map((loc) => (
                    <PreferenceChip key={loc} label={loc} />
                  ))}
                </div>
              </div>
            )}
          </section>

          {groups.length > 0 && (
          <section className="mt-10">
            <h2 className="text-xl font-semibold">Lifestyle</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {groups.map((g) => (
                <div key={g.key}>
                  <p className="text-sm font-medium text-navy-400">{g.label}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {g.selected.map((o) => (
                      <PreferenceChip key={o.id} label={o.label} />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>
          )}
        </div>

        {/* ── Action card ── */}
        <aside>
          <div className="sticky top-24 rounded-3xl border border-navy-100 bg-white p-6 shadow-card">
            <p className="text-sm text-navy-400">{isRoom ? 'Rent per person' : 'Monthly budget'}</p>
            <p className="font-heading text-3xl font-bold">
              {isRoom ? formatCurrency(listing.rentPerPerson) : `Up to ${formatCurrency(listing.budgetMax)}`}
              <span className="text-base font-medium text-navy-400"> /month</span>
            </p>

            {isOwner ? (
              <div className="mt-6 space-y-3">
                <Button to={`/listings/${listing.id}/edit`} size="lg" className="w-full">
                  <PencilLine className="size-5" aria-hidden /> Edit listing
                </Button>
                <Button to="/listings/mine" variant="outline" className="w-full">
                  My listings
                </Button>
              </div>
            ) : (
            <>
            <div className="mt-6">
              <LikeButton listing={listing} size="lg" withLabel className="w-full" />
            </div>

            <div className="mt-6 space-y-3 rounded-2xl bg-navy-50/70 p-4 text-sm text-navy-600">
              <p className="flex gap-3">
                <MessageCircle className="mt-0.5 size-4 shrink-0 text-coral-600" aria-hidden />
                {matchFor(user.id)
                  ? `You and ${name} matched. Ask about the place and plan a visit.`
                  : `Like ${name} to connect. If ${name} likes you back, it’s a match and you can start chatting.`}
              </p>
              <p className="flex gap-3">
                <Lock className="mt-0.5 size-4 shrink-0 text-coral-600" aria-hidden />
                Phone numbers and emails stay private. Share them only when you’re ready.
              </p>
            </div>
            </>
            )}

            <Link
              to={`/discover?type=${listing.listingType}&city=${encodeURIComponent(listing.city)}`}
              className="mt-5 flex min-h-11 items-center justify-center rounded-full text-sm font-semibold text-navy-600 transition-colors hover:text-coral-700"
            >
              More in {listing.city}
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}

function ProfileSkeleton() {
  return (
    <div className="container-page pt-16 pb-24" aria-busy="true" aria-label="Loading profile">
      <div className="h-[320px] animate-pulse rounded-3xl bg-navy-50" />
      <div className="mt-8 flex items-center gap-5">
        <div className="size-20 animate-pulse rounded-full bg-navy-50" />
        <div className="space-y-3">
          <div className="h-8 w-64 animate-pulse rounded-lg bg-navy-50" />
          <div className="h-4 w-40 animate-pulse rounded bg-navy-50" />
        </div>
      </div>
    </div>
  );
}

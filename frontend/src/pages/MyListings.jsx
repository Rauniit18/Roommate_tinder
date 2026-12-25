import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CalendarDays, DoorOpen, Eye, KeyRound, MapPin, PauseCircle, PencilLine, PlayCircle, Plus, Trash2 } from 'lucide-react';
import Button from '../components/Button';
import SafeImage from '../components/SafeImage';
import Spinner from '../components/Spinner';
import useDocumentTitle from '../hooks/useDocumentTitle';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { deleteListing, getMyListings, setListingActive } from '../services/listingService';
import { budgetLabel, cn, formatAvailability, formatCurrency, formatDate, placeLabel } from '../utils/format';

export default function MyListings() {
  useDocumentTitle('My listings');
  const { notify } = useToast();
  const [state, setState] = useState({ status: 'loading', items: [], max: 10, error: '' });

  const load = useCallback(() => {
    setState((s) => ({ ...s, status: 'loading', error: '' }));
    getMyListings()
      .then(({ items, max }) => setState({ status: 'ready', items, max, error: '' }))
      .catch((err) => setState((s) => ({ ...s, status: 'error', error: err.message })));
  }, []);

  useEffect(load, [load]);

  const replace = (updated) => setState((s) => ({ ...s, items: s.items.map((l) => (l.id === updated.id ? updated : l)) }));
  const remove = (id) => setState((s) => ({ ...s, items: s.items.filter((l) => l.id !== id) }));

  const { status, items, max, error } = state;
  const atLimit = items.length >= max;

  return (
    <div className="container-page max-w-4xl pt-8 pb-24 sm:pt-12">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold sm:text-4xl">My listings</h1>
          <p className="mt-2 text-lg text-navy-500">
            {status === 'ready' && items.length > 0
              ? `${items.length} of ${max} listings. Paused listings are hidden from Discover.`
              : 'Post a room you have, or the room you need.'}
          </p>
        </div>
        {status === 'ready' && items.length > 0 && (
          <div className="flex flex-col items-start gap-1 sm:items-end">
            <Button to={atLimit ? undefined : '/listings/new'} disabled={atLimit}>
              <Plus className="size-4.5" aria-hidden /> Post a listing
            </Button>
            {atLimit && <p className="text-sm text-navy-400">Delete a listing to post another.</p>}
          </div>
        )}
      </header>

      <div className="mt-8">
        {status === 'loading' && items.length === 0 ? (
          <div className="grid min-h-60 place-items-center" role="status" aria-label="Loading your listings">
            <Spinner className="size-8 text-coral-600" />
          </div>
        ) : status === 'error' ? (
          <div className="flex flex-col items-center rounded-3xl border border-dashed border-navy-200 bg-navy-50/40 px-6 py-14 text-center">
            <AlertCircle className="size-8 text-coral-600" aria-hidden />
            <h2 className="mt-4 text-xl font-semibold">We couldn’t load your listings</h2>
            <p className="mt-2 text-navy-500">{error}</p>
            <Button className="mt-6" onClick={load}>
              Try again
            </Button>
          </div>
        ) : items.length === 0 ? (
          <EmptyState />
        ) : (
          <ul className="space-y-4">
            {items.map((l) => (
              <li key={l.id}>
                <ListingRow listing={l} onChange={replace} onDelete={remove} notify={notify} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function ListingRow({ listing, onChange, onDelete, notify }) {
  const { user } = useAuth();
  const [busy, setBusy] = useState(''); // '' | 'status' | 'delete'
  const [confirming, setConfirming] = useState(false);
  const isRoom = listing.listingType === 'HAVE_ROOM';
  const image = isRoom ? listing.propertyPhotos?.[0] || user.profilePhoto : user.profilePhoto;

  const toggleActive = async () => {
    setBusy('status');
    try {
      const updated = await setListingActive(listing.id, !listing.isActive);
      onChange(updated);
      notify(updated.isActive ? 'Listing is live again.' : 'Listing paused. It’s hidden from Discover.', { tone: 'info' });
    } catch (err) {
      notify(err.message, { tone: 'info' });
    } finally {
      setBusy('');
    }
  };

  const confirmDelete = async () => {
    setBusy('delete');
    try {
      await deleteListing(listing.id);
      onDelete(listing.id);
      notify('Listing deleted.', { tone: 'info' });
    } catch (err) {
      notify(err.message, { tone: 'info' });
      setBusy('');
      setConfirming(false);
    }
  };

  return (
    <article
      className={cn(
        'flex flex-col gap-5 rounded-3xl border bg-white p-4 shadow-card transition-opacity sm:flex-row sm:items-center sm:p-5',
        listing.isActive ? 'border-navy-100' : 'border-dashed border-navy-200',
      )}
    >
      <Link to={`/profile/${listing.id}`} className="shrink-0" tabIndex={-1} aria-hidden>
        <SafeImage
          src={image}
          alt=""
          name={user.name}
          className={cn('aspect-[4/3] w-full rounded-2xl sm:w-36', !listing.isActive && 'opacity-60 grayscale')}
        />
      </Link>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-coral-50 px-2.5 py-1 text-xs font-semibold text-coral-700">
            {isRoom ? <KeyRound className="size-3.5" aria-hidden /> : <DoorOpen className="size-3.5" aria-hidden />}
            {isRoom ? 'Have a room' : 'Need a room'}
          </span>
          <span
            className={cn(
              'rounded-full px-2.5 py-1 text-xs font-semibold',
              listing.isActive ? 'bg-navy-900 text-white' : 'bg-navy-50 text-navy-500',
            )}
          >
            {listing.isActive ? 'Live' : 'Paused'}
          </span>
        </div>
        <h2 className="mt-2 truncate text-lg font-semibold">
          <Link to={`/profile/${listing.id}`} className="hover:text-coral-700">
            {isRoom ? [listing.propertyType, listing.locality].filter(Boolean).join(' in ') : `Looking in ${listing.city}`}
          </Link>
        </h2>
        <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-navy-500">
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="size-4" aria-hidden /> {placeLabel(listing)}
          </span>
          <span className="font-semibold text-navy-800">
            {isRoom ? `${formatCurrency(listing.rentPerPerson)}/mo` : budgetLabel(listing.budgetMin, listing.budgetMax)}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <CalendarDays className="size-4" aria-hidden /> {isRoom ? 'Available' : 'Move-in'} {formatAvailability(listing.moveInDate)}
          </span>
        </p>
        <p className="mt-1 text-xs text-navy-400">Posted {formatDate(listing.createdAt)}</p>
      </div>

      {confirming ? (
        <div className="flex flex-col gap-2 rounded-2xl bg-coral-50 p-3 sm:w-56" role="alertdialog" aria-label="Confirm delete">
          <p className="text-sm font-medium text-coral-700">Delete this listing for good?</p>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" className="flex-1" onClick={() => setConfirming(false)} disabled={busy === 'delete'}>
              Keep
            </Button>
            <Button size="sm" className="flex-1" onClick={confirmDelete} disabled={busy === 'delete'}>
              {busy === 'delete' ? <Spinner /> : 'Delete'}
            </Button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2 sm:w-56">
          <IconAction to={`/profile/${listing.id}`} icon={Eye} label="View" />
          <IconAction to={`/listings/${listing.id}/edit`} icon={PencilLine} label="Edit" />
          <IconAction
            icon={busy === 'status' ? null : listing.isActive ? PauseCircle : PlayCircle}
            label={listing.isActive ? 'Pause' : 'Resume'}
            onClick={toggleActive}
            disabled={busy !== ''}
          />
          <IconAction icon={Trash2} label="Delete" onClick={() => setConfirming(true)} disabled={busy !== ''} danger />
        </div>
      )}
    </article>
  );
}

function IconAction({ to, icon: Icon, label, onClick, disabled, danger = false }) {
  return (
    <Button
      to={to}
      onClick={onClick}
      disabled={disabled}
      variant="outline"
      size="sm"
      className={cn('min-h-11 w-full sm:min-h-9', danger && 'hover:border-coral-200 hover:bg-coral-50 hover:text-coral-700')}
    >
      {Icon ? <Icon className="size-4" aria-hidden /> : <Spinner />} {label}
    </Button>
  );
}

function EmptyState() {
  const options = [
    { to: '/listings/new?type=HAVE_ROOM', icon: KeyRound, title: 'I have a room', text: 'Find someone to share your place.' },
    { to: '/listings/new?type=NEED_ROOM', icon: DoorOpen, title: 'I need a room', text: 'Let hosts know what you’re looking for.' },
  ];
  return (
    <div className="rounded-3xl border border-dashed border-navy-200 bg-navy-50/40 px-6 py-12 text-center">
      <h2 className="text-xl font-semibold">You haven’t posted anything yet</h2>
      <p className="mt-2 text-navy-500">Pick one to get started. You can have both kinds of listing at once.</p>
      <div className="mx-auto mt-8 grid max-w-xl gap-3 sm:grid-cols-2">
        {options.map(({ to, icon: Icon, title, text }) => (
          <Link
            key={to}
            to={to}
            className="flex items-start gap-4 rounded-3xl border border-navy-100 bg-white p-5 text-left shadow-card transition-[box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:shadow-card-hover"
          >
            <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-coral-600 text-white">
              <Icon className="size-5" aria-hidden />
            </span>
            <span>
              <span className="block font-heading text-lg font-semibold text-navy-900">{title}</span>
              <span className="mt-0.5 block text-sm text-navy-500">{text}</span>
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}

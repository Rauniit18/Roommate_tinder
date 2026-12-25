import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertCircle, DoorOpen, KeyRound, SearchX, SlidersHorizontal, X } from 'lucide-react';
import FilterPanel from '../components/FilterPanel';
import ListingCard, { ListingCardSkeleton } from '../components/ListingCard';
import Pagination from '../components/Pagination';
import Button from '../components/Button';
import useDebouncedValue from '../hooks/useDebouncedValue';
import useDocumentTitle from '../hooks/useDocumentTitle';
import { getListings } from '../services/listingService';
import { cn } from '../utils/format';

const PAGE_SIZE = 6;
const TEXT_KEYS = ['city', 'locality', 'minBudget', 'maxBudget', 'occupation', 'moveInBy'];

const TABS = [
  { type: 'HAVE_ROOM', label: 'Have a Room', hint: 'Rooms available', icon: DoorOpen },
  { type: 'NEED_ROOM', label: 'Need a Room', hint: 'People looking', icon: KeyRound },
];

const SORTS = [
  { value: 'newest', label: 'Newest listings' },
  { value: 'priceLow', label: 'Price: low to high' },
  { value: 'priceHigh', label: 'Price: high to low' },
  { value: 'moveIn', label: 'Soonest move-in' },
];

const readDraft = (params) => ({
  ...Object.fromEntries(TEXT_KEYS.map((k) => [k, params.get(k) ?? ''])),
  preferences: (params.get('prefs') ?? '').split(',').filter(Boolean),
});

/** Serialise only the filter part of the draft, for comparison and writing. */
const filterEntries = (draft) => {
  const entries = TEXT_KEYS.filter((k) => String(draft[k]).trim()).map((k) => [k, String(draft[k]).trim()]);
  if (draft.preferences.length) entries.push(['prefs', [...draft.preferences].sort().join(',')]);
  return entries;
};
const filterKey = (draft) => new URLSearchParams(filterEntries(draft)).toString();

const validate = ({ minBudget, maxBudget }) => {
  const errors = {};
  const min = minBudget === '' ? null : Number(minBudget);
  const max = maxBudget === '' ? null : Number(maxBudget);
  if ((min !== null && min < 0) || (max !== null && max < 0)) errors.budget = 'Budget can’t be negative.';
  else if (min !== null && max !== null && min > max) errors.budget = 'Minimum must be less than maximum.';
  return errors;
};

export default function Discover() {
  const [searchParams, setSearchParams] = useSearchParams();
  const type = searchParams.get('type') === 'NEED_ROOM' ? 'NEED_ROOM' : 'HAVE_ROOM';
  const sort = searchParams.get('sort') ?? 'newest';
  const page = Number(searchParams.get('page')) || 1;
  const isRoomTab = type === 'HAVE_ROOM';

  useDocumentTitle(isRoomTab ? 'Rooms available' : 'People looking for a room');

  // ── Filter draft (what the user is typing) → debounced → URL ──
  const [draft, setDraft] = useState(() => readDraft(searchParams));
  const debouncedDraft = useDebouncedValue(draft);
  const errors = useMemo(() => validate(draft), [draft]);
  const lastWritten = useRef(searchParams.toString());

  const writeParams = (mutate) => {
    const next = new URLSearchParams(searchParams);
    mutate(next);
    lastWritten.current = next.toString();
    setSearchParams(next, { replace: false });
  };

  // External navigation (e.g. a footer link) → refresh the draft.
  useEffect(() => {
    const current = searchParams.toString();
    if (current !== lastWritten.current) {
      lastWritten.current = current;
      setDraft(readDraft(searchParams));
    }
  }, [searchParams]);

  // Debounced draft → URL (resetting to page 1 when filters change).
  useEffect(() => {
    if (Object.keys(validate(debouncedDraft)).length) return;
    if (filterKey(debouncedDraft) === filterKey(readDraft(searchParams))) return;
    const next = new URLSearchParams(searchParams);
    [...TEXT_KEYS, 'prefs', 'page'].forEach((k) => next.delete(k));
    filterEntries(debouncedDraft).forEach(([k, v]) => next.set(k, v));
    lastWritten.current = next.toString();
    setSearchParams(next, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedDraft]);

  // ── Data ──
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    const applied = readDraft(searchParams);
    getListings({ type, sort, page, limit: PAGE_SIZE, ...applied })
      .then((res) => active && setResult(res))
      .catch((err) => active && setError(err.message || 'Something went wrong.'))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [searchParams, type, sort, page, reloadKey]);

  // ── Mobile filter drawer ──
  const [drawerOpen, setDrawerOpen] = useState(false);
  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e) => e.key === 'Escape' && setDrawerOpen(false);
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
    };
  }, [drawerOpen]);

  const activeCount = filterEntries(draft).reduce((n, [k, v]) => n + (k === 'prefs' ? v.split(',').length : 1), 0);
  const resetFilters = () => setDraft(readDraft(new URLSearchParams()));
  const updateDraft = (patch) => setDraft((d) => ({ ...d, ...patch }));

  const changePage = (n) => {
    writeParams((p) => (n > 1 ? p.set('page', String(n)) : p.delete('page')));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const panel = (
    <FilterPanel
      values={draft}
      errors={errors}
      onChange={updateDraft}
      onReset={resetFilters}
      activeCount={activeCount}
      isRoomTab={isRoomTab}
    />
  );

  return (
    <div className="container-page pt-6 pb-20 sm:pt-10">
      {/* ── Header ── */}
      <header className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-3xl font-bold sm:text-4xl">Find your roommate</h1>
          <p className="mt-2 text-lg text-navy-500">
            {isRoomTab
              ? 'People who have a room and want someone to share it with.'
              : 'People looking for a room or a flatmate to rent with.'}
          </p>
        </div>

        <div className="inline-flex self-start rounded-full bg-navy-50 p-1.5" role="group" aria-label="Listing type">
          {TABS.map(({ type: t, label, hint, icon: Icon }) => (
            <button
              key={t}
              type="button"
              aria-pressed={type === t}
              onClick={() =>
                writeParams((p) => {
                  p.set('type', t);
                  p.delete('page');
                })
              }
              className={cn(
                'flex cursor-pointer items-center gap-2 rounded-full px-4 py-2.5 text-left transition-[background-color,color,box-shadow] duration-200 sm:px-5',
                type === t ? 'bg-white text-navy-900 shadow-card' : 'text-navy-500 hover:text-navy-900',
              )}
            >
              <Icon className={cn('size-5', type === t ? 'text-coral-600' : '')} aria-hidden />
              <span className="flex flex-col leading-tight">
                <span className="text-[15px] font-semibold">{label}</span>
                <span className="text-xs text-navy-400">{hint}</span>
              </span>
            </button>
          ))}
        </div>
      </header>

      <div className="mt-8 grid gap-8 lg:grid-cols-[300px_1fr]">
        {/* ── Desktop sidebar ── */}
        <aside className="hidden lg:block" aria-label="Filters">
          <div className="sticky top-24 max-h-[calc(100dvh-7rem)] overflow-y-auto rounded-3xl border border-navy-100 bg-white p-6 shadow-card">
            {panel}
          </div>
        </aside>

        {/* ── Results ── */}
        <section aria-labelledby="results-heading" aria-busy={loading}>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <p id="results-heading" className="text-navy-600" aria-live="polite">
              {result && !error ? (
                <>
                  <span className="font-semibold text-navy-900">{result.total}</span>{' '}
                  {isRoomTab ? (result.total === 1 ? 'room' : 'rooms') : result.total === 1 ? 'person' : 'people'} found
                </>
              ) : (
                ' '
              )}
            </p>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" className="lg:hidden" onClick={() => setDrawerOpen(true)}>
                <SlidersHorizontal className="size-4" aria-hidden /> Filters
                {activeCount > 0 && <span className="rounded-full bg-coral-600 px-1.5 text-xs text-white">{activeCount}</span>}
              </Button>
              <label htmlFor="sort" className="sr-only">
                Sort by
              </label>
              <select
                id="sort"
                value={sort}
                onChange={(e) =>
                  writeParams((p) => {
                    p.set('sort', e.target.value);
                    p.delete('page');
                  })
                }
                className="h-9 cursor-pointer rounded-full border border-navy-100 bg-white px-3.5 pr-8 text-sm font-medium text-navy-800 transition-colors hover:border-navy-200 focus:border-coral-500 focus:outline-none"
              >
                {SORTS.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {error ? (
            <EmptyState
              icon={AlertCircle}
              title="We couldn’t load listings"
              text={error}
              action={<Button onClick={() => setReloadKey((k) => k + 1)}>Try again</Button>}
            />
          ) : loading && !result ? (
            <Grid>
              {Array.from({ length: PAGE_SIZE }, (_, i) => (
                <ListingCardSkeleton key={i} />
              ))}
            </Grid>
          ) : result.items.length === 0 && activeCount === 0 ? (
            <EmptyState
              icon={isRoomTab ? DoorOpen : KeyRound}
              title={isRoomTab ? 'No rooms listed yet' : 'Nobody is looking yet'}
              text={
                isRoomTab
                  ? 'RoomMatch is brand new. Have a spare room? Post it and be the first one people see.'
                  : 'RoomMatch is brand new. Need a room? Post what you’re looking for so hosts can find you.'
              }
              action={<Button to={`/listings/new?type=${type}`}>Post a listing</Button>}
            />
          ) : result.items.length === 0 ? (
            <EmptyState
              icon={SearchX}
              title="No matches for these filters"
              text="Try a different city, widen your budget or remove a few lifestyle preferences."
              action={
                <Button variant="outline" onClick={resetFilters}>
                  Clear all filters
                </Button>
              }
            />
          ) : (
            <div className={cn('transition-opacity duration-200', loading && 'opacity-60')}>
              <Grid>
                {result.items.map((l) => (
                  <ListingCard key={l.id} listing={l} />
                ))}
              </Grid>
              <div className="mt-12">
                <Pagination page={result.page} pages={result.pages} onChange={changePage} />
              </div>
            </div>
          )}
        </section>
      </div>

      {/* ── Mobile filter drawer ── */}
      {drawerOpen && (
        <div className="fixed inset-0 z-[55] lg:hidden" role="dialog" aria-modal="true" aria-label="Filters">
          <button
            type="button"
            className="absolute inset-0 cursor-pointer bg-navy-950/40 backdrop-blur-sm"
            onClick={() => setDrawerOpen(false)}
            aria-label="Close filters"
          />
          <div className="absolute inset-y-0 right-0 flex w-full max-w-sm flex-col bg-white shadow-card-hover motion-safe:animate-[drawer-in_280ms_var(--ease-out-soft)]">
            <div className="flex items-center justify-end border-b border-navy-100 px-4 py-2">
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="grid size-11 cursor-pointer place-items-center rounded-full text-navy-600 hover:bg-navy-50"
                aria-label="Close filters"
              >
                <X className="size-5" aria-hidden />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5">{panel}</div>
            <div className="border-t border-navy-100 p-4">
              <Button className="w-full" onClick={() => setDrawerOpen(false)}>
                Show {result?.total ?? ''} results
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Grid({ children }) {
  return <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">{children}</div>;
}

function EmptyState({ icon: Icon, title, text, action }) {
  return (
    <div className="flex flex-col items-center rounded-3xl border border-dashed border-navy-200 bg-navy-50/40 px-6 py-16 text-center">
      <span className="grid size-14 place-items-center rounded-2xl bg-white text-coral-600 shadow-card">
        <Icon className="size-7" aria-hidden />
      </span>
      <h2 className="mt-5 text-xl font-semibold">{title}</h2>
      <p className="mt-2 max-w-sm text-navy-500">{text}</p>
      <div className="mt-6">{action}</div>
    </div>
  );
}

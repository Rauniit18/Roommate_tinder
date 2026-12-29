import { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Camera, Check, DoorOpen, Home, IndianRupee, KeyRound, MapPin, PenLine, UserRoundPen, Wallet } from 'lucide-react';
import FormField, { SelectField, TextAreaField } from '../components/FormField';
import FormAlert from '../components/FormAlert';
import Section from '../components/FormSection';
import PreferenceChip from '../components/PreferenceChip';
import SafeImage from '../components/SafeImage';
import Button from '../components/Button';
import Spinner from '../components/Spinner';
import useDocumentTitle from '../hooks/useDocumentTitle';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { createListing, getListingById, updateListing } from '../services/listingService';
import { splitLinks, splitList, validateListing } from '../services/validation';
import { CITIES, LISTING_TYPES, PREFERENCE_GROUPS } from '../constants/preferences';
import { ACCOMMODATION_TYPES, FURNISHING, MAX_PHOTOS, PROPERTY_TYPES } from '../constants/listingOptions';
import { cn } from '../utils/format';

const focusFirstInvalid = () => requestAnimationFrame(() => document.querySelector('[aria-invalid="true"]')?.focus());
const toDateInput = (iso) => (iso ? String(iso).slice(0, 10) : '');
const numberOrBlank = (s) => (String(s).trim() === '' ? '' : Number(s));
const maxDate = () => new Date(Date.now() + 2 * 365 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

const TYPE_OPTIONS = [
  {
    type: LISTING_TYPES.HAVE_ROOM,
    icon: KeyRound,
    title: 'I have a room',
    text: 'Post your spare room and find someone to share it with.',
  },
  {
    type: LISTING_TYPES.NEED_ROOM,
    icon: DoorOpen,
    title: 'I need a room',
    text: 'Tell hosts your budget and where you want to live.',
  },
];

/** New listing: start from the user's profile so city and lifestyle are pre-filled. */
const fromUser = (user, type) => ({
  listingType: type,
  city: user.city ?? '',
  locality: user.locality ?? '',
  address: '',
  propertyType: '',
  furnished: '',
  availableRooms: '1',
  rentPerPerson: '',
  totalRent: '',
  photos: '',
  preferredLocalities: user.locality ?? '',
  accommodationType: '',
  budgetMin: '',
  budgetMax: '',
  moveInDate: '',
  description: '',
  preferences: user.preferences ?? [],
});

const fromListing = (l) => ({
  listingType: l.listingType,
  city: l.city ?? '',
  locality: l.locality ?? '',
  address: l.address ?? '',
  propertyType: l.propertyType ?? '',
  furnished: l.furnished ?? '',
  availableRooms: String(l.availableRooms ?? 1),
  rentPerPerson: l.rentPerPerson ?? '',
  totalRent: l.totalRent ?? '',
  photos: (l.propertyPhotos ?? []).join('\n'),
  preferredLocalities: (l.preferredLocalities ?? []).join(', '),
  accommodationType: l.accommodationType ?? '',
  budgetMin: l.budgetMin ?? '',
  budgetMax: l.budgetMax ?? '',
  moveInDate: toDateInput(l.moveInDate),
  description: l.description ?? '',
  preferences: l.preferences ?? [],
});

function toPayload(v) {
  const common = {
    listingType: v.listingType,
    city: v.city.trim(),
    moveInDate: v.moveInDate,
    description: v.description.trim(),
    preferences: v.preferences,
  };
  if (v.listingType === LISTING_TYPES.HAVE_ROOM) {
    return {
      ...common,
      locality: v.locality.trim(),
      address: v.address.trim(),
      propertyType: v.propertyType,
      furnished: v.furnished,
      availableRooms: numberOrBlank(v.availableRooms),
      rentPerPerson: numberOrBlank(v.rentPerPerson),
      totalRent: numberOrBlank(v.totalRent),
      propertyPhotos: splitLinks(v.photos),
    };
  }
  return {
    ...common,
    preferredLocalities: splitList(v.preferredLocalities),
    accommodationType: v.accommodationType,
    budgetMin: numberOrBlank(v.budgetMin),
    budgetMax: numberOrBlank(v.budgetMax),
  };
}

/** Create (`mode="create"`) or edit (`mode="edit"`, listing id in the URL) a room listing. */
export default function ListingForm({ mode = 'create' }) {
  const isEdit = mode === 'edit';
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();

  const presetType = Object.values(LISTING_TYPES).includes(searchParams.get('type')) ? searchParams.get('type') : '';
  const [initial, setInitial] = useState(() => (isEdit ? null : fromUser(user, presetType)));
  const [loadError, setLoadError] = useState('');

  useDocumentTitle(isEdit ? 'Edit listing' : 'Post a listing');

  useEffect(() => {
    if (!isEdit) return undefined;
    let active = true;
    getListingById(id)
      .then(({ listing, isOwner }) => {
        if (!active) return;
        if (!isOwner) setLoadError('You can only edit your own listings.');
        else setInitial(fromListing(listing));
      })
      .catch((err) => active && setLoadError(err.status === 404 ? 'This listing doesn’t exist or was deleted.' : err.message));
    return () => {
      active = false;
    };
  }, [isEdit, id]);

  if (!isEdit && !user.profileCompleted) return <FinishProfileFirst />;
  if (loadError) return <Notice title="Can’t edit this listing" text={loadError} />;
  if (!initial) {
    return (
      <div className="grid min-h-[60dvh] place-items-center" role="status" aria-label="Loading listing">
        <Spinner className="size-8 text-coral-600" />
      </div>
    );
  }
  return <ListingEditor key={id ?? 'new'} initial={initial} isEdit={isEdit} listingId={id} />;
}

function ListingEditor({ initial, isEdit, listingId }) {
  const navigate = useNavigate();
  const { notify } = useToast();
  const [values, setValues] = useState(initial);
  const [submitted, setSubmitted] = useState(false);
  const [serverErrors, setServerErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const isRoom = values.listingType === LISTING_TYPES.HAVE_ROOM;
  const errors = { ...serverErrors, ...(submitted ? validateListing(values) : {}) };

  const set = (key, value) => {
    setFormError('');
    setServerErrors(({ [key]: _, ...rest }) => rest);
    setValues((v) => ({ ...v, [key]: value }));
  };
  const bind = (key, errorKey = key) => ({ value: values[key], onChange: (e) => set(key, e.target.value), error: errors[errorKey] });
  const togglePreference = (pref) =>
    set('preferences', values.preferences.includes(pref) ? values.preferences.filter((p) => p !== pref) : [...values.preferences, pref]);

  const photoLinks = splitLinks(values.photos).filter((l) => /^https:\/\/\S+$/i.test(l)).slice(0, MAX_PHOTOS);

  const onSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;
    setSubmitted(true);
    if (Object.keys(validateListing(values)).length) return focusFirstInvalid();

    setSaving(true);
    try {
      const payload = toPayload(values);
      if (isEdit) await updateListing(listingId, payload);
      else await createListing(payload);
      notify(isEdit ? 'Listing updated.' : 'Your listing is live! People can find it in Discover now.');
      navigate('/listings/mine');
    } catch (err) {
      setServerErrors(err.fieldErrors ?? {});
      setFormError(err.message);
      focusFirstInvalid();
      setSaving(false);
    }
  };

  return (
    <div className="bg-navy-50/50">
      <div className="container-page max-w-4xl pt-8 pb-32 sm:pt-12">
        <header>
          <h1 className="text-3xl font-bold sm:text-4xl">{isEdit ? 'Edit your listing' : 'Post a listing'}</h1>
          <p className="mt-2 text-lg text-navy-500">
            {isEdit
              ? 'Changes show up in Discover as soon as you save.'
              : 'Your name, photo and occupation come from your profile. Your email and phone number are never shown.'}
          </p>
        </header>

        <form onSubmit={onSubmit} noValidate className="mt-8 space-y-6">
          <FormAlert message={formError} />

          {/* ── Type ── */}
          {isEdit ? (
            <p className="inline-flex items-center gap-2 rounded-full bg-coral-50 px-3.5 py-1.5 text-sm font-semibold text-coral-700">
              {isRoom ? <KeyRound className="size-4" aria-hidden /> : <DoorOpen className="size-4" aria-hidden />}
              {isRoom ? 'I have a room' : 'I need a room'}
            </p>
          ) : (
            <fieldset>
              <legend className="mb-3 text-sm font-semibold text-navy-800">What are you posting?</legend>
              <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-invalid={Boolean(errors.listingType)}>
                {TYPE_OPTIONS.map(({ type, icon: Icon, title, text }) => {
                  const selected = values.listingType === type;
                  return (
                    <button
                      key={type}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => set('listingType', type)}
                      className={cn(
                        'flex cursor-pointer items-start gap-4 rounded-3xl border-2 bg-white p-5 text-left transition-[border-color,box-shadow] duration-200',
                        selected ? 'border-coral-500 shadow-card' : 'border-navy-100 hover:border-navy-200',
                      )}
                    >
                      <span
                        className={cn(
                          'grid size-11 shrink-0 place-items-center rounded-2xl transition-colors',
                          selected ? 'bg-coral-600 text-white' : 'bg-navy-50 text-navy-600',
                        )}
                      >
                        <Icon className="size-5" aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-heading text-lg font-semibold text-navy-900">{title}</span>
                        <span className="mt-0.5 block text-sm text-navy-500">{text}</span>
                      </span>
                      <span
                        className={cn(
                          'mt-1 grid size-5 shrink-0 place-items-center rounded-full border-2 transition-colors',
                          selected ? 'border-coral-600 bg-coral-600 text-white' : 'border-navy-200',
                        )}
                        aria-hidden
                      >
                        {selected && <Check className="size-3" strokeWidth={3} />}
                      </span>
                    </button>
                  );
                })}
              </div>
              {errors.listingType && <p className="mt-2 text-sm text-coral-700">{errors.listingType}</p>}
            </fieldset>
          )}

          {values.listingType && (
            <>
              {isRoom ? (
                <>
                  <Section icon={MapPin} title="Where is the room?">
                    <div className="grid gap-5 sm:grid-cols-2">
                      <FormField label="City" list="listing-cities" placeholder="e.g. Bengaluru" autoComplete="address-level2" {...bind('city')} />
                      <FormField label="Locality" placeholder="e.g. Indiranagar" {...bind('locality')} />
                      <FormField
                        className="sm:col-span-2"
                        label={
                          <>
                            Approximate location <span className="font-normal text-navy-400">(optional)</span>
                          </>
                        }
                        placeholder="e.g. Near 12th Main, Indiranagar"
                        hint="A street or landmark is enough. Only people you match with can see it. Don’t add your flat or house number."
                        maxLength={200}
                        {...bind('address')}
                      />
                    </div>
                  </Section>

                  <Section icon={Home} title="The place">
                    <div className="grid gap-5 sm:grid-cols-2">
                      <SelectField label="Property type" options={PROPERTY_TYPES} {...bind('propertyType')} />
                      <SelectField label="Furnishing" options={FURNISHING} {...bind('furnished')} />
                      <FormField label="Rooms available" type="number" inputMode="numeric" min="1" max="10" {...bind('availableRooms')} />
                      <FormField label="Available from" type="date" max={maxDate()} hint="A past date shows as “Available now”." {...bind('moveInDate')} />
                    </div>
                  </Section>

                  <Section icon={IndianRupee} title="Rent">
                    <div className="grid gap-5 sm:grid-cols-2">
                      <FormField label="Rent per person (₹ / month)" type="number" inputMode="numeric" min="500" step="500" placeholder="e.g. 18000" {...bind('rentPerPerson')} />
                      <FormField
                        label={
                          <>
                            Total rent for the flat <span className="font-normal text-navy-400">(optional)</span>
                          </>
                        }
                        type="number"
                        inputMode="numeric"
                        min="500"
                        step="500"
                        placeholder="e.g. 36000"
                        {...bind('totalRent')}
                      />
                    </div>
                  </Section>

                  <Section icon={Camera} title="Photos" subtitle="Listings with photos get far more attention.">
                    <TextAreaField
                      label={
                        <>
                          Photo links <span className="font-normal text-navy-400">(optional)</span>
                        </>
                      }
                      rows={3}
                      placeholder={'https://…\nhttps://…'}
                      hint={`Paste up to ${MAX_PHOTOS} https:// image links, one per line. The first one is the cover photo. Photo upload arrives in a later update.`}
                      {...bind('photos', 'propertyPhotos')}
                    />
                    {photoLinks.length > 0 && (
                      <ul className="grid grid-cols-3 gap-3 sm:grid-cols-5" aria-label="Photo previews">
                        {photoLinks.map((src, i) => (
                          <li key={`${src}-${i}`} className="relative">
                            <SafeImage src={src} alt={`Photo ${i + 1} preview`} className="aspect-[4/3] rounded-xl" />
                            {i === 0 && (
                              <span className="absolute top-1.5 left-1.5 rounded-full bg-white/95 px-2 py-0.5 text-[11px] font-semibold text-navy-900">
                                Cover
                              </span>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                  </Section>
                </>
              ) : (
                <>
                  <Section icon={MapPin} title="Where do you want to live?">
                    <div className="grid gap-5 sm:grid-cols-2">
                      <FormField label="City" list="listing-cities" placeholder="e.g. Pune" autoComplete="address-level2" {...bind('city')} />
                      <FormField
                        label={
                          <>
                            Preferred localities <span className="font-normal text-navy-400">(optional)</span>
                          </>
                        }
                        placeholder="e.g. Baner, Aundh, Wakad"
                        hint="Up to 5, separated by commas."
                        {...bind('preferredLocalities')}
                      />
                    </div>
                  </Section>

                  <Section icon={Home} title="What you’re looking for">
                    <div className="grid gap-5 sm:grid-cols-2">
                      <SelectField label="Type of place" options={ACCOMMODATION_TYPES} {...bind('accommodationType')} />
                      <FormField label="Move-in date" type="date" max={maxDate()} {...bind('moveInDate')} />
                    </div>
                  </Section>

                  <Section icon={Wallet} title="Monthly budget" subtitle="What you can pay per month for your share.">
                    <div className="grid gap-5 sm:grid-cols-2">
                      <FormField
                        label={
                          <>
                            Minimum (₹) <span className="font-normal text-navy-400">(optional)</span>
                          </>
                        }
                        type="number"
                        inputMode="numeric"
                        min="500"
                        step="500"
                        placeholder="e.g. 10000"
                        {...bind('budgetMin')}
                      />
                      <FormField label="Maximum (₹)" type="number" inputMode="numeric" min="500" step="500" placeholder="e.g. 18000" {...bind('budgetMax')} />
                    </div>
                  </Section>
                </>
              )}

              <datalist id="listing-cities">
                {CITIES.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>

              <Section icon={PenLine} title="Description">
                <TextAreaField
                  label={
                    <>
                      {isRoom ? 'About the place and the flatmates' : 'About what you’re looking for'}{' '}
                      <span className="font-normal text-navy-400">(optional)</span>
                    </>
                  }
                  maxLength={1000}
                  placeholder={
                    isRoom
                      ? 'What’s the flat like? Who lives there? Anything included in the rent?'
                      : 'Where do you work or study? What would make a flat feel like home?'
                  }
                  {...bind('description')}
                />
              </Section>

              <Section
                icon={Check}
                title={isRoom ? 'Who would fit in?' : 'Your lifestyle'}
                subtitle="Pre-filled from your profile. People can filter by these."
              >
                <div className="space-y-5">
                  {PREFERENCE_GROUPS.map((group) => (
                    <fieldset key={group.key}>
                      <legend className="mb-2.5 text-sm font-semibold text-navy-800">{group.label}</legend>
                      <div className="flex flex-wrap gap-2">
                        {group.options.map((o) => (
                          <PreferenceChip
                            key={o.id}
                            label={o.label}
                            selected={values.preferences.includes(o.id)}
                            onToggle={() => togglePreference(o.id)}
                          />
                        ))}
                      </div>
                    </fieldset>
                  ))}
                </div>
              </Section>
            </>
          )}

          {/* ── Sticky save bar ── */}
          <div className="fixed inset-x-0 bottom-0 z-40 border-t border-navy-100 bg-white/90 backdrop-blur-xl">
            <div className="container-page flex max-w-4xl items-center justify-end gap-2 py-3">
              <Button variant="outline" className="flex-1 sm:flex-none" onClick={() => navigate(-1)}>
                Cancel
              </Button>
              <Button type="submit" className="flex-1 sm:flex-none" disabled={saving || !values.listingType}>
                {saving ? (
                  <>
                    <Spinner /> Saving…
                  </>
                ) : isEdit ? (
                  'Save changes'
                ) : (
                  'Publish listing'
                )}
              </Button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

function FinishProfileFirst() {
  return (
    <Notice
      icon={UserRoundPen}
      title="Finish your profile first"
      text="Listings show your name, age and occupation, so add those to your profile before you post."
      action={<Button to="/profile/setup">Complete my profile</Button>}
    />
  );
}

function Notice({ icon: Icon = Home, title, text, action }) {
  return (
    <div className="container-page max-w-xl py-24 text-center">
      <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-coral-50 text-coral-600">
        <Icon className="size-7" aria-hidden />
      </span>
      <h1 className="mt-5 text-3xl font-bold">{title}</h1>
      <p className="mt-3 text-navy-500">{text}</p>
      <div className="mt-8 flex justify-center gap-3">
        {action ?? (
          <Button to="/listings/mine" variant="outline">
            Go to my listings
          </Button>
        )}
      </div>
    </div>
  );
}

import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Camera, Check, Lock, MapPin, Sparkles, UserRound } from 'lucide-react';
import FormField from '../components/FormField';
import FormAlert from '../components/FormAlert';
import Section from '../components/FormSection';
import PreferenceChip from '../components/PreferenceChip';
import SafeImage from '../components/SafeImage';
import Button from '../components/Button';
import Spinner from '../components/Spinner';
import useDocumentTitle from '../hooks/useDocumentTitle';
import usePhotoUpload from '../hooks/usePhotoUpload';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { updateMyProfile } from '../services/userService';
import { MAX_PHOTO_MB, validateProfile } from '../services/validation';
import { CITIES, PREFERENCE_GROUPS } from '../constants/preferences';
import { cn } from '../utils/format';

const GENDERS = ['Female', 'Male', 'Non-binary', 'Prefer not to say'];
const focusFirstInvalid = () => requestAnimationFrame(() => document.querySelector('[aria-invalid="true"]')?.focus());

const fromUser = (u) => ({
  profilePhoto: u.profilePhoto ?? '',
  name: u.name ?? '',
  age: u.age ?? '',
  gender: u.gender ?? '',
  occupation: u.occupation ?? '',
  phone: u.phone ?? '',
  bio: u.bio ?? '',
  city: u.city ?? '',
  locality: u.locality ?? '',
  preferences: u.preferences ?? [],
});

/**
 * Profile setup (first visit after sign-up) and profile editing share this form.
 * `mode` only changes the copy and where the user lands after saving.
 */
export default function ProfileForm({ mode = 'edit' }) {
  const isSetup = mode === 'setup';
  useDocumentTitle(isSetup ? 'Set up your profile' : 'Edit profile');
  const { user, setUser } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();

  const [values, setValues] = useState(() => fromUser(user));
  const [submitted, setSubmitted] = useState(false);
  const [serverErrors, setServerErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const errors = { ...serverErrors, ...(submitted ? validateProfile(values) : {}) };

  const set = (key, value) => {
    setFormError('');
    setServerErrors(({ [key]: _, ...rest }) => rest);
    setValues((v) => ({ ...v, [key]: value }));
  };
  const bind = (key) => ({ value: values[key], onChange: (e) => set(key, e.target.value), error: errors[key] });

  // The photo is uploaded as soon as it's picked; saving the form then stores its URL.
  const photo = usePhotoUpload({ onUploaded: ([url]) => set('profilePhoto', url), onError: setPhotoError });
  const photoMessage = photoError || errors.profilePhoto;

  const togglePreference = (id) =>
    set('preferences', values.preferences.includes(id) ? values.preferences.filter((p) => p !== id) : [...values.preferences, id]);

  const onSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;
    setSubmitted(true);
    if (Object.keys(validateProfile(values)).length) return focusFirstInvalid();

    setSaving(true);
    try {
      const updated = await updateMyProfile({ ...values, age: Number(values.age) });
      setUser(updated);
      notify(isSetup ? 'Profile created. Welcome to RoomMatch!' : 'Profile saved.');
      if (isSetup) navigate('/discover', { replace: true });
      else setSubmitted(false);
    } catch (err) {
      setServerErrors(err.fieldErrors ?? {});
      setFormError(err.message);
      focusFirstInvalid();
    } finally {
      setSaving(false);
    }
  };

  const bioLeft = 500 - values.bio.length;

  return (
    <div className="bg-navy-50/50">
      <div className="container-page max-w-4xl pt-8 pb-32 sm:pt-12">
        <header>
          {isSetup && (
            <p className="inline-flex items-center gap-2 rounded-full bg-coral-50 px-3 py-1 text-sm font-semibold text-coral-700">
              <Sparkles className="size-4" aria-hidden /> Welcome, {user.name.split(' ')[0]}!
            </p>
          )}
          <h1 className="mt-3 text-3xl font-bold sm:text-4xl">{isSetup ? 'Set up your profile' : 'Edit your profile'}</h1>
          <p className="mt-2 text-lg text-navy-500">
            {isSetup
              ? 'A complete profile gets better matches. This takes about two minutes.'
              : 'Keep your details up to date so the right people find you.'}
          </p>
        </header>

        <form onSubmit={onSubmit} noValidate className="mt-8 space-y-6">
          <FormAlert message={formError} />

          {/* ── Photo & basics ── */}
          <Section icon={UserRound} title="The basics">
            <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
              <div className="flex flex-col items-center gap-2 sm:w-40">
                <SafeImage
                  key={values.profilePhoto}
                  src={values.profilePhoto || undefined}
                  alt="Profile photo preview"
                  name={values.name || user.name}
                  className="size-28 rounded-3xl shadow-card"
                />
                <Button variant="outline" size="sm" className="mt-1" onClick={photo.pick} disabled={photo.uploading > 0}>
                  {photo.uploading ? (
                    <>
                      <Spinner className="size-4" /> Uploading…
                    </>
                  ) : (
                    <>
                      <Camera className="size-4" aria-hidden /> {values.profilePhoto ? 'Change photo' : 'Upload photo'}
                    </>
                  )}
                </Button>
                <input {...photo.inputProps} />
                {values.profilePhoto && !photo.uploading && (
                  <button
                    type="button"
                    onClick={() => {
                      setPhotoError('');
                      set('profilePhoto', '');
                    }}
                    className="cursor-pointer text-sm font-medium text-navy-500 transition-colors hover:text-coral-700"
                  >
                    Remove photo
                  </button>
                )}
                <p className={cn('text-center text-xs', photoMessage ? 'text-coral-700' : 'text-navy-400')} role={photoMessage ? 'alert' : undefined}>
                  {photoMessage || `JPG, PNG or WebP, up to ${MAX_PHOTO_MB} MB.`}
                </p>
              </div>
              <div className="grid flex-1 gap-5 sm:grid-cols-2">
                <FormField label="Full name" autoComplete="name" {...bind('name')} />
                <FormField label="Age" type="number" inputMode="numeric" min="18" max="99" {...bind('age')} />
                <div>
                  <label htmlFor="gender" className="mb-2 block text-sm font-semibold text-navy-800">
                    Gender <span className="font-normal text-navy-400">(optional)</span>
                  </label>
                  <select id="gender" className="input-base cursor-pointer" value={values.gender} onChange={(e) => set('gender', e.target.value)}>
                    <option value="">Not specified</option>
                    {GENDERS.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </div>
                <FormField label="Occupation" placeholder="e.g. Software Engineer, Student" autoComplete="organization-title" {...bind('occupation')} />
              </div>
            </div>
          </Section>

          {/* ── About ── */}
          <Section icon={Sparkles} title="About you">
            <div>
              <label htmlFor="bio" className="mb-2 block text-sm font-semibold text-navy-800">
                About me
              </label>
              <textarea
                id="bio"
                rows={5}
                maxLength={500}
                className={cn('input-base resize-y leading-relaxed', errors.bio && 'border-coral-600')}
                placeholder="What’s a typical day like? What makes a great roommate for you?"
                value={values.bio}
                onChange={(e) => set('bio', e.target.value)}
                aria-invalid={Boolean(errors.bio)}
                aria-describedby="bio-count"
              />
              <p id="bio-count" className={cn('mt-1.5 text-right text-sm', bioLeft < 50 ? 'text-coral-700' : 'text-navy-400')}>
                {errors.bio ?? `${bioLeft} characters left`}
              </p>
            </div>
            <FormField
              label="Phone number"
              type="tel"
              autoComplete="tel"
              placeholder="+91 98765 43210"
              {...bind('phone')}
              hint={
                <span className="inline-flex items-center gap-1.5">
                  <Lock className="size-3.5" aria-hidden /> Private. Never shown on your public profile.
                </span>
              }
            />
          </Section>

          {/* ── Location ── */}
          <Section icon={MapPin} title="Location">
            <div className="grid gap-5 sm:grid-cols-2">
              <FormField label="City" list="profile-cities" placeholder="e.g. Bengaluru" autoComplete="address-level2" {...bind('city')} />
              <datalist id="profile-cities">
                {CITIES.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
              <FormField label="Preferred locality" placeholder="e.g. Indiranagar" {...bind('locality')} />
            </div>
            <p className="text-sm text-navy-400">
              Budget, rent and move-in dates go on your room posts. You can create those next, and have both a “Have a Room” and a “Need a Room” post.
            </p>
          </Section>

          {/* ── Lifestyle ── */}
          <Section icon={Check} title="Lifestyle preferences" subtitle="Pick everything that describes you. You can choose several in each group.">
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

          {/* ── Sticky save bar ── */}
          <div className="fixed inset-x-0 bottom-0 z-40 border-t border-navy-100 bg-white/90 backdrop-blur-xl">
            <div className="container-page flex max-w-4xl items-center justify-between gap-4 py-3">
              <p className="hidden text-sm text-navy-500 sm:block">
                {values.preferences.length} lifestyle {values.preferences.length === 1 ? 'preference' : 'preferences'} selected
              </p>
              <div className="flex w-full gap-2 sm:w-auto">
                {!isSetup && (
                  <Button variant="outline" className="flex-1 sm:flex-none" onClick={() => navigate(-1)}>
                    Cancel
                  </Button>
                )}
                <Button type="submit" className="flex-1 sm:flex-none" disabled={saving || photo.uploading > 0}>
                  {saving ? (
                    <>
                      <Spinner /> Saving…
                    </>
                  ) : isSetup ? (
                    'Save and start browsing'
                  ) : (
                    'Save changes'
                  )}
                </Button>
              </div>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

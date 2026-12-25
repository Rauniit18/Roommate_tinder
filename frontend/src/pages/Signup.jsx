import { useState } from 'react';
import { Link } from 'react-router-dom';
import AuthShell from '../components/AuthShell';
import FormField from '../components/FormField';
import FormAlert from '../components/FormAlert';
import Button from '../components/Button';
import Spinner from '../components/Spinner';
import useDocumentTitle from '../hooks/useDocumentTitle';
import { useAuth } from '../context/AuthContext';
import { validateSignup } from '../services/validation';

const EMPTY = { name: '', email: '', password: '', confirmPassword: '' };
const focusFirstInvalid = () => requestAnimationFrame(() => document.querySelector('[aria-invalid="true"]')?.focus());

export default function Signup() {
  useDocumentTitle('Sign up');
  const { register } = useAuth();
  const [values, setValues] = useState(EMPTY);
  const [submitted, setSubmitted] = useState(false);
  const [serverErrors, setServerErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const errors = { ...serverErrors, ...(submitted ? validateSignup(values) : {}) };

  const bind = (key) => ({
    value: values[key],
    onChange: (e) => {
      setFormError('');
      setServerErrors(({ [key]: _, ...rest }) => rest);
      setValues((v) => ({ ...v, [key]: e.target.value }));
    },
    error: errors[key],
  });

  const onSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitted(true);
    if (Object.keys(validateSignup(values)).length) return focusFirstInvalid();

    setSubmitting(true);
    setFormError('');
    try {
      await register(values);
      // GuestOnlyRoute now redirects to /profile/setup.
    } catch (err) {
      setServerErrors(err.fieldErrors ?? {});
      if (!Object.keys(err.fieldErrors ?? {}).length) setFormError(err.message);
      focusFirstInvalid();
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Create your account"
      subtitle="Join RoomMatch and start finding roommates who fit your life."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-coral-700 hover:underline">
            Log in
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate className="space-y-5">
        <FormAlert message={formError} />
        <FormField label="Full name" autoComplete="name" placeholder="Ananya Rao" {...bind('name')} />
        <FormField label="Email" type="email" autoComplete="email" placeholder="you@example.com" {...bind('email')} />
        <FormField
          label="Password"
          type="password"
          autoComplete="new-password"
          hint="At least 8 characters, with a letter and a number."
          {...bind('password')}
        />
        <FormField label="Confirm password" type="password" autoComplete="new-password" {...bind('confirmPassword')} />

        <Button type="submit" size="lg" className="w-full" disabled={submitting}>
          {submitting ? (
            <>
              <Spinner /> Creating account…
            </>
          ) : (
            'Create account'
          )}
        </Button>
        <p className="text-center text-xs text-navy-400">Your password is encrypted and never stored in plain text.</p>
      </form>
    </AuthShell>
  );
}

import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import AuthShell from '../components/AuthShell';
import FormField from '../components/FormField';
import FormAlert from '../components/FormAlert';
import Button from '../components/Button';
import Spinner from '../components/Spinner';
import useDocumentTitle from '../hooks/useDocumentTitle';
import { useAuth } from '../context/AuthContext';
import { validateLogin } from '../services/validation';

const focusFirstInvalid = () => requestAnimationFrame(() => document.querySelector('[aria-invalid="true"]')?.focus());

export default function Login() {
  useDocumentTitle('Log in');
  const { login } = useAuth();
  const location = useLocation();
  const [values, setValues] = useState({ email: '', password: '' });
  const [submitted, setSubmitted] = useState(false);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const errors = submitted ? validateLogin(values) : {};
  const cameFromProtectedPage = Boolean(location.state?.from);

  const bind = (key) => ({
    value: values[key],
    onChange: (e) => {
      setFormError('');
      setValues((v) => ({ ...v, [key]: e.target.value }));
    },
    error: errors[key],
  });

  const onSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitted(true);
    if (Object.keys(validateLogin(values)).length) return focusFirstInvalid();

    setSubmitting(true);
    setFormError('');
    try {
      await login(values);
      // GuestOnlyRoute redirects back to where the user came from.
    } catch (err) {
      setFormError(err.message);
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Welcome back"
      subtitle={cameFromProtectedPage ? 'Please log in to continue.' : 'Log in to see your matches and messages.'}
      footer={
        <>
          New to RoomMatch?{' '}
          <Link to="/signup" className="font-semibold text-coral-700 hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate className="space-y-5">
        <FormAlert message={formError} />
        <FormField label="Email" type="email" autoComplete="email" placeholder="you@example.com" {...bind('email')} />
        <FormField label="Password" type="password" autoComplete="current-password" {...bind('password')} />

        <Button type="submit" size="lg" className="w-full" disabled={submitting}>
          {submitting ? (
            <>
              <Spinner /> Logging in…
            </>
          ) : (
            'Log in'
          )}
        </Button>
      </form>
    </AuthShell>
  );
}

import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Spinner from './Spinner';

/** Renders child routes only for logged-in users; otherwise sends them to /login and back afterwards. */
export function ProtectedRoute() {
  const { user, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) return <PageLoader />;
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  return <Outlet />;
}

/**
 * For /login and /signup. Once a user is logged in (including right after they
 * submit the form) this is the single place that decides where they go next:
 * unfinished profile → setup; otherwise back to the page that asked them to log in.
 */
export function GuestOnlyRoute() {
  const { user, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) return <PageLoader />;
  if (user) {
    const from = location.state?.from;
    const back = from ? `${from.pathname}${from.search ?? ''}` : '/discover';
    return <Navigate to={user.profileCompleted ? back : '/profile/setup'} replace />;
  }
  return <Outlet />;
}

function PageLoader() {
  return (
    <div className="grid min-h-[60dvh] place-items-center" role="status" aria-label="Loading">
      <Spinner className="size-8 text-coral-600" />
    </div>
  );
}

import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { LayoutList, LogOut, Menu, Plus, UserRoundPen, X } from 'lucide-react';
import Logo from './Logo';
import Button from './Button';
import UserMenu from './UserMenu';
import { useAuth } from '../context/AuthContext';
import { useLikes } from '../context/LikesContext';
import { useToast } from '../context/ToastContext';
import { cn } from '../utils/format';

const LINKS = [
  { to: '/', label: 'Home', end: true },
  { to: '/discover', label: 'Find Roommates' },
  { to: '/#how-it-works', label: 'How It Works', hash: true },
];

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { user, isLoading, logout } = useAuth();
  const { unreadCount, receivedCount } = useLikes();
  const inboxBadge = unreadCount + receivedCount;
  const links = user ? [...LINKS.slice(0, 2), { to: '/matches', label: 'Matches', badge: inboxBadge }, LINKS[2]] : LINKS;
  const { notify } = useToast();

  const handleMobileLogout = async () => {
    setOpen(false);
    await logout();
    notify('You’ve been logged out.', { tone: 'info' });
    navigate('/');
  };

  // Close the mobile menu whenever the route changes.
  useEffect(() => setOpen(false), [location.pathname, location.hash]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const linkClass = (active) =>
    cn(
      'relative rounded-full px-4 py-2 text-[15px] font-medium transition-colors duration-200',
      active ? 'text-navy-900' : 'text-navy-500 hover:text-navy-900',
    );

  const renderLink = (link, mobile = false) => {
    if (link.hash) {
      const active = location.pathname === '/' && location.hash === '#how-it-works';
      return (
        <Link key={link.to} to={link.to} className={mobile ? mobileClass(active) : linkClass(active)}>
          {link.label}
        </Link>
      );
    }
    return (
      <NavLink
        key={link.to}
        to={link.to}
        end={link.end}
        className={({ isActive }) => {
          const active = isActive && !(link.end && location.hash);
          return mobile ? mobileClass(active) : linkClass(active);
        }}
      >
        {link.label}
        {link.badge > 0 && (
          <span className="ml-1.5 inline-grid min-w-5 place-items-center rounded-full bg-coral-600 px-1.5 text-xs leading-5 font-semibold text-white">
            <span className="sr-only">, {link.badge} new</span>
            <span aria-hidden>{link.badge}</span>
          </span>
        )}
      </NavLink>
    );
  };

  return (
    <header
      className={cn(
        'sticky top-0 z-50 transition-[background-color,box-shadow,border-color] duration-300',
        scrolled || open ? 'border-b border-navy-100/80 bg-white/85 backdrop-blur-xl' : 'border-b border-transparent bg-white/0',
      )}
    >
      <nav className="container-page flex h-18 items-center justify-between gap-4" aria-label="Main">
        <Logo />

        <div className="hidden items-center gap-1 md:flex">{links.map((l) => renderLink(l))}</div>

        <div className="hidden min-w-44 items-center justify-end gap-2 md:flex">
          {isLoading ? null : user ? (
            <>
              <Button to="/listings/new" variant="outline" size="sm" className="hidden lg:inline-flex">
                <Plus className="size-4" aria-hidden /> Post a listing
              </Button>
              <UserMenu />
            </>
          ) : (
            <>
              <Button to="/login" variant="ghost">
                Log in
              </Button>
              <Button to="/signup">Sign up</Button>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="relative grid size-11 cursor-pointer place-items-center rounded-full text-navy-900 transition-colors hover:bg-navy-50 md:hidden"
          aria-expanded={open}
          aria-controls="mobile-menu"
          aria-label={open ? 'Close menu' : 'Open menu'}
        >
          {open ? <X className="size-6" aria-hidden /> : <Menu className="size-6" aria-hidden />}
          {!open && inboxBadge > 0 && <span className="absolute top-2 right-2 size-2.5 rounded-full bg-coral-600 ring-2 ring-white" aria-hidden />}
        </button>
      </nav>

      {open && (
        <div id="mobile-menu" className="border-t border-navy-100 bg-white md:hidden">
          <div className="container-page flex flex-col gap-1 py-4">
            {links.map((l) => renderLink(l, true))}
            {user ? (
              <div className="mt-3 border-t border-navy-100 pt-3">
                <p className="px-4 pb-2 text-sm text-navy-400">
                  Signed in as <span className="font-semibold text-navy-700">{user.name}</span>
                </p>
                <Link to="/listings/new" className={mobileClass(location.pathname === '/listings/new')}>
                  <Plus className="mr-3 size-5 text-navy-400" aria-hidden /> Post a listing
                </Link>
                <Link to="/listings/mine" className={mobileClass(location.pathname === '/listings/mine')}>
                  <LayoutList className="mr-3 size-5 text-navy-400" aria-hidden /> My listings
                </Link>
                <Link to="/profile/edit" className={mobileClass(location.pathname === '/profile/edit')}>
                  <UserRoundPen className="mr-3 size-5 text-navy-400" aria-hidden /> Edit profile
                </Link>
                <button type="button" onClick={handleMobileLogout} className={mobileClass(false) + ' w-full cursor-pointer'}>
                  <LogOut className="mr-3 size-5 text-navy-400" aria-hidden /> Log out
                </button>
              </div>
            ) : (
              !isLoading && (
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <Button to="/login" variant="outline">
                    Log in
                  </Button>
                  <Button to="/signup">Sign up</Button>
                </div>
              )
            )}
          </div>
        </div>
      )}
    </header>
  );
}

const mobileClass = (active) =>
  cn(
    'flex h-12 items-center rounded-xl px-4 text-base font-medium transition-colors',
    active ? 'bg-coral-50 text-coral-700' : 'text-navy-700 hover:bg-navy-50',
  );

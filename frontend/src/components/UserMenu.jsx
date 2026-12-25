import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronDown, LayoutList, LogOut, MessageCircle, Plus, UserRoundPen } from 'lucide-react';
import SafeImage from './SafeImage';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { cn, firstName } from '../utils/format';

/** Avatar dropdown shown in the navbar when logged in. */
export default function UserMenu() {
  const { user, logout } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const handleLogout = async () => {
    setOpen(false);
    await logout();
    notify('You’ve been logged out.', { tone: 'info' });
    navigate('/');
  };

  const item = 'flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-xl px-3 text-left text-[15px] text-navy-700 transition-colors hover:bg-navy-50 hover:text-navy-900';

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="flex cursor-pointer items-center gap-2 rounded-full border border-navy-100 bg-white py-1 pr-3 pl-1 transition-colors hover:border-navy-200"
      >
        <SafeImage src={user.profilePhoto} alt="" name={user.name} className="size-9 rounded-full" />
        <span className="max-w-28 truncate text-sm font-semibold text-navy-800">{firstName(user.name)}</span>
        <ChevronDown className={cn('size-4 text-navy-400 transition-transform duration-200', open && 'rotate-180')} aria-hidden />
      </button>

      {open && (
        <div role="menu" className="absolute right-0 mt-2 w-60 rounded-2xl border border-navy-100 bg-white p-2 shadow-card-hover motion-safe:animate-[toast-in_180ms_var(--ease-out-soft)]">
          <div className="border-b border-navy-100 px-3 pt-1 pb-3">
            <p className="truncate font-semibold text-navy-900">{user.name}</p>
            <p className="truncate text-sm text-navy-400">{user.email}</p>
          </div>
          <div className="pt-2">
            <Link to="/matches" role="menuitem" className={item} onClick={() => setOpen(false)}>
              <MessageCircle className="size-4.5 text-navy-400" aria-hidden /> Matches & messages
            </Link>
            <Link to="/listings/new" role="menuitem" className={item} onClick={() => setOpen(false)}>
              <Plus className="size-4.5 text-navy-400" aria-hidden /> Post a listing
            </Link>
            <Link to="/listings/mine" role="menuitem" className={item} onClick={() => setOpen(false)}>
              <LayoutList className="size-4.5 text-navy-400" aria-hidden /> My listings
            </Link>
            <Link to="/profile/edit" role="menuitem" className={item} onClick={() => setOpen(false)}>
              <UserRoundPen className="size-4.5 text-navy-400" aria-hidden /> Edit profile
            </Link>
            <button type="button" role="menuitem" className={item} onClick={handleLogout}>
              <LogOut className="size-4.5 text-navy-400" aria-hidden /> Log out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

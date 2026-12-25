import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Heart, MessageCircle } from 'lucide-react';
import SafeImage from './SafeImage';
import Button from './Button';
import { firstName } from '../utils/format';

/** "It's a match!" dialog shown right after a like turns mutual. */
export default function MatchModal({ match, me, onClose }) {
  const navigate = useNavigate();
  const primary = useRef(null);
  const name = firstName(match.user.name);

  useEffect(() => {
    const previous = document.activeElement;
    primary.current?.focus();
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
      previous?.focus?.();
    };
  }, [onClose]);

  const openChat = () => {
    onClose();
    navigate(`/matches/${match.conversationId}`);
  };

  return (
    <div className="fixed inset-0 z-[70] grid place-items-center p-4" role="dialog" aria-modal="true" aria-labelledby="match-title">
      <button type="button" className="absolute inset-0 cursor-default bg-navy-950/60 backdrop-blur-sm" onClick={onClose} aria-label="Close" tabIndex={-1} />
      <div className="relative w-full max-w-md overflow-hidden rounded-[28px] bg-white p-8 text-center shadow-card-hover motion-safe:animate-[toast-in_320ms_var(--ease-out-soft)]">
        <div aria-hidden className="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-coral-100/80 to-transparent" />
        <div className="relative flex items-center justify-center">
          <SafeImage src={me?.profilePhoto} alt="" name={me?.name} className="size-24 -rotate-6 rounded-3xl shadow-card ring-4 ring-white" />
          <span className="z-10 -mx-3 grid size-12 place-items-center rounded-full bg-coral-600 text-white shadow-glow ring-4 ring-white">
            <Heart className="size-5 fill-current" aria-hidden />
          </span>
          <SafeImage src={match.user.profilePhoto} alt="" name={match.user.name} className="size-24 rotate-6 rounded-3xl shadow-card ring-4 ring-white" />
        </div>
        <h2 id="match-title" className="relative mt-6 text-3xl font-extrabold">
          It’s a <span className="text-gradient">match!</span>
        </h2>
        <p className="relative mt-2 text-navy-500">
          You and {name} like each other. Say hi, ask about the place and plan a visit.
        </p>
        <div className="relative mt-7 grid gap-2">
          <Button ref={primary} size="lg" onClick={openChat}>
            <MessageCircle className="size-5" aria-hidden /> Message {name}
          </Button>
          <Button variant="ghost" onClick={onClose}>
            Keep browsing
          </Button>
        </div>
      </div>
    </div>
  );
}

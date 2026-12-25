import { Link } from 'react-router-dom';
import { Heart, MessageCircle } from 'lucide-react';
import { useLikes } from '../context/LikesContext';
import { cn, firstName } from '../utils/format';

/**
 * Like / unlike the person behind a listing. Once you've matched, it becomes a
 * shortcut to your chat with them.
 */
export default function LikeButton({ listing, size = 'md', withLabel = false, className }) {
  const { isLiked, toggleLike, matchFor } = useLikes();
  const personId = listing.user.id;
  const liked = isLiked(personId);
  const match = matchFor(personId);
  const name = firstName(listing.user.name);

  const base = cn(
    'group/like inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full font-semibold',
    'transition-[background-color,color,transform,box-shadow] duration-200 active:scale-90',
    size === 'lg' ? 'h-13 min-w-13 px-4' : 'size-11',
    withLabel && 'px-6',
  );

  if (match?.conversationId) {
    return (
      <Link
        to={`/matches/${match.conversationId}`}
        aria-label={`You matched with ${name}. Open chat`}
        className={cn(base, 'bg-navy-900 text-white hover:bg-navy-800', className)}
      >
        <MessageCircle className="size-5" strokeWidth={2.2} aria-hidden />
        {withLabel && <span>Message {name}</span>}
      </Link>
    );
  }

  return (
    <button
      type="button"
      onClick={() => toggleLike(listing)}
      aria-pressed={liked}
      aria-label={liked ? `Unlike ${name}` : `Like ${name}`}
      className={cn(
        base,
        liked
          ? 'bg-coral-600 text-white shadow-glow'
          : 'bg-coral-50 text-coral-600 hover:bg-coral-600 hover:text-white hover:shadow-glow',
        className,
      )}
    >
      <Heart
        className={cn('size-5 transition-transform duration-300', liked ? 'scale-110 fill-current' : 'group-hover/like:scale-110')}
        strokeWidth={2.2}
        aria-hidden
      />
      {withLabel && <span>{liked ? 'Liked' : 'Like'}</span>}
    </button>
  );
}

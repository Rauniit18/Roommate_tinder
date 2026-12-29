import { useEffect, useState } from 'react';
import {
  ArrowRight,
  DoorOpen,
  Filter,
  HeartHandshake,
  Home as HomeIcon,
  KeyRound,
  Lock,
  MessageCircle,
  Search,
  SlidersHorizontal,
  Sparkles,
  UserRound,
} from 'lucide-react';
import Button from '../components/Button';
import CategoryCard from '../components/CategoryCard';
import ListingCard, { ListingCardSkeleton } from '../components/ListingCard';
import SectionHeading from '../components/SectionHeading';
import SwipeDeck from '../components/SwipeDeck';
import useDocumentTitle from '../hooks/useDocumentTitle';
import { useAuth } from '../context/AuthContext';
import { getFeaturedListings, getListings } from '../services/listingService';

export default function Home() {
  useDocumentTitle();
  const { user, isLoading: authLoading } = useAuth();
  const userId = user?.id;
  const [deck, setDeck] = useState(null);
  const [rooms, setRooms] = useState(null);
  const [seekers, setSeekers] = useState(null);
  const [counts, setCounts] = useState({ HAVE_ROOM: 0, NEED_ROOM: 0 });

  // Results depend on who is logged in (own listings, passes, likes are hidden), so wait for
  // the session check and load again after logging in or out.
  useEffect(() => {
    if (authLoading) return undefined;
    let active = true;
    Promise.all([
      getListings({ limit: 8, sort: 'newest', exclude: 'answered' }),
      getFeaturedListings('HAVE_ROOM', 3),
      getFeaturedListings('NEED_ROOM', 3),
      getListings({ type: 'HAVE_ROOM', limit: 1 }),
      getListings({ type: 'NEED_ROOM', limit: 1 }),
    ])
      .then(([all, haveRoom, needRoom, haveCount, needCount]) => {
        if (!active) return;
        setDeck(all.items);
        setRooms(haveRoom);
        setSeekers(needRoom);
        setCounts({ HAVE_ROOM: haveCount.total, NEED_ROOM: needCount.total });
      })
      .catch(() => {
        if (!active) return;
        setDeck([]);
        setRooms([]);
        setSeekers([]);
      });
    return () => {
      active = false;
    };
  }, [authLoading, userId]);

  return (
    <>
      <Hero deck={deck && deck.filter((l) => l.user.id !== userId)} counts={counts} loggedIn={Boolean(user)} />
      <FeaturedRow
        eyebrow="I need a room"
        title="Rooms available now"
        subtitle="Hosts with a spare room, looking for the right person to share it with."
        listings={rooms}
        to="/discover?type=HAVE_ROOM"
        cta="Browse all rooms"
        emptyText="No rooms listed yet. Have a spare room? Be the first to post it."
        postTo="/listings/new?type=HAVE_ROOM"
      />
      <FeaturedRow
        eyebrow="I have a room"
        title="People looking for a room"
        subtitle="Renters searching for a home and a compatible roommate to share it with."
        listings={seekers}
        to="/discover?type=NEED_ROOM"
        cta="Browse all seekers"
        emptyText="Nobody has posted that they need a room yet. Looking for one? Post what you need."
        postTo="/listings/new?type=NEED_ROOM"
        tinted
      />
      <HowItWorks />
      <Benefits />
      <FinalCta />
    </>
  );
}

/* ───────────────────────── Hero ───────────────────────── */

function Hero({ deck, counts, loggedIn }) {
  return (
    <section className="relative isolate overflow-hidden">
      {/* Background: soft coral glow + faint dot grid */}
      <div aria-hidden className="absolute inset-0 -z-10">
        <div className="absolute -top-40 right-[-10%] size-[640px] rounded-full bg-coral-100/70 blur-3xl" />
        <div className="absolute top-1/2 -left-40 size-[420px] rounded-full bg-navy-50 blur-3xl" />
        <div className="absolute inset-0 bg-[radial-gradient(rgb(11_21_48/0.07)_1px,transparent_1px)] [mask-image:linear-gradient(to_bottom,black,transparent_85%)] [background-size:22px_22px]" />
      </div>

      <div className="container-page grid items-center gap-14 pt-10 pb-20 lg:grid-cols-[1.15fr_0.85fr] lg:gap-10 lg:pt-16 lg:pb-28">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full border border-coral-200 bg-white/80 px-3.5 py-1.5 text-sm font-medium text-coral-700 shadow-sm backdrop-blur">
            <Sparkles className="size-4" aria-hidden />
            Roommate matching, built around lifestyle
          </p>

          <h1 className="mt-6 text-5xl leading-[1.05] font-extrabold sm:text-6xl lg:text-7xl">
            Find Your <span className="text-gradient">Perfect Roommate.</span>
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-navy-500 sm:text-xl">
            More than just sharing a room. Find someone who matches your lifestyle.
          </p>

          <div className="mt-10 grid gap-4 sm:grid-cols-2">
            <CategoryCard
              dark
              to="/discover?type=NEED_ROOM"
              icon={KeyRound}
              title="I Have a Room"
              subtitle="Find someone to share your space."
              cta="Find a Roommate"
              stat={counts.NEED_ROOM ? `${counts.NEED_ROOM} ${counts.NEED_ROOM === 1 ? 'person' : 'people'} looking` : null}
            />
            <CategoryCard
              to="/discover?type=HAVE_ROOM"
              icon={DoorOpen}
              title="I Need a Room"
              subtitle="Find a room or someone to share one with."
              cta="Find a Room"
              stat={counts.HAVE_ROOM ? `${counts.HAVE_ROOM} ${counts.HAVE_ROOM === 1 ? 'room' : 'rooms'} listed` : null}
            />
          </div>
        </div>

        <div className="relative">
          {deck === null ? (
            <div className="mx-auto aspect-[3/4] w-full max-w-[340px] animate-pulse rounded-[28px] bg-navy-50" aria-hidden />
          ) : deck.length || loggedIn ? (
            <SwipeDeck listings={deck} />
          ) : (
            <div className="mx-auto flex aspect-[3/4] w-full max-w-[340px] flex-col items-center justify-center rounded-[28px] border border-dashed border-navy-200 bg-white/70 p-8 text-center backdrop-blur">
              <span className="grid size-14 place-items-center rounded-2xl bg-coral-50 text-coral-600">
                <HomeIcon className="size-7" aria-hidden />
              </span>
              <p className="mt-5 font-heading text-xl font-semibold text-navy-900">Be one of the first</p>
              <p className="mt-2 text-sm text-navy-500">RoomMatch is brand new. Post your room, or the room you need, and people will find you here.</p>
              <Button to="/listings/new" className="mt-6">
                Post a listing
              </Button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

/* ───────────────────── Featured listings ───────────────────── */

function FeaturedRow({ eyebrow, title, subtitle, listings, to, cta, emptyText, postTo, tinted = false }) {
  return (
    <section className={tinted ? 'bg-navy-50/60 py-20 sm:py-24' : 'py-20 sm:py-24'}>
      <div className="container-page">
        <SectionHeading
          eyebrow={eyebrow}
          title={title}
          subtitle={subtitle}
          action={
            <Button to={to} variant="outline">
              {cta} <ArrowRight className="size-4" aria-hidden />
            </Button>
          }
        />
        {listings && listings.length === 0 ? (
          <div className="mt-10 flex flex-col items-center gap-4 rounded-3xl border border-dashed border-navy-200 bg-white/60 px-6 py-12 text-center sm:flex-row sm:justify-between sm:text-left">
            <p className="max-w-lg text-navy-600">{emptyText}</p>
            <Button to={postTo}>Post a listing</Button>
          </div>
        ) : (
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {listings
              ? listings.map((l) => <ListingCard key={l.id} listing={l} />)
              : Array.from({ length: 3 }, (_, i) => <ListingCardSkeleton key={i} />)}
          </div>
        )}
      </div>
    </section>
  );
}

/* ───────────────────────── How it works ───────────────────────── */

const STEPS = [
  { icon: UserRound, title: 'Create your profile', text: 'Tell us your budget, preferred area and lifestyle: sleep schedule, cleanliness, food, pets and more.' },
  { icon: SlidersHorizontal, title: 'Discover & filter', text: 'Browse rooms or people by city, locality, budget, move-in date and the habits that matter to you.' },
  { icon: HeartHandshake, title: 'Like & match', text: 'Like the profiles you click with. When they like you back, it’s a match. No awkward cold messages.' },
  { icon: MessageCircle, title: 'Chat & move in', text: 'Matched? Chat in real time, plan a visit and settle the details before you share the keys.' },
];

function HowItWorks() {
  return (
    <section id="how-it-works" className="scroll-mt-20 py-20 sm:py-28">
      <div className="container-page">
        <SectionHeading
          align="center"
          eyebrow="How it works"
          title="From first swipe to shared keys"
          subtitle="Four simple steps to a roommate you’ll actually enjoy living with."
        />
        <ol className="mt-14 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          {STEPS.map(({ icon: Icon, title, text }, i) => (
            <li
              key={title}
              className="group relative rounded-3xl border border-navy-100 bg-white p-6 shadow-card transition-[transform,box-shadow] duration-300 hover:-translate-y-1 hover:shadow-card-hover"
            >
              <div className="flex items-center justify-between">
                <span className="grid size-12 place-items-center rounded-2xl bg-coral-50 text-coral-600 transition-colors duration-300 group-hover:bg-coral-600 group-hover:text-white">
                  <Icon className="size-6" aria-hidden />
                </span>
                <span className="font-heading text-4xl font-bold text-navy-100" aria-hidden>
                  0{i + 1}
                </span>
              </div>
              <h3 className="mt-6 text-xl font-semibold">{title}</h3>
              <p className="mt-2 leading-relaxed text-navy-500">{text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* ───────────────────────── Benefits ───────────────────────── */

function Benefits() {
  return (
    <section id="why-roommatch" className="scroll-mt-20 bg-navy-50/60 py-20 sm:py-28">
      <div className="container-page">
        <SectionHeading
          eyebrow="Why RoomMatch"
          title="Built for living well together"
          subtitle="Rent and location get you a room. Compatible habits get you a home."
        />

        <div className="mt-12 grid gap-5 lg:grid-cols-3 lg:grid-rows-2">
          {/* Feature tile */}
          <div className="relative overflow-hidden rounded-3xl bg-navy-900 p-8 text-white lg:row-span-2">
            <div aria-hidden className="absolute -right-20 -bottom-20 size-72 rounded-full bg-coral-500/30 blur-3xl" />
            <span className="relative grid size-12 place-items-center rounded-2xl bg-white/10 text-coral-400">
              <Sparkles className="size-6" aria-hidden />
            </span>
            <h3 className="relative mt-6 text-2xl font-bold text-white">Lifestyle-first matching</h3>
            <p className="relative mt-3 leading-relaxed text-navy-200">
              Choose from 25 lifestyle preferences across seven categories, and filter for the ones that matter. Early
              sleeper or night owl, vegetarian kitchen or anything goes, there’s a match for you.
            </p>
            <div className="relative mt-8 flex flex-wrap gap-2">
              {['Non-smoker', 'Night owl', 'Very clean', 'Pet friendly', 'Vegetarian', 'Work from home', 'Quiet environment'].map(
                (label) => (
                  <span key={label} className="rounded-full bg-white/10 px-3 py-1.5 text-sm text-white">
                    {label}
                  </span>
                ),
              )}
            </div>
          </div>

          <BenefitTile icon={Filter} title="Search that respects your budget">
            Filter by city, locality, rent or budget range and move-in date, so you only see options that work.
          </BenefitTile>
          <BenefitTile icon={HeartHandshake} title="Mutual matches only">
            Messaging unlocks only when both people like each other. Every conversation starts with shared interest.
          </BenefitTile>
          <BenefitTile icon={Lock} title="Private by default">
            Your phone number and email are never shown on your public profile. You decide what to share and when.
          </BenefitTile>
          <BenefitTile icon={HomeIcon} title="Two sides, one place">
            Have a spare room or need one? List either way and meet people on the other side of the search.
          </BenefitTile>
        </div>
      </div>
    </section>
  );
}

function BenefitTile({ icon: Icon, title, children }) {
  return (
    <div className="rounded-3xl border border-navy-100 bg-white p-7 shadow-card transition-[transform,box-shadow] duration-300 hover:-translate-y-1 hover:shadow-card-hover">
      <span className="grid size-11 place-items-center rounded-xl bg-coral-50 text-coral-600">
        <Icon className="size-5" aria-hidden />
      </span>
      <h3 className="mt-5 text-lg font-semibold">{title}</h3>
      <p className="mt-2 leading-relaxed text-navy-500">{children}</p>
    </div>
  );
}

/* ───────────────────────── Final CTA ───────────────────────── */

function FinalCta() {
  return (
    <section className="py-20 sm:py-24">
      <div className="container-page">
        <div className="relative overflow-hidden rounded-[32px] bg-gradient-to-br from-coral-600 to-pink-accent px-6 py-14 text-center sm:px-12 sm:py-20">
          <div aria-hidden className="absolute -top-24 -left-24 size-72 rounded-full bg-white/15 blur-3xl" />
          <div aria-hidden className="absolute -right-16 -bottom-28 size-80 rounded-full bg-navy-900/25 blur-3xl" />
          <h2 className="relative mx-auto max-w-2xl text-3xl font-bold text-white sm:text-5xl">
            Your next home starts with the right person.
          </h2>
          <p className="relative mx-auto mt-4 max-w-xl text-lg text-white/90">
            Create your profile in minutes and start discovering roommates who fit your life.
          </p>
          <div className="relative mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Button to="/signup" variant="light" size="lg">
              Create your profile
            </Button>
            <Button to="/discover" variant="dark" size="lg">
              <Search className="size-5" aria-hidden /> Start browsing
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}

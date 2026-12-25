import { Link } from 'react-router-dom';
import Logo from './Logo';

const COLUMNS = [
  {
    title: 'Discover',
    links: [
      { to: '/discover?type=HAVE_ROOM', label: 'Rooms available' },
      { to: '/discover?type=NEED_ROOM', label: 'People looking' },
      { to: '/discover?type=HAVE_ROOM&city=Bengaluru', label: 'Bengaluru' },
      { to: '/discover?type=HAVE_ROOM&city=Mumbai', label: 'Mumbai' },
      { to: '/discover?type=HAVE_ROOM&city=Pune', label: 'Pune' },
    ],
  },
  {
    title: 'RoomMatch',
    links: [
      { to: '/#how-it-works', label: 'How it works' },
      { to: '/#why-roommatch', label: 'Why RoomMatch' },
      { to: '/signup', label: 'Create an account' },
      { to: '/login', label: 'Log in' },
    ],
  },
];

export default function Footer() {
  return (
    <footer className="bg-navy-950 text-navy-200">
      <div className="container-page grid gap-12 py-16 md:grid-cols-[1.4fr_1fr_1fr]">
        <div className="max-w-sm space-y-4">
          <Logo light />
          <p className="leading-relaxed text-navy-300">
            More than just sharing a room. RoomMatch pairs people by location, budget and lifestyle, so home feels like home from day one.
          </p>
        </div>

        {COLUMNS.map((col) => (
          <div key={col.title}>
            <h2 className="mb-4 font-heading text-sm font-semibold tracking-wide text-white uppercase">{col.title}</h2>
            <ul className="space-y-1">
              {col.links.map((link) => (
                <li key={link.label}>
                  <Link to={link.to} className="inline-flex min-h-9 items-center text-navy-300 transition-colors hover:text-white">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="border-t border-white/10">
        <div className="container-page flex flex-col gap-2 py-6 text-sm text-navy-400 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} RoomMatch. All rights reserved.</p>
          <p>Your phone number and email are never shown publicly.</p>
        </div>
      </div>
    </footer>
  );
}

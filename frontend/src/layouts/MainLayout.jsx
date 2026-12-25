import { Outlet, useLocation } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import useScrollRestoration from '../hooks/useScrollRestoration';

export default function MainLayout() {
  useScrollRestoration();
  // The inbox/chat is a full-height, app-like screen without the marketing footer.
  const appScreen = useLocation().pathname.startsWith('/matches');

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[70] focus:rounded-full focus:bg-navy-900 focus:px-4 focus:py-2 focus:text-white"
      >
        Skip to content
      </a>
      <Navbar />
      <main id="main" className="flex-1">
        <Outlet />
      </main>
      {!appScreen && <Footer />}
    </div>
  );
}

import { HeartHandshake, Lock, SlidersHorizontal } from 'lucide-react';
import Logo from './Logo';

/** Split-screen frame shared by the Login and Sign Up pages. */
export default function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="grid min-h-[calc(100dvh-4.5rem)] lg:grid-cols-2">
      <div className="flex items-center justify-center px-4 py-12 sm:px-6">
        <div className="w-full max-w-md">
          <h1 className="text-3xl font-bold sm:text-4xl">{title}</h1>
          <p className="mt-2 text-navy-500">{subtitle}</p>
          <div className="mt-8">{children}</div>
          {footer && <div className="mt-8 text-center text-sm text-navy-500">{footer}</div>}
        </div>
      </div>

      <div className="relative hidden overflow-hidden bg-navy-900 lg:block">
        <div aria-hidden className="absolute -top-32 -right-32 size-[480px] rounded-full bg-coral-500/30 blur-3xl" />
        <div aria-hidden className="absolute -bottom-40 -left-20 size-[420px] rounded-full bg-pink-accent/20 blur-3xl" />
        <div className="relative flex h-full flex-col justify-between p-12 xl:p-16">
          <Logo light />
          <div>
            <h2 className="max-w-md text-4xl leading-tight font-bold text-white">
              Home is better with the <span className="text-coral-400">right person.</span>
            </h2>
            <ul className="mt-10 space-y-5">
              {[
                { icon: SlidersHorizontal, text: 'Match on budget, location and 25 lifestyle preferences' },
                { icon: HeartHandshake, text: 'Chat only after you both like each other' },
                { icon: Lock, text: 'Your phone and email are never public' },
              ].map(({ icon: Icon, text }) => (
                <li key={text} className="flex items-center gap-4 text-navy-100">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/10 text-coral-400">
                    <Icon className="size-5" aria-hidden />
                  </span>
                  {text}
                </li>
              ))}
            </ul>
          </div>
          <p className="text-sm text-navy-400">Free to create a profile. No spam, ever.</p>
        </div>
      </div>
    </div>
  );
}

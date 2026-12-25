const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });

export const formatCurrency = (value) => inr.format(value ?? 0);

/** Compact form for tight spaces: ₹26k */
export const formatCurrencyShort = (value) => {
  if (value >= 100000) return `₹${(value / 100000).toFixed(value % 100000 ? 1 : 0)}L`;
  if (value >= 1000) return `₹${Math.round(value / 1000)}k`;
  return `₹${value}`;
};

export const formatDate = (iso, opts = { day: 'numeric', month: 'short', year: 'numeric' }) =>
  new Date(iso).toLocaleDateString('en-IN', opts);

/** "Available now" when the date has passed, otherwise a short date. */
export const formatAvailability = (iso) =>
  new Date(iso) <= new Date() ? 'Now' : formatDate(iso, { day: 'numeric', month: 'short' });

/** "Baner, Pune", or just "Pune" when there's no locality. */
export const placeLabel = (listing) => [listing.locality, listing.city].filter(Boolean).join(', ');

/** "₹8k – ₹14k", or "Up to ₹14k" when no minimum was given. */
export const budgetLabel = (min, max, format = formatCurrencyShort) =>
  min ? `${format(min)} – ${format(max)}` : `Up to ${format(max)}`;

export const firstName = (name = '') => name.split(' ')[0];

export const initials = (name = '') =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');

export const cn = (...classes) => classes.filter(Boolean).join(' ');

const sameDay = (a, b) => a.toDateString() === b.toDateString();

/** "14:05" */
export const formatClock = (iso) => new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });

/** Inbox timestamp: "14:05" today, "Yesterday", "Mon" this week, else "12 Dec". */
export function formatInboxTime(iso) {
  const d = new Date(iso);
  const now = new Date();
  if (sameDay(d, now)) return formatClock(iso);
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (sameDay(d, yesterday)) return 'Yesterday';
  if (now - d < 6 * 24 * 60 * 60 * 1000) return d.toLocaleDateString('en-IN', { weekday: 'short' });
  return formatDate(iso, { day: 'numeric', month: 'short' });
}

/** Chat day divider: "Today", "Yesterday" or "Mon, 12 Dec 2026". */
export function formatDayLabel(iso) {
  const d = new Date(iso);
  const now = new Date();
  if (sameDay(d, now)) return 'Today';
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (sameDay(d, yesterday)) return 'Yesterday';
  return d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}

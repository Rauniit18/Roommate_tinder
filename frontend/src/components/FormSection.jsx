/** White card with an icon + heading, used to group fields in long forms. */
export default function FormSection({ icon: Icon, title, subtitle, children }) {
  return (
    <section className="rounded-3xl border border-navy-100 bg-white p-6 shadow-card sm:p-8">
      <div className="mb-6 flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-coral-50 text-coral-600">
          <Icon className="size-5" aria-hidden />
        </span>
        <div>
          <h2 className="text-xl font-semibold">{title}</h2>
          {subtitle && <p className="mt-0.5 text-sm text-navy-500">{subtitle}</p>}
        </div>
      </div>
      <div className="space-y-5">{children}</div>
    </section>
  );
}

import { useState } from 'react';
import { ChevronDown, RotateCcw } from 'lucide-react';
import PreferenceChip from './PreferenceChip';
import { CITIES, PREFERENCE_GROUPS } from '../constants/preferences';
import { cn } from '../utils/format';

/**
 * Controlled filter form. `values` holds the draft filters; `onChange(patch)`
 * merges changes. Validation errors are shown next to the field they concern.
 */
export default function FilterPanel({ values, errors = {}, onChange, onReset, activeCount, isRoomTab }) {
  const [openGroups, setOpenGroups] = useState(() => new Set(['smoking', 'cleanliness', 'food']));

  const togglePreference = (id) => {
    const set = new Set(values.preferences);
    if (set.has(id)) set.delete(id);
    else set.add(id);
    onChange({ preferences: [...set] });
  };

  const toggleGroup = (key) =>
    setOpenGroups((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  return (
    <form className="space-y-6" onSubmit={(e) => e.preventDefault()} noValidate>
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">
          Filters{activeCount > 0 && <span className="ml-2 rounded-full bg-coral-50 px-2 py-0.5 text-xs font-semibold text-coral-700">{activeCount}</span>}
        </h2>
        {activeCount > 0 && (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full px-2 text-sm font-medium text-navy-500 transition-colors hover:text-coral-700"
          >
            <RotateCcw className="size-3.5" aria-hidden /> Reset
          </button>
        )}
      </div>

      <Field label="City" htmlFor="f-city">
        <input
          id="f-city"
          list="city-options"
          className="input-base"
          placeholder="e.g. Bengaluru"
          value={values.city}
          onChange={(e) => onChange({ city: e.target.value })}
          autoComplete="off"
        />
        <datalist id="city-options">
          {CITIES.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
      </Field>

      <Field label="Locality" htmlFor="f-locality">
        <input
          id="f-locality"
          className="input-base"
          placeholder="e.g. Indiranagar"
          value={values.locality}
          onChange={(e) => onChange({ locality: e.target.value })}
          autoComplete="off"
        />
      </Field>

      <fieldset>
        <legend className="mb-2 text-sm font-semibold text-navy-800">{isRoomTab ? 'Rent per person (₹/month)' : 'Budget (₹/month)'}</legend>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="f-min" className="sr-only">
              Minimum
            </label>
            <input
              id="f-min"
              type="number"
              inputMode="numeric"
              min="0"
              step="1000"
              className="input-base"
              placeholder="Min"
              value={values.minBudget}
              onChange={(e) => onChange({ minBudget: e.target.value })}
              aria-invalid={Boolean(errors.budget)}
              aria-describedby={errors.budget ? 'f-budget-error' : undefined}
            />
          </div>
          <div>
            <label htmlFor="f-max" className="sr-only">
              Maximum
            </label>
            <input
              id="f-max"
              type="number"
              inputMode="numeric"
              min="0"
              step="1000"
              className="input-base"
              placeholder="Max"
              value={values.maxBudget}
              onChange={(e) => onChange({ maxBudget: e.target.value })}
              aria-invalid={Boolean(errors.budget)}
              aria-describedby={errors.budget ? 'f-budget-error' : undefined}
            />
          </div>
        </div>
        {errors.budget && (
          <p id="f-budget-error" className="mt-1.5 text-sm text-coral-700" role="alert">
            {errors.budget}
          </p>
        )}
      </fieldset>

      <Field label="Occupation" htmlFor="f-occupation">
        <input
          id="f-occupation"
          className="input-base"
          placeholder="e.g. Engineer, Student"
          value={values.occupation}
          onChange={(e) => onChange({ occupation: e.target.value })}
          autoComplete="off"
        />
      </Field>

      <Field label={isRoomTab ? 'Available by' : 'Moving in by'} htmlFor="f-date">
        <input
          id="f-date"
          type="date"
          className="input-base"
          value={values.moveInBy}
          onChange={(e) => onChange({ moveInBy: e.target.value })}
        />
      </Field>

      <div>
        <p className="mb-3 text-sm font-semibold text-navy-800">Lifestyle preferences</p>
        <div className="divide-y divide-navy-100 rounded-2xl border border-navy-100">
          {PREFERENCE_GROUPS.map((group) => {
            const open = openGroups.has(group.key);
            const selectedInGroup = group.options.filter((o) => values.preferences.includes(o.id)).length;
            return (
              <div key={group.key}>
                <button
                  type="button"
                  onClick={() => toggleGroup(group.key)}
                  aria-expanded={open}
                  className="flex min-h-12 w-full cursor-pointer items-center justify-between px-4 text-left text-sm font-medium text-navy-800 transition-colors hover:bg-navy-50/60"
                >
                  <span>
                    {group.label}
                    {selectedInGroup > 0 && <span className="ml-2 text-coral-700">· {selectedInGroup}</span>}
                  </span>
                  <ChevronDown className={cn('size-4 text-navy-400 transition-transform duration-200', open && 'rotate-180')} aria-hidden />
                </button>
                {open && (
                  <div className="flex flex-wrap gap-2 px-4 pb-4">
                    {group.options.map((o) => (
                      <PreferenceChip
                        key={o.id}
                        label={o.label}
                        size="sm"
                        selected={values.preferences.includes(o.id)}
                        onToggle={() => togglePreference(o.id)}
                      />
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </form>
  );
}

function Field({ label, htmlFor, children }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-2 block text-sm font-semibold text-navy-800">
        {label}
      </label>
      {children}
    </div>
  );
}

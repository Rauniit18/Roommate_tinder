/**
 * Lifestyle compatibility between two people, from their profile preferences
 * ("habits"): shared habits / all different habits between them × 100, rounded.
 *
 *   ['non-smoker', 'night-owl'] vs ['non-smoker', 'vegan']  →  1 shared / 3 different = 33
 *
 * Returns null when either person has no habits, because there is nothing to compare.
 * Pure function: no database access, same input → same output.
 */
export function compatibilityScore(habitsA = [], habitsB = []) {
  const a = new Set(habitsA);
  const b = new Set(habitsB);
  if (a.size === 0 || b.size === 0) return null;

  let shared = 0;
  for (const habit of a) if (b.has(habit)) shared += 1;
  const different = new Set([...a, ...b]).size;
  return Math.round((shared / different) * 100);
}

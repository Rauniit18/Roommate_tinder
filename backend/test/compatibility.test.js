import { describe, expect, it } from 'vitest';
import { compatibilityScore } from '../utils/compatibility.js';

describe('compatibilityScore', () => {
  it('is shared habits / all different habits × 100, rounded', () => {
    // shared: non-smoker, night-owl (2) · different: non-smoker, night-owl, very-clean, vegan (4)
    expect(compatibilityScore(['non-smoker', 'night-owl', 'very-clean'], ['non-smoker', 'night-owl', 'vegan'])).toBe(50);
    // 1 shared / 3 different = 33.33…
    expect(compatibilityScore(['non-smoker', 'night-owl'], ['non-smoker', 'vegan'])).toBe(33);
    // 2 shared / 3 different = 66.67…
    expect(compatibilityScore(['a', 'b', 'c'], ['a', 'b'])).toBe(67);
  });

  it('is 100 for identical habits and 0 when nothing is shared', () => {
    expect(compatibilityScore(['quiet', 'vegan'], ['vegan', 'quiet'])).toBe(100);
    expect(compatibilityScore(['quiet'], ['party-friendly'])).toBe(0);
  });

  it('returns null when either person has no habits', () => {
    expect(compatibilityScore([], ['quiet'])).toBeNull();
    expect(compatibilityScore(['quiet'], [])).toBeNull();
    expect(compatibilityScore([], [])).toBeNull();
    expect(compatibilityScore(undefined, ['quiet'])).toBeNull();
  });

  it('ignores duplicates and is symmetric', () => {
    expect(compatibilityScore(['quiet', 'quiet', 'vegan'], ['quiet'])).toBe(50);
    expect(compatibilityScore(['a', 'b', 'c'], ['b', 'd'])).toBe(compatibilityScore(['b', 'd'], ['a', 'b', 'c']));
  });
});

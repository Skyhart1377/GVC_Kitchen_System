/**
 * 8,300 ft baking flags for Grand View Camp.
 *
 * These are suggestions shown next to the scaled amount. They never replace it.
 * The numbers follow the usual high-altitude band around 7,500–9,000 ft:
 * less leavening and sugar, a bit more liquid and flour, a hotter oven,
 * and yeast that proofs faster than a sea-level clock expects.
 */

import { formatQuantity, tidyQuantity } from './units';

export type AltitudeRole = 'leavening' | 'sugar' | 'liquid' | 'yeast' | 'flour';

const ROLES: readonly AltitudeRole[] = ['leavening', 'sugar', 'liquid', 'yeast', 'flour'];

export function isAltitudeRole(value: string): value is AltitudeRole {
  return (ROLES as readonly string[]).includes(value);
}

export interface AltitudeFlag {
  role: AltitudeRole;
  /** Plain-English flag. The scaled amount on the line is still the full recipe. */
  text: string;
}

/** About 3.5 tablespoons of extra liquid per cup, the middle of the 3–4 Tbsp range. */
const EXTRA_LIQUID_TBSP_PER_CUP = 3.5;
/** About 2 tablespoons less sugar per cup. */
const LESS_SUGAR_TBSP_PER_CUP = 2;
/** About 1 tablespoon more flour per cup. */
const EXTRA_FLOUR_TBSP_PER_CUP = 1;
const LEAVENING_FACTOR = 0.75;
const YEAST_FACTOR = 0.75;

function cupsOf(amount: number, unit: string): number | null {
  const tidy = tidyQuantity(amount, unit);
  if (tidy.unit === 'cup') return tidy.amount;
  return null;
}

function formatCups(cups: number): string {
  return formatQuantity(cups, 'cup');
}

/**
 * A flag for one ingredient line, or null when this line is not part of a baked recipe
 * or the ingredient has no altitude role. `scaledAmount` is not modified.
 */
export function altitudeFlag(input: { baked: boolean; role: string; scaledAmount: number; unit: string }): AltitudeFlag | null {
  if (!input.baked || !isAltitudeRole(input.role) || !Number.isFinite(input.scaledAmount)) return null;
  const full = formatQuantity(input.scaledAmount, input.unit);
  if (input.role === 'leavening') {
    const suggested = formatQuantity(input.scaledAmount * LEAVENING_FACTOR, input.unit);
    return {
      role: input.role,
      text: `8,300 ft: leavening is strong up here. Suggestion ${suggested}, not the full ${full}.`,
    };
  }
  if (input.role === 'yeast') {
    const suggested = formatQuantity(input.scaledAmount * YEAST_FACTOR, input.unit);
    return {
      role: input.role,
      text: `8,300 ft: yeast proofs faster. Suggestion ${suggested}, not the full ${full}. Proof until the dough looks ready, not by a sea-level clock.`,
    };
  }
  const cups = cupsOf(input.scaledAmount, input.unit);
  if (input.role === 'sugar') {
    if (cups === null) {
      return { role: input.role, text: `8,300 ft: cut about 2 tablespoons of sugar per cup. The full scaled amount stays ${full}.` };
    }
    const suggested = formatCups(Math.max(0, cups - (cups * LESS_SUGAR_TBSP_PER_CUP) / 16));
    return { role: input.role, text: `8,300 ft: sugar browns faster. Suggestion ${suggested}, about 2 tablespoons less per cup. The full scale stays ${full}.` };
  }
  if (input.role === 'liquid') {
    if (cups === null) {
      return { role: input.role, text: `8,300 ft: add about 3–4 tablespoons of liquid per cup. The full scaled amount stays ${full}.` };
    }
    const extra = formatQuantity((cups * EXTRA_LIQUID_TBSP_PER_CUP), 'tbsp');
    return { role: input.role, text: `8,300 ft: add about ${extra} on top of the full ${full} (3–4 tablespoons per cup).` };
  }
  if (cups === null) {
    return { role: input.role, text: `8,300 ft: some batters want about 1 tablespoon more flour per cup. The full scaled amount stays ${full}.` };
  }
  const extra = formatQuantity(cups * EXTRA_FLOUR_TBSP_PER_CUP, 'tbsp');
  return { role: input.role, text: `8,300 ft: optional extra flour ${extra} (about 1 tablespoon per cup) for structure. The full scale stays ${full}.` };
}

export function altitudeOvenNote(tempF: number, minutes: number): string {
  const temp = tempF > 0 ? `The recipe says ${tempF}°F. Try about ${tempF + 25}°F.` : 'Bake about 25°F hotter than the sea-level temperature.';
  const time = minutes > 0 ? ` The recipe time is ${minutes} minutes. Start checking about 5 minutes early.` : ' Start checking early so the outside does not dry out.';
  return `8,300 ft: ${temp}${time}`;
}

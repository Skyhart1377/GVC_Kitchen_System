/**
 * Headcount and scaled ingredient amounts.
 *
 * Standing rule: guests with a dietary restriction are already part of the
 * guest count. They are never subtracted. The kitchen cooks the full meal
 * and (in a later milestone) adds swaps on top.
 *
 * A meal may override guests, staff, or both. A blank override uses the
 * retreat number. Zero is a real override.
 */

import type { RecipeIngredient, Retreat, RetreatMeal } from './models';
import { formatQuantity } from './units';

export interface Headcount {
  guests: number;
  staff: number;
  total: number;
  overridden: boolean;
}

/** Blank stays blank. A number, including 0, is an override. */
export function parseOverride(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed < 0) return null;
  return parsed;
}

export function mealHeadcount(retreat: Retreat, meal: Pick<RetreatMeal, 'guestOverride' | 'staffOverride'>): Headcount {
  const guestOverride = parseOverride(meal.guestOverride);
  const staffOverride = parseOverride(meal.staffOverride);
  const guests = guestOverride ?? retreat.guestCount;
  const staff = staffOverride ?? retreat.staffCount;
  return {
    guests,
    staff,
    total: guests + staff,
    overridden: guestOverride !== null || staffOverride !== null,
  };
}

export function retreatHeadcount(retreat: Pick<Retreat, 'guestCount' | 'staffCount'>): number {
  return retreat.guestCount + retreat.staffCount;
}

export interface ScaledLine {
  ingredientId: string;
  amountPerServing: number;
  unit: string;
  prepNote: string;
  totalAmount: number;
  totalLabel: string;
}

export function scaleLines(lines: readonly RecipeIngredient[], headcount: number): ScaledLine[] {
  const people = Number.isFinite(headcount) && headcount > 0 ? headcount : 0;
  return lines.map((line) => {
    const totalAmount = line.amountPerServing * people;
    return {
      ingredientId: line.ingredientId,
      amountPerServing: line.amountPerServing,
      unit: line.unit,
      prepNote: line.prepNote,
      totalAmount,
      totalLabel: formatQuantity(totalAmount, line.unit),
    };
  });
}

export interface DietaryChip {
  label: string;
  count: number;
}

/** Counts above zero, for the home cards and the retreat header. */
export function dietaryChips(retreat: Retreat): DietaryChip[] {
  const chips: DietaryChip[] = [
    { label: 'Gluten-free', count: retreat.gfCount },
    { label: 'Dairy-free', count: retreat.dfCount },
    { label: 'Nut-free', count: retreat.nutFreeCount },
    { label: 'Vegetarian', count: retreat.vegetarianCount },
    { label: 'Vegan', count: retreat.veganCount },
  ];
  if (retreat.otherDietaryCount > 0) {
    chips.push({
      label: retreat.otherDietaryLabel || 'Other dietary',
      count: retreat.otherDietaryCount,
    });
  }
  return chips.filter((chip) => chip.count > 0);
}

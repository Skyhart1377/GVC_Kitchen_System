/**
 * Group profiles and the portion math that hangs off them.
 * A blank factor, or 0, means 1.0. The sheet is not filled with default ones.
 */

import type { GroupProfile, Recipe, Retreat, RetreatMeal, RetreatMealItem } from './models';

export const AGE_MIXES = ['Kids', 'Youth', 'Adults', 'Seniors', 'Mixed'] as const;
export const GENDER_MIXES = ["Men's", "Women's", 'Mixed'] as const;
export const DRINK_HABITS = ['Coffee-heavy', 'Juice-heavy', 'Coffee and juice', 'Light drinks'] as const;
export const SPICE_LEVELS = ['Mild', 'Medium', 'Hot', 'Mixed'] as const;
export const SERVICE_STYLES = ['Buffet', 'Family style', 'Plated'] as const;
export const YES_NO = ['Yes', 'No'] as const;

const FACTOR_KEYS = {
  protein: 'proteinFactor',
  starch: 'starchFactor',
  veg: 'vegFactor',
  bread: 'breadFactor',
  dessert: 'dessertFactor',
  drinks: 'drinksFactor',
} as const;

export function portionFactor(profile: GroupProfile | null | undefined, foodRole: string): number {
  if (!profile) return 1;
  const key = FACTOR_KEYS[foodRole as keyof typeof FACTOR_KEYS];
  if (!key) return 1;
  const raw = profile[key];
  if (!Number.isFinite(raw) || raw <= 0) return 1;
  return raw;
}

export function factorField(value: number): string {
  if (!Number.isFinite(value) || value <= 0 || value === 1) return '';
  return String(value);
}

export function parseFactor(raw: string): number {
  const trimmed = raw.trim();
  if (!trimmed) return 0;
  const value = Number(trimmed);
  if (!Number.isFinite(value) || value <= 0) return 0;
  return value;
}

export function yesNoValue(stored: string): string {
  if (stored === 'yes') return 'Yes';
  if (stored === 'no') return 'No';
  return '';
}

export function yesNoStored(label: string): string {
  if (label === 'Yes') return 'yes';
  if (label === 'No') return 'no';
  return '';
}

export function retreatsForGroup(retreats: readonly Retreat[], profileId: string): Retreat[] {
  if (!profileId) return [];
  return retreats
    .filter((retreat) => retreat.groupProfileId === profileId)
    .sort((a, b) => b.startDate.localeCompare(a.startDate) || a.name.localeCompare(b.name));
}

/** The latest finished visit for this group, or the latest visit if none are in the past. */
export function lastYearsRetreat(
  retreats: readonly Retreat[],
  profileId: string,
  exceptId = '',
  today = '',
): Retreat | null {
  const matches = retreatsForGroup(retreats, profileId).filter((retreat) => retreat.id !== exceptId);
  if (matches.length === 0) return null;
  if (today) {
    const past = matches.filter((retreat) => retreat.endDate && retreat.endDate < today);
    if (past.length > 0) return past[0] ?? null;
  }
  return matches[0] ?? null;
}

export function retreatMenuNames(
  retreatId: string,
  meals: readonly RetreatMeal[],
  items: readonly RetreatMealItem[],
  recipes: readonly Pick<Recipe, 'id' | 'name'>[],
): string[] {
  const mealIds = new Set(meals.filter((meal) => meal.retreatId === retreatId).map((meal) => meal.id));
  const names: string[] = [];
  for (const item of items) {
    if (!mealIds.has(item.retreatMealId)) continue;
    const name = recipes.find((recipe) => recipe.id === item.recipeId)?.name;
    if (name && !names.includes(name)) names.push(name);
  }
  return names;
}

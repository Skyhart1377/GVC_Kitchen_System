/**
 * Who a dish is cooked for.
 *
 * A blank marker means the full headcount. Guests with a dietary need stay inside that total.
 * A marker, or a recipe that only exists as a substitute, uses the matching dietary count.
 * People who are both gluten-free and dairy-free are already in the guest count.
 * They are added to the gluten-free line and to the dairy-free line, and they are counted once
 * on a dish that covers both.
 */

import type { Retreat } from './models';

export const DIETARY_ONLY_TAGS = [
  ['gf', 'Gluten-free'],
  ['df', 'Dairy-free'],
  ['gf-df', 'Gluten-free and dairy-free'],
  ['nut-free', 'Nut-free'],
  ['vegetarian', 'Vegetarian'],
  ['vegan', 'Vegan'],
] as const;

export function dietaryTagLabel(tag: string): string {
  return DIETARY_ONLY_TAGS.find(([key]) => key === tag)?.[1] ?? tag;
}

/** How many people need this diet, including guests who are both gluten-free and dairy-free. */
export function dietaryPeople(retreat: Pick<Retreat, 'gfCount' | 'dfCount' | 'gfDfCount' | 'nutFreeCount' | 'vegetarianCount' | 'veganCount'>, tag: string): number {
  const both = retreat.gfDfCount || 0;
  if (tag === 'gf') return retreat.gfCount + both;
  if (tag === 'df') return retreat.dfCount + both;
  if (tag === 'gf-df') return retreat.gfCount + retreat.dfCount + both;
  if (tag === 'nut-free') return retreat.nutFreeCount;
  if (tag === 'vegetarian') return retreat.vegetarianCount;
  if (tag === 'vegan') return retreat.veganCount;
  return 0;
}

/** A recipe used only as a substitute is dietary-only even before a template row is tagged. */
export function inferredDietaryTag(recipeId: string, swaps: readonly { dietaryTag: string; swapRecipeId: string }[]): string {
  const tags = [...new Set(swaps.filter((swap) => swap.swapRecipeId === recipeId && swap.dietaryTag).map((swap) => swap.dietaryTag))];
  if (tags.length === 0) return '';
  if (tags.length === 1) return tags[0] ?? '';
  const onlyGfDf = tags.every((tag) => tag === 'gf' || tag === 'df');
  if (onlyGfDf && tags.includes('gf') && tags.includes('df')) return 'gf-df';
  return tags[0] ?? '';
}

export function portionForDish(input: {
  headcount: number;
  dietaryTag: string;
  recipeId: string;
  retreat: Pick<Retreat, 'gfCount' | 'dfCount' | 'gfDfCount' | 'nutFreeCount' | 'vegetarianCount' | 'veganCount'>;
  swaps: readonly { dietaryTag: string; swapRecipeId: string }[];
}): { people: number; tag: string; dietaryOnly: boolean } {
  const tag = input.dietaryTag.trim() || inferredDietaryTag(input.recipeId, input.swaps);
  if (!tag) return { people: input.headcount, tag: '', dietaryOnly: false };
  return { people: dietaryPeople(input.retreat, tag), tag, dietaryOnly: true };
}

export function isEstimated(notes: string | undefined): boolean {
  return /estimated/i.test(notes ?? '');
}

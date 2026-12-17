/**
 * How a template or a single recipe becomes a meal on one retreat.
 *
 * The new meal stores recipe ids, not a copy of the ingredient lines.
 * Swapping a side changes the retreat meal only. The template row is untouched,
 * and every retreat still reads the live recipe when it is time to scale.
 */

import { slotIndex } from './catalog';
import { eachDate, spanTooLong } from './dates';
import type { MealTemplate, MealTemplateItem, Recipe, Retreat, RetreatMeal, RetreatMealItem } from './models';

export interface PlacedMeal {
  meal: RetreatMeal;
  items: RetreatMealItem[];
}

export function mealFromTemplate(input: {
  retreatId: string;
  date: string;
  mealSlot: string;
  template: MealTemplate;
  templateItems: readonly MealTemplateItem[];
  newId: (prefix: string) => string;
}): PlacedMeal {
  const mealId = input.newId('rml');
  const ordered = [...input.templateItems].sort((a, b) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id));
  return {
    meal: {
      id: mealId,
      retreatId: input.retreatId,
      date: input.date,
      mealSlot: input.mealSlot,
      templateId: input.template.id,
      name: input.template.name,
      guestOverride: '',
      staffOverride: '',
      notes: '',
      sortOrder: slotIndex(input.mealSlot) * 10,
      serveTime: '',
      drinks: '',
    },
    items: ordered.map((item, index) => ({
      id: input.newId('rmi'),
      retreatMealId: mealId,
      recipeId: item.recipeId,
      role: item.role,
      sortOrder: (index + 1) * 10,
      sourceTemplateId: input.template.id,
      sourceTemplateItemId: item.id,
      swappedFromRecipeId: '',
      notes: '',
      dietaryTag: item.dietaryTag,
      isCustom: '',
      customLabel: '',
    })),
  };
}

export function mealFromRecipe(input: {
  retreatId: string;
  date: string;
  mealSlot: string;
  recipe: Recipe;
  role?: string;
  newId: (prefix: string) => string;
}): PlacedMeal {
  const mealId = input.newId('rml');
  return {
    meal: {
      id: mealId,
      retreatId: input.retreatId,
      date: input.date,
      mealSlot: input.mealSlot,
      templateId: '',
      name: input.recipe.name,
      guestOverride: '',
      staffOverride: '',
      notes: '',
      sortOrder: slotIndex(input.mealSlot) * 10,
      serveTime: '',
      drinks: '',
    },
    items: [
      {
        id: input.newId('rmi'),
        retreatMealId: mealId,
        recipeId: input.recipe.id,
        role: input.role || 'main',
        sortOrder: 10,
        sourceTemplateId: '',
        sourceTemplateItemId: '',
        swappedFromRecipeId: '',
        notes: '',
        dietaryTag: '',
        isCustom: '',
        customLabel: '',
      },
    ],
  };
}

/**
 * Point one retreat dish at a different recipe.
 * The original template recipe is remembered so the swap can be undone.
 * Swapping back to that original clears the swap mark.
 */
export function swapMealItem(item: RetreatMealItem, nextRecipeId: string): RetreatMealItem {
  if (!nextRecipeId || nextRecipeId === item.recipeId) return item;
  const original = item.swappedFromRecipeId || item.recipeId;
  if (nextRecipeId === original) {
    return { ...item, recipeId: original, swappedFromRecipeId: '' };
  }
  return { ...item, recipeId: nextRecipeId, swappedFromRecipeId: original };
}

export function extraDish(input: {
  mealId: string;
  recipe: Recipe;
  role: string;
  sortOrder: number;
  newId: (prefix: string) => string;
}): RetreatMealItem {
  return {
    id: input.newId('rmi'),
    retreatMealId: input.mealId,
    recipeId: input.recipe.id,
    role: input.role,
    sortOrder: input.sortOrder,
    sourceTemplateId: '',
    sourceTemplateItemId: '',
    swappedFromRecipeId: '',
    notes: '',
    dietaryTag: '',
    isCustom: '',
    customLabel: '',
  };
}

export function revertSwap(item: RetreatMealItem): RetreatMealItem {
  if (!item.swappedFromRecipeId) return item;
  return { ...item, recipeId: item.swappedFromRecipeId, swappedFromRecipeId: '' };
}

/** Days that actually have a meal. View mode uses this and hides empty days. */
export function scheduledDates(meals: readonly RetreatMeal[]): string[] {
  return [...new Set(meals.map((meal) => meal.date).filter(Boolean))].sort();
}

/** Every day of the retreat, including open slots. Edit mode uses this. */
export function editDates(retreat: Pick<Retreat, 'startDate' | 'endDate'>): string[] {
  return eachDate(retreat.startDate, retreat.endDate);
}

export function editRangeTooLong(retreat: Pick<Retreat, 'startDate' | 'endDate'>): boolean {
  return spanTooLong(retreat.startDate, retreat.endDate);
}

export function mealsOnDate(meals: readonly RetreatMeal[], date: string): RetreatMeal[] {
  return meals
    .filter((meal) => meal.date === date)
    .sort((a, b) => slotIndex(a.mealSlot) - slotIndex(b.mealSlot) || a.sortOrder - b.sortOrder);
}

export function itemsForMeal(items: readonly RetreatMealItem[], mealId: string): RetreatMealItem[] {
  return items
    .filter((item) => item.retreatMealId === mealId)
    .sort((a, b) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id));
}

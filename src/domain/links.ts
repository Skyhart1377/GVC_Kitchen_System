/**
 * "Where is this used?" checks. Deleting an ingredient that a recipe still
 * points at would leave a hole in the scaled amounts, so the screens ask
 * here before they offer Delete.
 */

import type { KitchenData } from './models';

export interface Usage {
  recipes: string[];
  templates: string[];
  retreats: string[];
}

function unique(names: string[]): string[] {
  return [...new Set(names.filter(Boolean))];
}

export function ingredientUsage(ingredientId: string, data: KitchenData): string[] {
  const recipeIds = new Set(
    data.recipeIngredients.filter((line) => line.ingredientId === ingredientId).map((line) => line.recipeId),
  );
  return unique(data.recipes.filter((recipe) => recipeIds.has(recipe.id)).map((recipe) => recipe.name));
}

export function recipeUsage(recipeId: string, data: KitchenData): Usage {
  const templateIds = new Set(
    data.mealTemplateItems.filter((item) => item.recipeId === recipeId).map((item) => item.templateId),
  );
  const mealIds = new Set(
    data.retreatMealItems.filter((item) => item.recipeId === recipeId).map((item) => item.retreatMealId),
  );
  const retreatIds = new Set(data.retreatMeals.filter((meal) => mealIds.has(meal.id)).map((meal) => meal.retreatId));
  return {
    recipes: [],
    templates: unique(data.mealTemplates.filter((template) => templateIds.has(template.id)).map((template) => template.name)),
    retreats: unique(data.retreats.filter((retreat) => retreatIds.has(retreat.id)).map((retreat) => retreat.name)),
  };
}

export function templateUsage(templateId: string, data: KitchenData): string[] {
  const retreatIds = new Set(
    data.retreatMeals.filter((meal) => meal.templateId === templateId).map((meal) => meal.retreatId),
  );
  return unique(data.retreats.filter((retreat) => retreatIds.has(retreat.id)).map((retreat) => retreat.name));
}

export function usageBlocksDelete(usage: Usage | string[]): boolean {
  if (Array.isArray(usage)) return usage.length > 0;
  return usage.templates.length > 0 || usage.retreats.length > 0 || usage.recipes.length > 0;
}

/** Plain-English checks before a save. Returns the first problem, or null. */

import { isSeason } from './dates';
import { dateOrderProblem, isValidISODate } from './dates';
import type { Ingredient, MealTemplate, MealTemplateItem, Recipe, RecipeIngredient, Retreat } from './models';

export function validateIngredient(item: Ingredient): string | null {
  if (!item.name.trim()) return 'Give the ingredient a name.';
  return null;
}

export function validateRecipe(recipe: Recipe, lines: readonly RecipeIngredient[]): string | null {
  if (!recipe.name.trim()) return 'Give the recipe a name.';
  if (!Number.isFinite(recipe.servings) || recipe.servings < 1) {
    return 'Servings has to be at least 1. That is the yield you tested the recipe at.';
  }
  for (const line of lines) {
    if (!line.ingredientId) return 'Every ingredient line needs an ingredient.';
    if (!Number.isFinite(line.amountPerServing) || line.amountPerServing < 0) {
      return 'Per-serving amounts cannot be negative.';
    }
    if (!line.unit.trim()) return 'Every ingredient line needs a unit, such as lb, cup, or each.';
  }
  return null;
}

export function validateTemplate(template: MealTemplate, items: readonly MealTemplateItem[]): string | null {
  if (!template.name.trim()) return 'Give the meal template a name.';
  for (const item of items) {
    if (!item.recipeId) return 'Every dish in the template needs a recipe.';
  }
  return null;
}

export function validateRetreat(retreat: Retreat): string | null {
  if (!retreat.name.trim()) return 'Give the retreat a name.';
  if (!isValidISODate(retreat.startDate) || !isValidISODate(retreat.endDate)) {
    return 'Add a start date and an end date.';
  }
  if (dateOrderProblem(retreat.startDate, retreat.endDate)) {
    return 'The end date is before the start date.';
  }
  if (!isSeason(retreat.season)) return 'Pick a season.';
  if (!/^\d{4}$/.test(retreat.year.trim())) return 'Year should be four digits, such as 2027.';
  return null;
}

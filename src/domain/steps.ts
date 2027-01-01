/**
 * Numbered recipe steps, placeholder flags, and inactive meal blocks.
 * The master book stores steps on RecipeSteps. Recipes.instructions is only
 * the fallback when a recipe has no step rows yet.
 */

import type { KitchenData, MealTemplate, Recipe, RecipeStep } from './models';

/** True when the notes mark a recipe that has no written file yet. */
export function isPlaceholderRecipe(recipe: Pick<Recipe, 'notes'> | null | undefined): boolean {
  return Boolean(recipe?.notes && /placeholder/i.test(recipe.notes));
}

/** Blank and yes both mean the row is still in use. */
export function isActiveFlag(value: string | undefined): boolean {
  const flag = (value ?? '').trim().toLowerCase();
  return flag === '' || flag === 'yes';
}

export function isInactiveTemplate(template: Pick<MealTemplate, 'active'>): boolean {
  return !isActiveFlag(template.active);
}

/** Steps for one recipe, in step-number order. */
export function stepsForRecipe(data: Pick<KitchenData, 'recipeSteps'>, recipeId: string): RecipeStep[] {
  return (data.recipeSteps ?? [])
    .filter((step) => step.recipeId === recipeId)
    .sort((a, b) => a.stepNumber - b.stepNumber || a.id.localeCompare(b.id));
}

/** Words shown for one numbered step: the full text, or the short label. */
export function recipeStepLine(step: RecipeStep): string {
  const body = (step.text || step.label).trim();
  const extras = [step.donenessCue, step.warning, step.altitudeNote, step.parallelNote]
    .map((part) => part.trim())
    .filter(Boolean);
  return extras.length > 0 ? `${body} (${extras.join(' · ')})` : body;
}

/**
 * Numbered steps when the RecipeSteps tab has rows for this recipe.
 * Otherwise split the old instructions text. Empty means "No steps yet".
 */
export function displaySteps(
  data: Pick<KitchenData, 'recipeSteps'>,
  recipeId: string,
  instructions: string,
): string[] {
  const structured = stepsForRecipe(data, recipeId).map(recipeStepLine).filter(Boolean);
  if (structured.length > 0) return structured;
  return instructions
    .split(/\n+/)
    .map((line) => line.replace(/^\s*\d+[\).:-]\s*/, '').trim())
    .filter((line) => line && !/^holding:/i.test(line));
}

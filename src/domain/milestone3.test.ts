import { describe, expect, it } from 'vitest';
import { fromAmount } from '../data/codec';
import { TABLE_HEADERS } from '../data/schema';
import { presentMeal } from './archive';
import { blankRecipe, blankRetreat } from './drafts';
import { dietaryPeople, inferredDietaryTag, isEstimated, portionForDish } from './diet';
import { emptyKitchen } from './models';
import { planOvens } from './ovens';
import { formatNumber } from './units';
import { validateRecipe } from './validate';

describe('dietary-only dishes', () => {
  it('scales a tagged dish by the diet and keeps the main dish at the full headcount', () => {
    const data = emptyKitchen();
    data.recipes.push(
      { ...blankRecipe(), id: 'rec_main', name: 'Pot pie', servings: 1 },
      { ...blankRecipe(), id: 'rec_gf', name: 'GF cookies', servings: 1 },
    );
    data.recipeIngredients.push({
      id: 'rli_1',
      recipeId: 'rec_gf',
      ingredientId: 'ing_1',
      amountPerServing: 1,
      unit: 'each',
      prepNote: '',
      sortOrder: 10,
      yieldPercent: 100,
    });
    data.retreats.push({ ...blankRetreat(), id: 'ret_1', guestCount: 80, staffCount: 6, gfCount: 4, dfCount: 3, gfDfCount: 2 });
    data.retreatMeals.push({
      id: 'rml_1',
      retreatId: 'ret_1',
      date: '2027-03-14',
      mealSlot: 'lunch',
      templateId: '',
      name: 'Lunch',
      guestOverride: '',
      staffOverride: '',
      notes: '',
      serveTime: '',
      drinks: '',
      sortOrder: 10,
    });
    data.retreatMealItems.push(
      {
        id: 'rmi_main',
        retreatMealId: 'rml_1',
        recipeId: 'rec_main',
        role: 'main',
        sortOrder: 10,
        sourceTemplateId: '',
        sourceTemplateItemId: '',
        swappedFromRecipeId: '',
        notes: '',
        dietaryTag: '',
        isCustom: '',
        customLabel: '',
      },
      {
        id: 'rmi_gf',
        retreatMealId: 'rml_1',
        recipeId: 'rec_gf',
        role: 'dessert',
        sortOrder: 20,
        sourceTemplateId: '',
        sourceTemplateItemId: '',
        swappedFromRecipeId: '',
        notes: '',
        dietaryTag: 'gf',
        isCustom: '',
        customLabel: '',
      },
    );
    const retreat = data.retreats[0];
    const meal = data.retreatMeals[0];
    if (!retreat || !meal) throw new Error('missing');
    const presented = presentMeal(data, retreat, meal);
    expect(presented.people).toBe(86);
    expect(presented.dishes[0]?.people).toBe(86);
    expect(presented.dishes[1]?.people).toBe(6);
    expect(presented.dishes[1]?.rows[0]?.totalLabel).toBe('6 each');
    expect(dietaryPeople(retreat, 'df')).toBe(5);
    expect(dietaryPeople(retreat, 'gf-df')).toBe(9);
  });

  it('treats a swap recipe as dietary-only when the dish is not tagged', () => {
    const retreat = { ...blankRetreat(), gfCount: 4, gfDfCount: 1 };
    const swaps = [{ dietaryTag: 'gf', swapRecipeId: 'rec_gf' }];
    expect(inferredDietaryTag('rec_gf', swaps)).toBe('gf');
    expect(portionForDish({ headcount: 40, dietaryTag: '', recipeId: 'rec_gf', retreat, swaps }).people).toBe(5);
    expect(portionForDish({ headcount: 40, dietaryTag: '', recipeId: 'rec_main', retreat, swaps }).people).toBe(40);
  });
});

describe('amount precision', () => {
  it('keeps six significant figures and still displays a small amount', () => {
    expect(fromAmount(0.001234567)).toBe('0.00123457');
    expect(fromAmount(2.5)).toBe('2.5');
    expect(formatNumber(0.0042)).toBe('0.0042');
    expect(formatNumber(1.25)).toBe('1.25');
  });

  it('opens a recipe line that has no unit', () => {
    const recipe = { ...blankRecipe(), name: 'Spice rub', notes: 'Estimated from the old card' };
    const problem = validateRecipe(recipe, [
      { id: 'rli', recipeId: recipe.id, ingredientId: '', amountPerServing: 0, unit: '', prepNote: '', sortOrder: 10, yieldPercent: 100 },
    ]);
    expect(problem).toBeNull();
    expect(isEstimated(recipe.notes)).toBe(true);
  });
});

describe('oven methods', () => {
  it('skips the griddle and a none oven, and sends a Montague dish to the Montague', () => {
    const plan = planOvens([
      { name: 'Pancakes', panType: 'full-sheet', pansPerBatch: 2, servings: 2, people: 2, ovenTemp: 350, ovenFan: 'high', ovenType: 'griddle/stovetop' },
      { name: 'Nothing', panType: 'full-sheet', pansPerBatch: 1, servings: 1, people: 1, ovenTemp: 0, ovenFan: '', ovenType: 'none' },
      { name: 'Rolls', panType: 'half-sheet', pansPerBatch: 1, servings: 1, people: 1, ovenTemp: 350, ovenFan: 'high', ovenType: 'Montague' },
    ]);
    expect(plan.cavities).toHaveLength(1);
    expect(plan.cavities[0]?.oven).toBe('Montague');
    expect(plan.fits).toBe(true);
  });
});

describe('schema stays append-only', () => {
  it('adds the milestone 3 columns after the columns that were already there', () => {
    expect(TABLE_HEADERS.Ingredients.slice(0, 9)).toEqual([
      'id',
      'name',
      'category',
      'defaultUnit',
      'allergens',
      'notes',
      'createdAt',
      'updatedAt',
      'altitudeRole',
    ]);
    expect(TABLE_HEADERS.Ingredients.slice(9, 16)).toEqual(['itemNumber', 'packSize', 'packUnit', 'casePrice', 'vendor', 'storageLocation', 'foodRole']);
    expect(TABLE_HEADERS.MealTemplateItems.slice(0, 7)).toEqual(['id', 'templateId', 'recipeId', 'role', 'sortOrder', 'notes', 'dietaryTag']);
    expect(TABLE_HEADERS.MealTemplateItems.slice(0, 13).at(-1)).toBe('chafer');
    expect(TABLE_HEADERS.MealTemplateItems.slice(-2)).toEqual(['lineType', 'portionTool']);
    expect(TABLE_HEADERS.RetreatMealItems.slice(-3)).toEqual(['dietaryTag', 'isCustom', 'customLabel']);
    expect(TABLE_HEADERS.MealTemplates.slice(6, 11)).toEqual(['drinks', 'dressings', 'pansAndUtensils', 'chaferCount', 'prepTimeline']);
  });
});

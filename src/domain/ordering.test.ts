import { describe, expect, it } from 'vitest';
import { blankIngredient, blankRecipe, blankRetreat } from './drafts';
import { emptyKitchen } from './models';
import { buildRetreatOrder, usFoodsCopyText, usFoodsImportCsv, US_FOODS_IMPORT_COLUMNS } from './ordering';

describe('retreat ordering', () => {
  it('counts a recipe once per meal, adds buffer, skips blank pantry, and groups by source', () => {
    const data = emptyKitchen();
    data.ingredients.push(
      { ...blankIngredient(), id: 'ing_beef', name: 'Ground beef', vendor: 'US Foods', itemNumber: '111', packSize: '10', packUnit: 'lb', casePrice: '40', defaultUnit: 'lb' },
      { ...blankIngredient(), id: 'ing_onion', name: 'Onion', vendor: '', defaultUnit: 'lb' },
    );
    data.recipes.push({ ...blankRecipe(), id: 'rec_chili', name: 'Chili', servings: 1 });
    data.recipeIngredients.push(
      { id: 'rli_1', recipeId: 'rec_chili', ingredientId: 'ing_beef', amountPerServing: 0.25, unit: 'lb', prepNote: '', sortOrder: 10, yieldPercent: 100 },
      { id: 'rli_2', recipeId: 'rec_chili', ingredientId: 'ing_onion', amountPerServing: 0.05, unit: 'lb', prepNote: '', sortOrder: 20, yieldPercent: 100 },
    );
    const retreat = { ...blankRetreat(), id: 'ret_1', name: 'Pines', guestCount: 40, staffCount: 8, gfCount: 3 };
    data.retreats.push(retreat);
    data.retreatMeals.push({
      id: 'rml_1',
      retreatId: 'ret_1',
      date: '2027-03-12',
      mealSlot: 'dinner',
      templateId: '',
      name: 'Chili supper',
      guestOverride: '',
      staffOverride: '',
      notes: '',
      sortOrder: 10,
      serveTime: '',
      drinks: '',
    });
    data.retreatMealItems.push(
      {
        id: 'rmi_1',
        retreatMealId: 'rml_1',
        recipeId: 'rec_chili',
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
        id: 'rmi_2',
        retreatMealId: 'rml_1',
        recipeId: 'rec_chili',
        role: 'main',
        sortOrder: 20,
        sourceTemplateId: '',
        sourceTemplateItemId: '',
        swappedFromRecipeId: '',
        notes: '',
        dietaryTag: '',
        isCustom: '',
        customLabel: '',
      },
    );
    data.pantry.push(
      { id: 'pan_1', ingredientId: 'ing_beef', storageLocation: 'Freezer', quantity: 8, unit: 'lb', notes: '', updatedAt: '', quantityKnown: true },
      { id: 'pan_2', ingredientId: 'ing_onion', storageLocation: 'Walk-in', quantity: 0, unit: 'lb', notes: '', updatedAt: '', quantityKnown: false },
    );

    const plan = buildRetreatOrder(data, retreat, 12);
    const beef = plan.lines.find((line) => line.ingredientId === 'ing_beef');
    const onion = plan.lines.find((line) => line.ingredientId === 'ing_onion');
    // 0.25 lb × 48 people = 12 lb, plus 12% = 13.44, minus 8 on hand = 5.44, round up to 1 case of 10 lb.
    expect(beef?.needAmount).toBeCloseTo(13.44);
    expect(beef?.onHandLabel).toBe('8 lb');
    expect(beef?.orderQty).toBe(1);
    expect(beef?.caseOrEach).toBe('CS');
    expect(beef?.drivers).toHaveLength(1);
    expect(onion?.onHandLabel).toBe('-');
    expect(onion?.source).toBe('Needs a source');
    expect(plan.groups.map((group) => group.source)).toEqual(['US Foods', 'Needs a source']);

    const csv = usFoodsImportCsv(plan.lines);
    expect(csv.split('\n')[0]).toBe(US_FOODS_IMPORT_COLUMNS.join(','));
    expect(csv).toContain('111,1,CS');
    expect(usFoodsCopyText(plan.lines)).toBe('111 1');
  });

  it('lists a dish with no ingredient lines under Needs recipe', () => {
    const data = emptyKitchen();
    data.recipes.push({ ...blankRecipe(), id: 'rec_fruit', name: 'Fruit cup', servings: 1 });
    const retreat = { ...blankRetreat(), id: 'ret_1', guestCount: 10, staffCount: 2 };
    data.retreats.push(retreat);
    data.retreatMeals.push({
      id: 'rml_1',
      retreatId: 'ret_1',
      date: '2027-03-12',
      mealSlot: 'breakfast',
      templateId: '',
      name: 'Breakfast',
      guestOverride: '',
      staffOverride: '',
      notes: '',
      sortOrder: 10,
      serveTime: '',
      drinks: '',
    });
    data.retreatMealItems.push({
      id: 'rmi_1',
      retreatMealId: 'rml_1',
      recipeId: 'rec_fruit',
      role: 'side',
      sortOrder: 10,
      sourceTemplateId: '',
      sourceTemplateItemId: '',
      swappedFromRecipeId: '',
      notes: '',
      dietaryTag: '',
      isCustom: '',
      customLabel: '',
    });
    const plan = buildRetreatOrder(data, retreat, 12);
    expect(plan.missingRecipes[0]?.recipeName).toBe('Fruit cup');
  });
});

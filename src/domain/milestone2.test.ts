import { describe, expect, it } from 'vitest';
import { MemoryTableStore } from '../data/memoryStore';
import { KitchenRepository } from '../data/repository';
import { TABLE_HEADERS } from '../data/schema';
import { altitudeFlag } from './altitude';
import { isArchived, planArchive, planClone, presentMeal, viewRecipe } from './archive';
import { blankRecipe, blankRetreat } from './drafts';
import { emptyKitchen } from './models';
import type { KitchenData, RecipeIngredient } from './models';
import { pansNeeded, planOvens } from './ovens';
import { scaleLines } from './scaling';

function line(partial: Partial<RecipeIngredient> & { ingredientId: string }): RecipeIngredient {
  return {
    id: 'rli_1',
    recipeId: 'rec_1',
    amountPerServing: 1,
    unit: 'cup',
    prepNote: '',
    sortOrder: 10,
    yieldPercent: 100,
    ...partial,
  };
}

describe('8,300 ft flags', () => {
  it('keeps the full scaled amount and only suggests a smaller leavening amount', () => {
    const [scaled] = scaleLines([line({ ingredientId: 'ing_bp', amountPerServing: 1, unit: 'tsp' })], 4);
    expect(scaled?.totalAmount).toBe(4);
    const flag = altitudeFlag({ baked: true, role: 'leavening', scaledAmount: 4, unit: 'tsp' });
    expect(flag?.text).toMatch(/Suggestion 1 tbsp/);
    expect(flag?.text).toMatch(/full 1\.33 tbsp/);
    expect(altitudeFlag({ baked: false, role: 'leavening', scaledAmount: 4, unit: 'tsp' })).toBeNull();
  });

  it('asks for extra liquid on top of the full amount', () => {
    const flag = altitudeFlag({ baked: true, role: 'liquid', scaledAmount: 2, unit: 'cup' });
    expect(flag?.text).toMatch(/on top of the full 2 cups/);
    expect(flag?.text).toMatch(/7 tbsp/);
  });
});

describe('oven fit', () => {
  it('fits five full sheets in one cavity and sends the sixth to another', () => {
    const one = planOvens([
      { name: 'Rolls', panType: 'full-sheet', pansPerBatch: 5, servings: 50, people: 50, ovenTemp: 350, ovenFan: 'high' },
    ]);
    expect(one.fits).toBe(true);
    expect(one.cavities).toHaveLength(1);
    expect(one.cavities[0]?.oven).toBe('Blodgett');

    const two = planOvens([
      { name: 'Rolls', panType: 'full-sheet', pansPerBatch: 6, servings: 60, people: 60, ovenTemp: 350, ovenFan: 'high' },
    ]);
    expect(two.fits).toBe(true);
    expect(two.cavities).toHaveLength(2);
    expect(two.usesMontague).toBe(false);
  });

  it('gives each oven setting its own cavity and uses the Montague for a third', () => {
    const plan = planOvens([
      { name: 'A', panType: 'full-sheet', pansPerBatch: 1, servings: 1, people: 1, ovenTemp: 350, ovenFan: 'high' },
      { name: 'B', panType: 'full-sheet', pansPerBatch: 1, servings: 1, people: 1, ovenTemp: 400, ovenFan: 'high' },
      { name: 'C', panType: 'full-sheet', pansPerBatch: 1, servings: 1, people: 1, ovenTemp: 325, ovenFan: 'low' },
    ]);
    expect(plan.fits).toBe(true);
    expect(plan.usesMontague).toBe(true);
    expect(plan.warnings.some((warning) => warning.includes('3 oven settings'))).toBe(true);
    expect(plan.warnings.some((warning) => warning.includes('Montague'))).toBe(true);
  });

  it('puts proofing on the Montague and warns when the pans will not fit', () => {
    const proof = planOvens([
      { name: 'Rolls', panType: 'half-sheet', pansPerBatch: 2, servings: 24, people: 24, ovenTemp: 90, ovenFan: 'proof' },
    ]);
    expect(proof.cavities[0]?.oven).toBe('Montague');
    expect(proof.warnings.some((warning) => warning.includes('Proofing'))).toBe(true);

    const overflow = planOvens([
      { name: 'Sheets', panType: 'full-sheet', pansPerBatch: 21, servings: 21, people: 21, ovenTemp: 350, ovenFan: 'high' },
    ]);
    expect(overflow.fits).toBe(false);
    expect(pansNeeded({ pansPerBatch: 2, servings: 10, headcount: 25 })).toBe(5);
  });

  it('fits four long 6 inch pans on two racks and sends a fifth to another cavity', () => {
    const four = planOvens([
      { name: 'Roast', panType: 'long-6', pansPerBatch: 4, servings: 4, people: 4, ovenTemp: 350, ovenFan: 'high' },
    ]);
    expect(four.cavities).toHaveLength(1);
    const five = planOvens([
      { name: 'Roast', panType: 'long-6', pansPerBatch: 5, servings: 5, people: 5, ovenTemp: 350, ovenFan: 'high' },
    ]);
    expect(five.cavities).toHaveLength(2);
    expect(five.fits).toBe(true);
  });
});

describe('archive and dietary swaps', () => {
  function book(): KitchenData {
    const data = emptyKitchen();
    data.ingredients.push({
      id: 'ing_bp',
      name: 'Baking powder',
      category: 'Spice',
      defaultUnit: 'tsp',
      allergens: '',
      notes: '',
      createdAt: '',
      updatedAt: '',
      altitudeRole: 'leavening',
      itemNumber: '',
      packSize: '',
      packUnit: '',
      casePrice: '',
      vendor: '',
      storageLocation: '',
      foodRole: '',
    });
    data.recipes.push(
      { ...blankRecipe(), id: 'rec_cake', name: 'Cake', servings: 1, bakedGood: true, panType: 'full-sheet', pansPerBatch: 1, ovenTemp: 350, ovenFan: 'high' },
      { ...blankRecipe(), id: 'rec_gf', name: 'GF cake', servings: 1 },
    );
    data.recipeIngredients.push(line({ id: 'rli_bp', recipeId: 'rec_cake', ingredientId: 'ing_bp', amountPerServing: 1, unit: 'tsp' }));
    data.recipeSwaps.push({ id: 'swp_1', recipeId: 'rec_cake', dietaryTag: 'gf', swapRecipeId: 'rec_gf', guestLabel: '' });
    data.retreats.push({ ...blankRetreat(), id: 'ret_1', name: 'Spring group', guestCount: 80, staffCount: 6, gfCount: 5, startDate: '2027-03-14', endDate: '2027-03-14', season: 'Spring', year: '2027' });
    data.retreatMeals.push({
      id: 'rml_1',
      retreatId: 'ret_1',
      date: '2027-03-14',
      mealSlot: 'dinner',
      templateId: '',
      name: 'Cake',
      guestOverride: '',
      staffOverride: '',
      notes: '',
      serveTime: '',
      drinks: '',
      sortOrder: 10,
    });
    data.retreatMealItems.push({
      id: 'rmi_1',
      retreatMealId: 'rml_1',
      recipeId: 'rec_cake',
      role: 'dessert',
      sortOrder: 10,
      sourceTemplateId: '',
      sourceTemplateItemId: '',
      swappedFromRecipeId: '',
      notes: '',
      dietaryTag: '',
      isCustom: '',
      customLabel: '',
    });
    return data;
  }

  it('scales the swap for the dietary count and still feeds everyone the main recipe', () => {
    const data = book();
    const retreat = data.retreats[0];
    const meal = data.retreatMeals[0];
    if (!retreat || !meal) throw new Error('missing');
    const presented = presentMeal(data, retreat, meal);
    expect(presented.people).toBe(86);
    expect(presented.dishes[0]?.rows[0]?.totalLabel).toBe('1.79 cups');
    expect(presented.dishes[0]?.rows[0]?.flag?.text).toMatch(/Suggestion/);
    expect(presented.dishes[0]?.swaps[0]?.count).toBe(5);
    expect(presented.dishes[0]?.swaps[0]?.view.name).toBe('GF cake');
  });

  it('freezes the recipe name when the retreat is archived', () => {
    const data = book();
    const plan = planArchive(data, 'ret_1', (prefix) => `${prefix}_fixed`);
    data.snapshotRecipes.push(...plan.recipes);
    data.snapshotRecipeIngredients.push(...plan.lines);
    data.snapshotSwaps.push(...plan.swaps);
    const retreat = data.retreats[0];
    if (!retreat) throw new Error('missing');
    retreat.archivedAt = '2027-03-20T00:00:00.000Z';
    data.recipes[0]!.name = 'Renamed cake';
    data.recipeIngredients[0]!.amountPerServing = 9;
    const frozen = viewRecipe(data, retreat, 'rec_cake');
    expect(isArchived(retreat)).toBe(true);
    expect(frozen?.name).toBe('Cake');
    expect(frozen?.lines[0]?.amountPerServing).toBe(1);
    expect(frozen?.frozen).toBe(true);
  });

  it('clones meals onto a new live retreat', () => {
    const data = book();
    const source = data.retreats[0];
    if (!source) throw new Error('missing');
    const copy = planClone({
      source,
      meals: data.retreatMeals,
      items: data.retreatMealItems,
      name: 'Summer group',
      startDate: '2027-06-02',
      endDate: '2027-06-04',
      season: 'Summer',
      year: '2027',
      guestCount: 40,
      staffCount: 4,
      newId: (prefix) => `${prefix}_copy`,
    });
    expect(copy.retreat.id).not.toBe(source.id);
    expect(copy.retreat.archivedAt).toBe('');
    expect(copy.meals).toHaveLength(1);
    expect(copy.meals[0]?.date).toBe('2027-06-02');
    expect(copy.items[0]?.recipeId).toBe('rec_cake');
    expect(copy.items[0]?.retreatMealId).toBe(copy.meals[0]?.id);
  });
});

describe('additive schema', () => {
  it('keeps the original column order and appends new fields', () => {
    expect(TABLE_HEADERS.Recipes.slice(0, 9)).toEqual([
      'id',
      'name',
      'category',
      'servings',
      'instructions',
      'dietaryTags',
      'notes',
      'createdAt',
      'updatedAt',
    ]);
    expect(TABLE_HEADERS.Recipes.slice(9, 15)).toEqual(['bakedGood', 'panType', 'pansPerBatch', 'ovenTemp', 'ovenFan', 'cookMinutes']);
    expect(TABLE_HEADERS.Recipes.slice(15, 19)).toEqual(['ovenType', 'leadHours', 'leadNote', 'isPlanB']);
    expect(TABLE_HEADERS.Ingredients[8]).toBe('altitudeRole');
    expect(TABLE_HEADERS.Retreats.includes('archivedAt')).toBe(true);
    expect(TABLE_HEADERS.Retreats.includes('gfDfCount')).toBe(true);
    const gfIndex = TABLE_HEADERS.Retreats.indexOf('gfDfCount');
    expect(TABLE_HEADERS.Retreats[gfIndex + 1]).toBe('groupProfileId');
    expect(TABLE_HEADERS.Retreats.includes('snackTime')).toBe(true);
    expect(TABLE_HEADERS.Retreats.indexOf('snackTime')).toBeLessThan(TABLE_HEADERS.Retreats.indexOf('status'));
  });

  it('adds new columns at the end of an existing sheet without moving data', async () => {
    const store = new MemoryTableStore();
    store.loadSnapshot({
      Ingredients: [
        ['id', 'name', 'category', 'defaultUnit', 'allergens', 'notes', 'createdAt', 'updatedAt', 'Bin'],
        ['ing_1', 'Salt', 'Spice', 'tbsp', '', '', 't0', 't0', 'A3'],
      ],
    });
    const repo = new KitchenRepository(store);
    const report = await repo.ensureSchema();
    expect(report.headersAdded).toContain('Ingredients.altitudeRole');
    const grid = await store.readTable('Ingredients');
    expect(grid[0]?.slice(0, 8)).toEqual(['id', 'name', 'category', 'defaultUnit', 'allergens', 'notes', 'createdAt', 'updatedAt']);
    expect(grid[0]?.[8]).toBe('Bin');
    expect(grid[0]?.[9]).toBe('altitudeRole');
    expect(grid[0]?.includes('storageLocation')).toBe(true);
    expect(grid[0]?.includes('foodRole')).toBe(true);
    expect(grid[0]?.at(-1)).toBe('active');
    expect(grid[1]?.[1]).toBe('Salt');
    expect(grid[1]?.[8]).toBe('A3');
    const book = await repo.load();
    expect(book.ingredients[0]?.name).toBe('Salt');
    expect(book.missingTables).not.toContain('Ingredients');
  });
});

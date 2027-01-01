import { describe, expect, it } from 'vitest';
import { KitchenRepository } from '../data/repository';
import { MemoryTableStore } from '../data/memoryStore';
import { TABLE_HEADERS, TABLE_NAMES } from '../data/schema';
import { blankRecipe, blankRetreat, blankTemplate } from './drafts';
import { SEASONS } from './catalog';
import { isKnownSeason, seasonForMonth, yearChoices } from './dates';
import { buildPrepBoard, dietaryServingLines, injectStepAmounts, mealPrepClock, recipeCardDishes } from './mealPrep';
import { emptyKitchen } from './models';
import { displaySteps, isInactiveTemplate, isPlaceholderRecipe, stepLeadLabel, stepsForRecipe } from './steps';
import { toKitchenOrder, toOrderLine, toRetreat } from '../data/mappers';

describe('master database mapping', () => {
  it('keeps old headers and appends the master columns and tabs', () => {
    expect(TABLE_NAMES).toContain('RecipeSteps');
    expect(TABLE_NAMES).toContain('MealTemplatePrepSteps');
    expect(TABLE_NAMES).toContain('Users');
    expect(TABLE_HEADERS.Recipes.slice(0, 19)).toContain('isPlanB');
    expect(TABLE_HEADERS.Recipes.at(-1)).toBe('active');
    expect(TABLE_HEADERS.MealTemplateItems.slice(-2)).toEqual(['lineType', 'portionTool']);
    expect(TABLE_HEADERS.Orders).toContain('poNumber');
    expect(TABLE_HEADERS.Orders).toContain('poCode');
  });

  it('reads master order headers without renaming the sheet columns', () => {
    const order = toKitchenOrder({
      id: 'ord_1',
      retreatId: 'ret_1',
      poCode: '400',
      status: 'draft',
      deliveryDate: '2027-01-09',
      notes: 'Kitchen PO',
    });
    expect(order.poNumber).toBe('400');
    const line = toOrderLine({
      id: 'orl_1',
      orderId: 'ord_1',
      ingredientId: 'ing_1',
      source: '1234567',
      qtyOrdered: '3',
      orderUnit: 'case',
      notes: 'two extra',
    });
    expect(line.quantity).toBe(3);
    expect(line.unit).toBe('CS');
    expect(line.productNumber).toBe('1234567');
    expect(line.note).toBe('two extra');
  });

  it('keeps a Winter season and a 2027.0 year readable', () => {
    const retreat = toRetreat({
      id: 'ret_old',
      name: 'Old winter',
      startDate: '2026-12-01',
      endDate: '2026-12-03',
      season: 'Winter',
      year: '2027.0',
    });
    expect(retreat.season).toBe('Winter');
    expect(retreat.year).toBe('2027');
    expect(isKnownSeason('Winter')).toBe(true);
    expect(SEASONS).toEqual(['Spring', 'Summer', 'Fall']);
    expect(seasonForMonth(1)).toBe('');
    expect(yearChoices(new Date(2027, 0, 1)).includes('2027')).toBe(true);
  });
});

describe('recipe steps and placeholders', () => {
  it('orders RecipeSteps by step number and falls back to instructions', () => {
    const data = emptyKitchen();
    data.recipeSteps = [
      { id: 'rst_2', recipeId: 'rec_1', stepNumber: 2, label: 'Second', text: 'Add cream.', minutes: 0, station: '', canRunParallel: '', dependsOnStepId: '', ingredientIds: '', updatedAt: '', donenessCue: '', targetTempF: 0, activeMinutes: 0, warning: '', altitudeNote: '', parallelNote: '' },
      { id: 'rst_1', recipeId: 'rec_1', stepNumber: 1, label: 'First', text: 'Melt butter.', minutes: 0, station: '', canRunParallel: '', dependsOnStepId: '', ingredientIds: '', updatedAt: '', donenessCue: '', targetTempF: 0, activeMinutes: 0, warning: '', altitudeNote: '', parallelNote: '' },
    ];
    expect(stepsForRecipe(data, 'rec_1').map((step) => step.text)).toEqual(['Melt butter.', 'Add cream.']);
    expect(displaySteps(data, 'rec_1', 'Ignore this')).toEqual(['Melt butter.', 'Add cream.']);
    expect(displaySteps(data, 'rec_missing', 'Wash lettuce.\nToss.')).toEqual(['Wash lettuce.', 'Toss.']);
    expect(displaySteps(data, 'rec_missing', '')).toEqual([]);
    expect(stepLeadLabel('Pan the links', 'Place frozen sausages on sheet pans.')).toBe('Pan the links');
    expect(stepLeadLabel('', 'Preheat Alto Shaam to 350: then load the pans.')).toBe('Preheat Alto Shaam to 350');
  });

  it('marks placeholder recipes and inactive meal blocks', () => {
    expect(isPlaceholderRecipe({ notes: 'placeholder – no recipe file' })).toBe(true);
    expect(isPlaceholderRecipe({ notes: 'Source: DINNER/Rolls.xlsx' })).toBe(false);
    expect(isInactiveTemplate({ active: 'no' })).toBe(true);
    expect(isInactiveTemplate({ active: 'yes' })).toBe(false);
    expect(isInactiveTemplate({ active: '' })).toBe(false);
  });
});

describe('prep page master data', () => {
  it('shows meal-block dietary lines and numbered steps after the regular dishes', () => {
    const data = emptyKitchen();
    const retreat = { ...blankRetreat(), id: 'ret_1', name: 'Josh Lindsey Event', startDate: '2027-01-08', endDate: '2027-01-10', season: 'Spring', year: '2027', guestCount: 38, staffCount: 10 };
    data.retreats = [retreat];
    data.recipes = [
      { ...blankRecipe(), id: 'rec_sauce', name: 'Spaghetti Sauce', instructions: 'Old text' },
      { ...blankRecipe(), id: 'rec_gf', name: 'GF French Toast', notes: 'placeholder – no recipe file' },
    ];
    data.recipeSteps = [
      { id: 'rst_1', recipeId: 'rec_sauce', stepNumber: 1, label: 'Brown', text: 'Brown the meat.', minutes: 0, station: '', canRunParallel: '', dependsOnStepId: '', ingredientIds: '', updatedAt: '', donenessCue: '', targetTempF: 0, activeMinutes: 0, warning: '', altitudeNote: '', parallelNote: '' },
    ];
    data.mealTemplates = [{ ...blankTemplate(), id: 'tpl_1', name: 'French Toast', active: 'yes' }];
    data.mealTemplateItems = [
      { id: 'tli_d', templateId: 'tpl_1', recipeId: 'rec_gf', role: 'bread', sortOrder: 1, notes: '', dietaryTag: 'gf', lineType: 'dietary' },
    ];
    data.mealTemplatePrepSteps = [
      { id: 'mtp_1', templateId: 'tpl_1', sortOrder: 1, when: 'Day Of', offsetMinutes: 120, task: 'Turn on the oven', ovenTemp: 350, assignedCook: 'Lead', notes: '', updatedAt: '', recipeStepId: '', station: '' },
    ];
    const meal = {
      id: 'rml_1',
      retreatId: 'ret_1',
      date: '2027-01-09',
      mealSlot: 'breakfast',
      templateId: 'tpl_1',
      name: 'French Toast',
      guestOverride: '',
      staffOverride: '',
      notes: '',
      sortOrder: 1,
      serveTime: '08:00',
      drinks: '',
    };
    data.retreatMeals = [meal];
    data.retreatMealItems = [
      { id: 'rmi_1', retreatMealId: 'rml_1', recipeId: 'rec_sauce', role: 'main', sortOrder: 10, sourceTemplateId: 'tpl_1', sourceTemplateItemId: '', swappedFromRecipeId: '', notes: '', dietaryTag: '', isCustom: '', customLabel: '' },
    ];

    const dishes = recipeCardDishes(data, retreat, meal);
    expect(dishes[0]?.steps).toEqual(['Brown the meat.']);
    expect(dishes.at(-1)?.name).toBe('GF French Toast');
    expect(dishes.at(-1)?.dietary).toBe(true);
    expect(dishes.at(-1)?.placeholder).toBe(true);

    const dietary = dietaryServingLines(data, retreat, meal);
    expect(dietary.some((row) => row.label.includes('GF French Toast'))).toBe(true);

    const clock = mealPrepClock(data, retreat, meal);
    expect(clock.some((step) => step.task.includes('Turn on the oven'))).toBe(true);
    expect(clock.at(-1)?.task).toBe('Serve');
  });

  it('shows a repeated dietary recipe once and keeps the dietary line', () => {
    const data = emptyKitchen();
    const retreat = { ...blankRetreat(), id: 'ret_1', name: 'Josh Lindsey Event', startDate: '2027-01-09', endDate: '2027-01-09', season: 'Spring', year: '2027', guestCount: 38, staffCount: 10 };
    data.retreats = [retreat];
    data.recipes = [
      { ...blankRecipe(), id: 'rec_toast', name: 'French Toast', instructions: 'Dip and cook.' },
      { ...blankRecipe(), id: 'rec_sausage', name: 'Sausage Links', instructions: 'Cook the links.' },
      { ...blankRecipe(), id: 'rec_gf', name: 'GF French Toast', notes: 'placeholder – no recipe file' },
    ];
    data.recipeSteps = [
      { id: 'rst_1', recipeId: 'rec_sausage', stepNumber: 1, label: 'Pan the links', text: 'Place frozen sausages on sheet pans.', minutes: 0, station: '', canRunParallel: '', dependsOnStepId: '', ingredientIds: '', updatedAt: '', donenessCue: '', targetTempF: 0, activeMinutes: 0, warning: '', altitudeNote: '', parallelNote: '' },
    ];
    data.mealTemplates = [{ ...blankTemplate(), id: 'tpl_1', name: 'French Toast', active: 'yes' }];
    data.mealTemplateItems = [
      { id: 'tli_toast', templateId: 'tpl_1', recipeId: 'rec_toast', role: 'main', sortOrder: 1, notes: '', dietaryTag: '', lineType: 'main' },
      { id: 'tli_main', templateId: 'tpl_1', recipeId: 'rec_sausage', role: 'side', sortOrder: 2, notes: '', dietaryTag: '', lineType: 'main' },
      { id: 'tli_diet', templateId: 'tpl_1', recipeId: 'rec_sausage', role: 'side', sortOrder: 2, notes: '', dietaryTag: '', lineType: 'dietary' },
      { id: 'tli_gf', templateId: 'tpl_1', recipeId: 'rec_gf', role: 'bread', sortOrder: 3, notes: '', dietaryTag: 'gf', lineType: 'dietary' },
    ];
    const meal = {
      id: 'rml_1',
      retreatId: 'ret_1',
      date: '2027-01-09',
      mealSlot: 'breakfast',
      templateId: 'tpl_1',
      name: 'French Toast',
      guestOverride: '',
      staffOverride: '',
      notes: '',
      sortOrder: 1,
      serveTime: '08:00',
      drinks: '',
    };
    data.retreatMeals = [meal];
    data.retreatMealItems = [
      { id: 'rmi_1', retreatMealId: 'rml_1', recipeId: 'rec_sausage', role: 'side', sortOrder: 10, sourceTemplateId: 'tpl_1', sourceTemplateItemId: '', swappedFromRecipeId: '', notes: '', dietaryTag: '', isCustom: '', customLabel: '' },
    ];

    const dishes = recipeCardDishes(data, retreat, meal);
    expect(dishes.filter((dish) => dish.id === 'rec_sausage')).toHaveLength(2);
    const board = buildPrepBoard(data, retreat, meal);
    expect(board.cards.filter((dish) => dish.id === 'rec_sausage')).toHaveLength(1);
    expect(board.cards.find((dish) => dish.id === 'rec_toast')?.dietarySwaps.map((swap) => swap.label)).toEqual(['GF French Toast']);

    const dietary = dietaryServingLines(data, retreat, meal);
    expect(dietary.some((row) => row.label === 'Sausage Links, dietary: same recipe as main')).toBe(true);
    expect(dietary.some((row) => row.label.includes('GF French Toast'))).toBe(true);
  });

  it('scales prep amounts, flags a bad unit, and parks assemble-only dishes', () => {
    const data = emptyKitchen();
    const retreat = { ...blankRetreat(), id: 'ret_1', guestCount: 10, staffCount: 2, season: 'Spring', year: '2027' };
    data.retreats = [retreat];
    data.ingredients = [{ id: 'ing_s', name: 'Sausage Links', category: '', defaultUnit: '', allergens: '', notes: '', createdAt: '', updatedAt: '', altitudeRole: '', itemNumber: '', packSize: '', packUnit: '', casePrice: '', vendor: '', storageLocation: '', foodRole: '' }];
    data.recipes = [
      { ...blankRecipe(), id: 'rec_sausage', name: 'Sausage Links', instructions: 'Cook.' },
      { ...blankRecipe(), id: 'rec_apple', name: 'Apple sauce', notes: 'placeholder – no recipe file' },
    ];
    data.recipeIngredients = [
      { id: 'rli_1', recipeId: 'rec_sausage', ingredientId: 'ing_s', amountPerServing: 0.5, unit: 'lb', prepNote: '', sortOrder: 1, yieldPercent: 100 },
    ];
    const meal = {
      id: 'rml_1', retreatId: 'ret_1', date: '2027-01-09', mealSlot: 'breakfast', templateId: '', name: 'Breakfast',
      guestOverride: '', staffOverride: '', notes: '', sortOrder: 1, serveTime: '08:00', drinks: '',
    };
    data.retreatMeals = [meal];
    data.retreatMealItems = [
      { id: 'rmi_1', retreatMealId: 'rml_1', recipeId: 'rec_sausage', role: 'side', sortOrder: 10, sourceTemplateId: '', sourceTemplateItemId: '', swappedFromRecipeId: '', notes: '', dietaryTag: '', isCustom: '', customLabel: '' },
      { id: 'rmi_2', retreatMealId: 'rml_1', recipeId: 'rec_apple', role: 'side', sortOrder: 20, sourceTemplateId: '', sourceTemplateItemId: '', swappedFromRecipeId: '', notes: '', dietaryTag: '', isCustom: '', customLabel: '' },
    ];
    const board = buildPrepBoard(data, retreat, meal);
    expect(board.cards[0]?.ingredientLines[0]?.amountLabel).toBe('6 lb');
    expect(board.setOut.map((item) => item.name)).toEqual(['Apple sauce']);

    data.recipeIngredients[0]!.unit = '0.185';
    const flagged = buildPrepBoard(data, retreat, meal);
    expect(flagged.cards[0]?.ingredientLines[0]?.checkUnit).toBe(true);
    expect(flagged.cards[0]?.ingredientLines[0]?.amountLabel).toContain('0.185');
  });
});

describe('step amount injection', () => {
  const eggs = { name: 'Eggs', amountLabel: '96', scaledAmount: 96, checkUnit: false, note: '' };
  const links = { name: 'Sausage Links', amountLabel: '6 lb', scaledAmount: 6, checkUnit: false, note: '' };

  it('matches an ingredient name and leaves unmatched text alone', () => {
    const matched = injectStepAmounts('Crack and whisk eggs', [eggs]);
    expect(matched.filter((part) => part.chip).map((part) => part.text)).toEqual(['96']);
    expect(matched.map((part) => part.text).join('')).toBe('Crack and whisk 96 eggs');
    expect(injectStepAmounts('Turn on the oven', [eggs])).toEqual([{ text: 'Turn on the oven' }]);
  });

  it('replaces a hard-coded number beside the ingredient and scales when the line doubles', () => {
    const replaced = injectStepAmounts('Crack 12 eggs into a bowl', [eggs]);
    expect(replaced.map((part) => part.text).join('')).toBe('Crack 96 eggs into a bowl');
    const doubled = injectStepAmounts('Crack and whisk eggs', [{ ...eggs, amountLabel: '192', scaledAmount: 192 }]);
    expect(doubled.filter((part) => part.chip)[0]?.text).toBe('192');
  });

  it('keeps the check-unit tag on an injected amount and prefers the longest name', () => {
    const flagged = injectStepAmounts('Pan the sausage links', [{ ...links, amountLabel: '0.09 0.185', checkUnit: true }]);
    expect(flagged.find((part) => part.chip)?.checkUnit).toBe(true);
    expect(flagged.find((part) => part.chip)?.text).toBe('0.09 0.185');
  });
});

describe('master load', () => {
  it('loads RecipeSteps from a sheet tab with more than a short sample', async () => {
    const store = new MemoryTableStore();
    const repo = new KitchenRepository(store);
    await repo.ensureSchema();
    const headers = [...TABLE_HEADERS.RecipeSteps];
    const rows = [headers];
    for (let index = 1; index <= 12; index += 1) {
      rows.push(headers.map((header) => (header === 'id' ? `rst_${index}` : header === 'recipeId' ? 'rec_1' : header === 'stepNumber' ? String(index) : header === 'text' ? `Step ${index}` : '')));
    }
    await store.writeTable('RecipeSteps', rows);
    const data = await repo.load();
    expect(data.recipeSteps).toHaveLength(12);
    expect(data.recipeSteps[0]?.id).toBe('rst_1');
  });
});

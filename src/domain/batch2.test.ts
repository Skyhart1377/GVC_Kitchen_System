import { describe, expect, it } from 'vitest';
import { MemoryTableStore } from '../data/memoryStore';
import { fromIngredient, toIngredient } from '../data/mappers';
import { KitchenRepository } from '../data/repository';
import { TABLE_HEADERS } from '../data/schema';
import { presentMeal } from './archive';
import { countStack, retreatDays, serveTime } from './calendar';
import { blankGroup, blankIngredient, blankRecipe, blankRetreat } from './drafts';
import { emptyKitchen } from './models';
import { portionFactor } from './groups';
import { buildGrocery } from './ordering';
import { joinStorage, splitStorage } from './storage';

describe('storage values stay as typed', () => {
  it('shows a custom place as Other and writes the original text back', () => {
    expect(splitStorage('Pantry')).toEqual({ preset: 'Other', custom: 'Pantry' });
    expect(splitStorage('Fridge')).toEqual({ preset: 'Fridge', custom: '' });
    expect(joinStorage('Other', 'Pantry')).toBe('Pantry');
    expect(joinStorage('Dry-Storage', 'ignored')).toBe('Dry-Storage');
    const row = fromIngredient({ ...blankIngredient(), id: 'ing_1', name: 'Rice', storageLocation: 'Pantry' });
    expect(row.storageLocation).toBe('Pantry');
    expect(toIngredient(row).storageLocation).toBe('Pantry');
  });
});

describe('portion factors', () => {
  it('uses 1.0 when a factor is blank and multiplies a matching food role', () => {
    const profile = { ...blankGroup(), proteinFactor: 1.5, starchFactor: 0 };
    expect(portionFactor(profile, 'protein')).toBe(1.5);
    expect(portionFactor(profile, 'starch')).toBe(1);
    expect(portionFactor(profile, '')).toBe(1);
    expect(portionFactor(undefined, 'protein')).toBe(1);

    const data = emptyKitchen();
    data.groupProfiles.push(profile);
    data.ingredients.push({ ...blankIngredient(), id: 'ing_1', name: 'Beef', foodRole: 'protein' });
    data.recipes.push({ ...blankRecipe(), id: 'rec_1', name: 'Roast', servings: 1 });
    data.recipeIngredients.push({
      id: 'rli_1',
      recipeId: 'rec_1',
      ingredientId: 'ing_1',
      amountPerServing: 1,
      unit: 'lb',
      prepNote: '',
      sortOrder: 10,
      yieldPercent: 100,
    });
    data.retreats.push({
      ...blankRetreat(),
      id: 'ret_1',
      name: 'Youth',
      guestCount: 10,
      staffCount: 0,
      groupProfileId: profile.id,
      startDate: '2027-03-12',
      endDate: '2027-03-14',
      season: 'Spring',
      year: '2027',
    });
    data.retreatMeals.push({
      id: 'rml_1',
      retreatId: 'ret_1',
      date: '2027-03-12',
      mealSlot: 'dinner',
      templateId: '',
      name: 'Roast',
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
      recipeId: 'rec_1',
      role: 'main',
      sortOrder: 10,
      sourceTemplateId: '',
      sourceTemplateItemId: '',
      swappedFromRecipeId: '',
      notes: '',
      dietaryTag: '',
      isCustom: '',
      customLabel: '',
    });
    const retreat = data.retreats[0];
    const meal = data.retreatMeals[0];
    if (!retreat || !meal) throw new Error('missing');
    expect(presentMeal(data, retreat, meal).dishes[0]?.rows[0]?.totalLabel).toBe('15 lb');
    expect(buildGrocery(data, retreat)[0]?.amount).toBe(15);
  });
});

describe('retreat calendar', () => {
  it('keeps only the retreat days and falls back to adult = guests', () => {
    const retreat = {
      ...blankRetreat(),
      startDate: '2027-03-12',
      endDate: '2027-03-14',
      guestCount: 40,
      staffCount: 8,
      breakfastTime: '7:30 AM',
    };
    expect(retreatDays(retreat)).toEqual(['2027-03-12', '2027-03-13', '2027-03-14']);
    expect(countStack(retreat)).toEqual({ adult: 40, youth: 0, staff: 8, total: 48 });
    expect(countStack({ ...retreat, adultCount: 30, youthCount: 10 })).toEqual({ adult: 30, youth: 10, staff: 8, total: 48 });
    expect(countStack({ ...retreat, staffCount: 0, volunteerCount: 4, summerStaffCount: 2 }).staff).toBe(6);
    expect(serveTime(retreat, 'breakfast')).toBe('7:30 AM');
    expect(serveTime(retreat, 'lunch')).toBe('12:00 PM');
    expect(serveTime(retreat, 'dinner', { serveTime: '5:30 PM' })).toBe('5:30 PM');
  });
});

describe('additive group and retreat columns', () => {
  it('appends new headers after the columns that already exist', () => {
    expect(TABLE_HEADERS.GroupProfiles.slice(0, 4)).toEqual(['id', 'name', 'proteinFactor', 'notes']);
    expect(TABLE_HEADERS.GroupProfiles.at(-1)).toBe('portionAdjustments');
    const gf = TABLE_HEADERS.Retreats.indexOf('gfDfCount');
    expect(TABLE_HEADERS.Retreats[gf + 1]).toBe('groupProfileId');
    expect(TABLE_HEADERS.Retreats[gf + 2]).toBe('eventType');
    expect(TABLE_HEADERS.Retreats.includes('snackTime')).toBe(true);
    expect(TABLE_HEADERS.Retreats.at(-1)).toBe('active');
    expect(TABLE_HEADERS.RetreatMeals.includes('serveTime')).toBe(true);
    expect(TABLE_HEADERS.RetreatMeals.at(-1)).toBe('updatedAt');
    expect(TABLE_HEADERS.Ingredients.includes('foodRole')).toBe(true);
    expect(TABLE_HEADERS.Ingredients.at(-1)).toBe('active');
  });

  it('adds group columns at the end of a hand-built tab', async () => {
    const store = new MemoryTableStore();
    store.loadSnapshot({
      GroupProfiles: [
        ['id', 'name', 'proteinFactor', 'notes'],
        ['grp_old', 'Church', '1.1', 'quiet'],
      ],
    });
    const repo = new KitchenRepository(store);
    await repo.ensureSchema();
    const grid = await store.readTable('GroupProfiles');
    expect(grid[0]?.slice(0, 4)).toEqual(['id', 'name', 'proteinFactor', 'notes']);
    expect(grid[1]?.[1]).toBe('Church');
    expect(grid[1]?.[2]).toBe('1.1');
    expect(grid[0]).toContain('starchFactor');
    await repo.saveGroupProfile({ ...blankGroup(), id: 'grp_1', name: 'Youth camp', proteinFactor: 1.25, ageMix: 'Youth' });
    const book = await repo.load();
    expect(book.groupProfiles.find((profile) => profile.id === 'grp_1')?.proteinFactor).toBe(1.25);
    expect(book.groupProfiles.find((profile) => profile.id === 'grp_old')?.notes).toBe('quiet');
  });
});

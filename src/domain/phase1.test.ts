import { describe, expect, it } from 'vitest';
import { blankRetreat } from './drafts';
import {
  backwardsTimeline,
  laterToday,
  lineCost,
  overlapsWeek,
  prepReminders,
  rawAmount,
  varietyWarnings,
  weekContaining,
} from './phase1';
import type { RetreatMeal, RetreatMealItem } from './models';

describe('phase 1 kitchen math', () => {
  it('turns cooked weight into the amount to buy when there is trim loss', () => {
    expect(rawAmount(8, 80)).toBe(10);
    expect(rawAmount(8, 100)).toBe(8);
  });

  it('prices a line only when the units match', () => {
    expect(lineCost({ amount: 10, unit: 'lb', packUnit: 'lb', casePrice: '40', packSize: '20', yieldPercent: 100 })).toBe(20);
    expect(lineCost({ amount: 10, unit: 'lb', packUnit: 'case', casePrice: '40', packSize: '1', yieldPercent: 100 })).toBeNull();
  });

  it('walks the cook clock backward from the serve time', () => {
    const steps = backwardsTimeline('12:00', [
      { name: 'Chicken', cookMinutes: 45, warmHold: false },
      { name: 'Rolls', cookMinutes: 15, warmHold: true },
    ]);
    expect(steps.map((step) => step.text)).toEqual(['Start Chicken', 'Move Rolls to warm hold', 'Serve']);
    expect(steps[0]?.at).toBe('11:15 AM');
  });

  it('reminds Scott to thaw before the meal, and flags a repeated protein', () => {
    const reminders = prepReminders({
      today: '2027-03-12',
      retreats: [{ ...blankRetreat(), id: 'ret', name: 'Spring', archivedAt: '' }],
      meals: [{ id: 'rml', retreatId: 'ret', date: '2027-03-14', name: 'Dinner', mealSlot: 'dinner' }],
      items: [{ retreatMealId: 'rml', recipeId: 'rec', isCustom: '' }],
      recipes: [{ id: 'rec', name: 'Roast', leadHours: 48, leadNote: 'Thaw' }],
    });
    expect(reminders[0]?.text).toMatch(/Thaw by Sun Mar 14/);

    const meals: RetreatMeal[] = [
      { id: 'a', retreatId: 'ret', date: '2027-03-14', mealSlot: 'lunch', templateId: '', name: 'Lunch', guestOverride: '', staffOverride: '', notes: '', sortOrder: 1, serveTime: '', drinks: '' },
      { id: 'b', retreatId: 'ret', date: '2027-03-14', mealSlot: 'dinner', templateId: '', name: 'Dinner', guestOverride: '', staffOverride: '', notes: '', sortOrder: 2, serveTime: '', drinks: '' },
    ];
    const items: RetreatMealItem[] = [
      { id: '1', retreatMealId: 'a', recipeId: 'rec', role: 'main', sortOrder: 1, sourceTemplateId: '', sourceTemplateItemId: '', swappedFromRecipeId: '', notes: '', dietaryTag: '', isCustom: '', customLabel: '' },
      { id: '2', retreatMealId: 'b', recipeId: 'rec', role: 'main', sortOrder: 1, sourceTemplateId: '', sourceTemplateItemId: '', swappedFromRecipeId: '', notes: '', dietaryTag: '', isCustom: '', customLabel: '' },
    ];
    const warnings = varietyWarnings({
      meals,
      items,
      lines: [{ id: 'l', recipeId: 'rec', ingredientId: 'ing', amountPerServing: 1, unit: 'lb', prepNote: '', sortOrder: 1, yieldPercent: 100 }],
      ingredients: [{ id: 'ing', name: 'Chicken', foodRole: 'protein' }],
    });
    expect(warnings[0]).toMatch(/Chicken is a protein/);
  });

  it('names the extra to prep when the same food returns later today', () => {
    const lunch: RetreatMeal = { id: 'a', retreatId: 'ret', date: '2027-03-14', mealSlot: 'lunch', templateId: '', name: 'Lunch', guestOverride: '', staffOverride: '', notes: '', sortOrder: 1, serveTime: '', drinks: '' };
    const dinner: RetreatMeal = { ...lunch, id: 'b', mealSlot: 'dinner', name: 'Dinner' };
    const items: RetreatMealItem[] = [
      { id: '1', retreatMealId: 'a', recipeId: 'rec', role: 'main', sortOrder: 1, sourceTemplateId: '', sourceTemplateItemId: '', swappedFromRecipeId: '', notes: '', dietaryTag: '', isCustom: '', customLabel: '' },
      { id: '2', retreatMealId: 'b', recipeId: 'rec', role: 'main', sortOrder: 1, sourceTemplateId: '', sourceTemplateItemId: '', swappedFromRecipeId: '', notes: '', dietaryTag: '', isCustom: '', customLabel: '' },
    ];
    const later = laterToday({
      meal: lunch,
      dayMeals: [lunch, dinner],
      items,
      lines: [{ id: 'l', recipeId: 'rec', ingredientId: 'ing', amountPerServing: 0.25, unit: 'lb', prepNote: '', sortOrder: 1, yieldPercent: 100 }],
      ingredients: [{ id: 'ing', name: 'Carrots' }],
      peopleFor: () => 8,
    });
    expect(later[0]?.name).toBe('Carrots');
    expect(later[0]?.laterLabel).toBe('2 lb');
  });

  it('finds the Sunday-Saturday week around a Wednesday', () => {
    expect(weekContaining('2027-03-17')).toEqual({ start: '2027-03-14', end: '2027-03-20' });
    expect(overlapsWeek({ startDate: '2027-03-19', endDate: '2027-03-21' }, '2027-03-14', '2027-03-20')).toBe(true);
    expect(overlapsWeek({ startDate: '2027-04-01', endDate: '2027-04-03' }, '2027-03-14', '2027-03-20')).toBe(false);
  });
});

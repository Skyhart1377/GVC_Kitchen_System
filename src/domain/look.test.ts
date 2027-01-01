import { describe, expect, it } from 'vitest';
import { daysWithMeals, mealCellTotal } from './calendar';
import { fitGuestMenu, GUEST_FONT_FLOOR_PT, glutenFreeSwapName, guestMenuSpanLabel } from './guestMenu';
import { emptyKitchen } from './models';
import { blankRecipe, blankRetreat } from './drafts';
import { nextRetreatMeal, retreatDayProgress } from './home';
import type { RetreatMeal } from './models';
import { samplePinesDates } from '../data/samplePractice';

function meal(partial: Partial<RetreatMeal> & Pick<RetreatMeal, 'id' | 'date' | 'mealSlot'>): RetreatMeal {
  return {
    retreatId: 'ret_sample_pines',
    templateId: '',
    name: '',
    guestOverride: '',
    staffOverride: '',
    notes: '',
    sortOrder: 0,
    serveTime: '',
    drinks: '',
    ...partial,
  };
}

describe('home day and next meal', () => {
  const retreat = {
    ...blankRetreat(),
    id: 'ret_sample_pines',
    name: 'Sample Pines Retreat',
    startDate: '2026-12-25',
    endDate: '2026-12-28',
    breakfastTime: '',
    lunchTime: '',
    dinnerTime: '',
    snackTime: '',
  };

  it('counts Day X of Y from the start date through the end date', () => {
    expect(retreatDayProgress(retreat, '2026-12-25')).toEqual({ day: 1, of: 4 });
    expect(retreatDayProgress(retreat, '2026-12-27')).toEqual({ day: 3, of: 4 });
    expect(retreatDayProgress(retreat, '2026-12-28')).toEqual({ day: 4, of: 4 });
    expect(retreatDayProgress(retreat, '2026-12-24')).toBeNull();
    expect(retreatDayProgress(retreat, '2026-12-29')).toBeNull();
  });

  it('picks the next meal by date and serve time', () => {
    const meals = [
      meal({ id: 'fri', date: '2026-12-25', mealSlot: 'dinner', name: 'Chili supper' }),
      meal({ id: 'sun-b', date: '2026-12-27', mealSlot: 'breakfast', name: 'Sunday breakfast' }),
      meal({ id: 'sun-l', date: '2026-12-27', mealSlot: 'lunch', name: 'Sunday lunch' }),
      meal({ id: 'mon', date: '2026-12-28', mealSlot: 'breakfast', name: 'Monday breakfast' }),
    ];
    expect(nextRetreatMeal(retreat, meals, '2026-12-25', 10 * 60)?.id).toBe('fri');
    expect(nextRetreatMeal(retreat, meals, '2026-12-25', 19 * 60)?.id).toBe('sun-b');
    expect(nextRetreatMeal(retreat, meals, '2026-12-26', 9 * 60)?.id).toBe('sun-b');
    expect(nextRetreatMeal(retreat, meals, '2026-12-27', 9 * 60)?.id).toBe('sun-l');
    expect(nextRetreatMeal(retreat, meals, '2026-12-28', 10 * 60)).toBeNull();
  });
});

describe('calendar cell totals', () => {
  it('shows guests plus staff for the meal, including a meal override', () => {
    const retreat = {
      ...blankRetreat(),
      guestCount: 40,
      staffCount: 6,
      adultCount: 28,
      youthCount: 12,
    };
    expect(mealCellTotal(retreat)).toBe(46);
    expect(mealCellTotal(retreat, { guestOverride: '', staffOverride: '' })).toBe(46);
    expect(mealCellTotal(retreat, { guestOverride: '20', staffOverride: '4' })).toBe(24);
  });
});

describe('hide empty calendar days', () => {
  it('keeps only days that have a meal, so Saturday drops out', () => {
    const dates = ['2026-12-25', '2026-12-26', '2026-12-27', '2026-12-28'];
    const meals = [
      { date: '2026-12-25' },
      { date: '2026-12-27' },
      { date: '2026-12-28' },
    ];
    expect(daysWithMeals(dates, meals)).toEqual(['2026-12-25', '2026-12-27', '2026-12-28']);
  });
});

describe('guest menu fit', () => {
  it('keeps a short weekend menu at the starting type size', () => {
    const fit = fitGuestMenu({ dayCount: 3, mealRows: 4, maxCellLines: 6, showDrinks: true });
    expect(fit.fits).toBe(true);
    expect(fit.fontPt).toBe(11);
  });

  it('shrinks a busy six-day menu and never drops below the 7pt floor', () => {
    const fit = fitGuestMenu({ dayCount: 6, mealRows: 4, maxCellLines: 10, showDrinks: true });
    expect(fit.fontPt).toBeGreaterThanOrEqual(GUEST_FONT_FLOOR_PT);
    expect(fit.fontPt).toBeLessThan(11);
    expect(fit.fits).toBe(true);
  });

  it('warns instead of cutting when even the floor cannot fit', () => {
    const fit = fitGuestMenu({ dayCount: 6, mealRows: 4, maxCellLines: 40, showDrinks: true });
    expect(fit.fontPt).toBe(GUEST_FONT_FLOOR_PT);
    expect(fit.fits).toBe(false);
  });

  it('names the menu from the first and last meal days', () => {
    expect(guestMenuSpanLabel(['2027-01-08', '2027-01-09', '2027-01-10'])).toBe('Fri – Sun Menu');
  });

  it('uses the gluten-free swap recipe name and stays blank without a swap', () => {
    const data = emptyKitchen();
    const retreat = { ...blankRetreat(), id: 'ret', archivedAt: '' };
    data.recipes.push(
      { ...blankRecipe(), id: 'bun', name: 'Burger bun' },
      { ...blankRecipe(), id: 'gfbun', name: 'Gluten-free bun' },
    );
    data.recipeSwaps.push({ id: 'swp', recipeId: 'bun', dietaryTag: 'gf', swapRecipeId: 'gfbun', guestLabel: '' });
    expect(glutenFreeSwapName(data, retreat, 'bun')).toBe('Gluten-free bun');
    data.recipeSwaps[0]!.guestLabel = 'GF bun';
    expect(glutenFreeSwapName(data, retreat, 'bun')).toBe('GF bun');
    expect(glutenFreeSwapName(data, retreat, 'gfbun')).toBe('');
  });
});

describe('sample pines dates', () => {
  it('lands on Friday through Monday and can include a midweek today', () => {
    const thursday = samplePinesDates('2026-12-31');
    expect(thursday.friday).toBe('2027-01-01');
    expect(thursday.saturday).toBe('2027-01-02');
    expect(thursday.sunday).toBe('2027-01-03');
    expect(thursday.monday).toBe('2027-01-04');
    expect(thursday.startDate).toBe('2026-12-31');
    expect(thursday.endDate).toBe('2027-01-04');

    const sunday = samplePinesDates('2027-01-03');
    expect(sunday.startDate).toBe('2027-01-01');
    expect(sunday.endDate).toBe('2027-01-04');
  });
});

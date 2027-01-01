import { describe, expect, it } from 'vitest';
import { blankRetreat } from './drafts';
import { buildGuestMenu, guestSlotEmpty } from './guestMenu';
import { nextMealDayLine } from './home';
import {
  countChafers,
  defaultChafer,
  resolvedChafer,
  splitByChef,
  type RecipeCardDish,
  type ServingLine,
} from './mealPrep';
import { emptyKitchen } from './models';
import { dietaryChips } from './scaling';
import type { RetreatMeal } from './models';

function line(partial: Partial<ServingLine> & Pick<ServingLine, 'id' | 'chafer' | 'panSize'>): ServingLine {
  return {
    recipeId: partial.id,
    name: partial.id,
    role: 'main',
    dietaryTag: '',
    servedIn: '',
    temp: '',
    utensil: '',
    utensilQty: '',
    dietary: false,
    ...partial,
  };
}

describe('chafer counting', () => {
  it('defaults Sterno to Hot and Iced to Cold, and lets a typed None win', () => {
    expect(defaultChafer('Sterno')).toBe('Hot');
    expect(defaultChafer('Iced')).toBe('Cold');
    expect(defaultChafer('Room')).toBe('None');
    expect(resolvedChafer('Iced', '')).toBe('Cold');
    expect(resolvedChafer('Iced', 'None')).toBe('None');
  });

  it('counts Full as 1 and Half as 0.5, and splits Hot from Cold', () => {
    const both = countChafers([
      line({ id: 'roast', chafer: 'Hot', panSize: 'Full' }),
      line({ id: 'potato', chafer: 'Hot', panSize: 'Half' }),
      line({ id: 'salad', chafer: 'Cold', panSize: 'Full' }),
      line({ id: 'bun', chafer: 'None', panSize: 'Full' }),
    ]);
    expect(both).toEqual({ hot: 1.5, cold: 1, label: 'Hot: 1.5 · Cold: 1' });

    const hotOnly = countChafers([line({ id: 'roast', chafer: 'Hot', panSize: 'Full' })]);
    expect(hotOnly.label).toBe('# of chafers: 1');
  });
});

describe('dietary tags', () => {
  it('shows every count above zero, including nut-free and a named Other, and hides zeros', () => {
    const retreat = {
      ...blankRetreat(),
      gfCount: 2,
      dfCount: 1,
      gfDfCount: 1,
      nutFreeCount: 1,
      vegetarianCount: 0,
      veganCount: 0,
      otherDietaryCount: 2,
      otherDietaryLabel: 'Peanut allergy',
    };
    expect(dietaryChips(retreat).map((chip) => `${chip.label} ${chip.count}`)).toEqual([
      'Gluten-free 3',
      'Dairy-free 2',
      'Both gluten-free and dairy-free 1',
      'Nut-free 1',
      'Peanut allergy 2',
    ]);
    expect(dietaryChips({ ...blankRetreat() })).toEqual([]);
    expect(dietaryChips({ ...blankRetreat(), otherDietaryCount: 1, otherDietaryLabel: '' })[0]?.label).toBe('Other');
  });
});

describe('guest PDF rows', () => {
  it('labels the snack row Evening snack with no time, and marks a slot empty across every day', () => {
    const data = emptyKitchen();
    const retreat = { ...blankRetreat(), id: 'ret', name: 'Pines', startDate: '2027-01-01', endDate: '2027-01-03' };
    data.retreats.push(retreat);
    data.retreatMeals.push({
      id: 'dinner',
      retreatId: 'ret',
      date: '2027-01-01',
      mealSlot: 'dinner',
      templateId: '',
      name: 'Chili supper',
      guestOverride: '',
      staffOverride: '',
      notes: '',
      sortOrder: 30,
      serveTime: '',
      drinks: '',
    });
    const model = buildGuestMenu(data, retreat);
    const snack = model.slots.find((slot) => slot.slot === 'snack');
    expect(snack).toEqual({ slot: 'snack', label: 'Evening snack', time: '' });
    expect(guestSlotEmpty(model, 'snack')).toBe(true);
    expect(guestSlotEmpty(model, 'dinner')).toBe(false);
  });
});

describe('chef split by dish', () => {
  const dishes: RecipeCardDish[] = [
    { id: 'roast', name: 'Beef roast', role: 'main', dietary: false, leadHours: 48, ovenTemp: 325, bakedGood: false, ingredients: [], ingredientLines: [], steps: [], stepViews: [], holding: '', placeholder: false, people: 0, pansLabel: '', timeLabel: '', dietarySwaps: [] },
    { id: 'potato', name: 'Roasted potatoes', role: 'side', dietary: false, leadHours: 0, ovenTemp: 400, bakedGood: false, ingredients: [], ingredientLines: [], steps: [], stepViews: [], holding: '', placeholder: false, people: 0, pansLabel: '', timeLabel: '', dietarySwaps: [] },
    { id: 'salad', name: 'Green salad', role: 'salad', dietary: false, leadHours: 0, ovenTemp: 0, bakedGood: false, ingredients: [], ingredientLines: [], steps: [], stepViews: [], holding: '', placeholder: false, people: 0, pansLabel: '', timeLabel: '', dietarySwaps: [] },
    { id: 'gf', name: 'Gluten-free bun', role: 'bread', dietary: true, leadHours: 0, ovenTemp: 0, bakedGood: false, ingredients: [], ingredientLines: [], steps: [], stepViews: [], holding: '', placeholder: false, people: 0, pansLabel: '', timeLabel: '', dietarySwaps: [] },
  ];

  it('keeps one list for 1 chef, splits oven work for 2, and adds dietary for 3+', () => {
    expect(splitByChef(dishes, 1)).toHaveLength(1);
    const two = splitByChef(dishes, 2);
    expect(two[0]?.dishes.map((dish) => dish.id)).toEqual(['roast', 'potato']);
    expect(two[1]?.dishes.map((dish) => dish.id)).toEqual(['salad', 'gf']);
    const three = splitByChef(dishes, 3);
    expect(three[2]?.dishes.map((dish) => dish.id)).toEqual(['gf']);
    expect(three[1]?.dishes.map((dish) => dish.id)).toEqual(['salad']);
  });
});

describe('next meal day labels', () => {
  const retreat = { ...blankRetreat(), breakfastTime: '', lunchTime: '', dinnerTime: '', snackTime: '' };
  const meal = (date: string, mealSlot: string): RetreatMeal => ({
    id: 'm',
    retreatId: 'ret',
    date,
    mealSlot,
    templateId: '',
    name: '',
    guestOverride: '',
    staffOverride: '',
    notes: '',
    sortOrder: 0,
    serveTime: '',
    drinks: '',
  });

  it('says Today or Tomorrow and always names the weekday date', () => {
    expect(nextMealDayLine(retreat, meal('2027-01-01', 'breakfast'), '2027-01-01')).toBe('Today · Fri Jan 1 · Breakfast 8:00 AM');
    expect(nextMealDayLine(retreat, meal('2027-01-01', 'breakfast'), '2026-12-31')).toBe('Tomorrow · Fri Jan 1 · Breakfast 8:00 AM');
  });
});


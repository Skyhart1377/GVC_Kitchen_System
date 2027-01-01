import { describe, expect, it } from 'vitest';
import { looksLikeEmail, parseSpreadsheetId, roleForEmail } from '../auth/access';
import { dateOrderProblem, eachDate, formatDate, seasonForMonth, spanTooLong } from './dates';
import { homeBoard, retreatTiming } from './home';
import { ingredientUsage, recipeUsage } from './links';
import { editDates, mealFromTemplate, scheduledDates, swapMealItem } from './menu';
import { blankRecipe, blankRetreat, blankTemplate } from './drafts';
import type { MealTemplateItem, RecipeIngredient, Retreat, RetreatMeal } from './models';
import { dietaryChips, mealHeadcount, scaleLines } from './scaling';
import { formatQuantity, tidyQuantity } from './units';
import { validateRetreat } from './validate';

function retreat(overrides: Partial<Retreat> = {}): Retreat {
  return {
    ...blankRetreat(),
    id: 'ret_test',
    name: 'Spring staff training',
    startDate: '2027-03-14',
    endDate: '2027-03-16',
    season: 'Spring',
    year: '2027',
    guestCount: 80,
    staffCount: 6,
    gfCount: 5,
    ...overrides,
  };
}

describe('headcount', () => {
  it('adds guests and staff and does not subtract dietary counts', () => {
    const count = mealHeadcount(retreat(), { guestOverride: '', staffOverride: '' });
    expect(count).toEqual({ guests: 80, staff: 6, total: 86, overridden: false });
    expect(dietaryChips(retreat()).some((chip) => chip.label === 'Gluten-free' && chip.count === 5)).toBe(true);
  });

  it('treats a blank meal override as the retreat count and zero as a real override', () => {
    expect(mealHeadcount(retreat(), { guestOverride: '40', staffOverride: '' })).toEqual({
      guests: 40,
      staff: 6,
      total: 46,
      overridden: true,
    });
    expect(mealHeadcount(retreat(), { guestOverride: '0', staffOverride: '0' }).total).toBe(0);
  });
});

describe('scaled amounts', () => {
  const line: RecipeIngredient = {
    id: 'rli_1',
    recipeId: 'rec_1',
    ingredientId: 'ing_1',
    amountPerServing: 2,
    unit: 'tbsp',
    prepNote: '',
    sortOrder: 10,
    yieldPercent: 100,
  };

  it('multiplies the per-serving amount by the people to feed', () => {
    const [scaled] = scaleLines([line], 24);
    expect(scaled?.totalAmount).toBe(48);
    expect(scaled?.totalLabel).toBe('3 cups');
  });

  it('tidies 48 tablespoons into 3 cups and leaves count units alone', () => {
    expect(formatQuantity(48, 'tbsp')).toBe('3 cups');
    expect(formatQuantity(1, 'cup')).toBe('1 cup');
    expect(formatQuantity(8, 'oz')).toBe('8 oz');
    expect(formatQuantity(2, 'lb')).toBe('2 lb');
    expect(tidyQuantity(0.5, 'lb')).toEqual({ amount: 8, unit: 'oz' });
    expect(formatQuantity(12, 'each')).toBe('12 each');
  });
});

describe('retreat menu links', () => {
  it('places a template as live recipe links and leaves the template unchanged when a side is swapped', () => {
    const template = { ...blankTemplate(), id: 'tpl_burger', name: 'Burger Bar' };
    const templateItems: MealTemplateItem[] = [
      { id: 'tli_1', templateId: template.id, recipeId: 'rec_burger', role: 'main', sortOrder: 10, notes: '', dietaryTag: '' },
      { id: 'tli_2', templateId: template.id, recipeId: 'rec_slaw', role: 'side', sortOrder: 20, notes: '', dietaryTag: '' },
    ];
    const snapshot = templateItems.map((item) => item.recipeId);
    const placed = mealFromTemplate({
      retreatId: 'ret_1',
      date: '2027-03-14',
      mealSlot: 'lunch',
      template,
      templateItems,
      newId: (() => {
        let n = 0;
        return (prefix: string) => `${prefix}_${++n}`;
      })(),
    });

    expect(placed.meal.templateId).toBe(template.id);
    expect(placed.items.map((item) => item.recipeId)).toEqual(['rec_burger', 'rec_slaw']);
    expect(placed.items[1]?.sourceTemplateItemId).toBe('tli_2');

    const swapped = swapMealItem(placed.items[1]!, 'rec_fries');
    expect(swapped.recipeId).toBe('rec_fries');
    expect(swapped.swappedFromRecipeId).toBe('rec_slaw');
    expect(templateItems.map((item) => item.recipeId)).toEqual(snapshot);

    const swappedAgain = swapMealItem(swapped, 'rec_salad');
    expect(swappedAgain.swappedFromRecipeId).toBe('rec_slaw');
    expect(swapMealItem(swappedAgain, 'rec_slaw').swappedFromRecipeId).toBe('');
  });

  it('shows only scheduled days in view mode and the full range in edit mode', () => {
    const group = retreat();
    const meals: RetreatMeal[] = [
      {
        id: 'rml_1',
        retreatId: group.id,
        date: '2027-03-15',
        mealSlot: 'dinner',
        templateId: '',
        name: 'Chili',
        guestOverride: '',
        staffOverride: '',
        notes: '',
        serveTime: '',
        drinks: '',
        sortOrder: 30,
      },
    ];
    expect(scheduledDates(meals)).toEqual(['2027-03-15']);
    expect(editDates(group)).toEqual(['2027-03-14', '2027-03-15', '2027-03-16']);
  });
});

describe('dates', () => {
  it('keeps a calendar date stable and suggests summer for July', () => {
    expect(formatDate('2027-01-01', false)).toBe('Jan 1, 2027');
    expect(seasonForMonth(7)).toBe('');
    expect(eachDate('2027-03-14', '2027-03-14')).toEqual(['2027-03-14']);
    expect(dateOrderProblem('2027-03-16', '2027-03-14')).toBe(true);
    expect(spanTooLong('2027-01-01', '2027-03-01')).toBe(true);
  });
});

describe('home board', () => {
  it('features an in-progress retreat and the next one', () => {
    const current = retreat({ id: 'now', startDate: '2027-03-10', endDate: '2027-03-20', name: 'Now' });
    const next = retreat({ id: 'next', startDate: '2027-04-02', endDate: '2027-04-04', name: 'Next' });
    const later = retreat({ id: 'later', startDate: '2027-05-01', endDate: '2027-05-03', name: 'Later' });
    const past = retreat({ id: 'past', startDate: '2026-11-01', endDate: '2026-11-03', name: 'Past' });
    const board = homeBoard([later, past, next, current], '2027-03-14');
    expect(board.featured.map((item) => item.id)).toEqual(['now', 'next']);
    expect(board.later.map((item) => item.id)).toEqual(['later']);
    expect(board.past.map((item) => item.id)).toEqual(['past']);
    expect(retreatTiming(current, '2027-03-14')).toBe('current');
  });
});

describe('access', () => {
  it('gives edit access to the owner email and to grandviewcamp.org accounts', () => {
    expect(roleForEmail('Scott@Camp.org', 'scott@camp.org')).toBe('owner');
    expect(roleForEmail('director@camp.org', 'scott@camp.org')).toBe('viewer');
    expect(roleForEmail('scott@camp.org', '')).toBe('viewer');
    expect(roleForEmail('matt@grandviewcamp.org', 'scott@grandviewcamp.org')).toBe('owner');
    expect(roleForEmail('rwilson@grandviewcamp.org', 'scott@grandviewcamp.org')).toBe('owner');
    expect(roleForEmail('scott@grandviewcamp.org', 'scott@grandviewcamp.org')).toBe('owner');
    expect(roleForEmail('Matt@GrandViewCamp.ORG', 'scott@grandviewcamp.org')).toBe('owner');
    expect(roleForEmail('cook@gmail.com', 'scott@grandviewcamp.org')).toBe('viewer');
    expect(roleForEmail('someone@grandviewcamp.org.evil.com', 'scott@grandviewcamp.org')).toBe('viewer');
    expect(roleForEmail('cook@notgrandviewcamp.org', 'scott@grandviewcamp.org')).toBe('viewer');
    expect(looksLikeEmail('scott@camp.org')).toBe(true);
    expect(looksLikeEmail('scott')).toBe(false);
  });

  it('pulls a spreadsheet id out of a full Google URL', () => {
    expect(parseSpreadsheetId('https://docs.google.com/spreadsheets/d/abc123_XYZ/edit#gid=0')).toBe('abc123_XYZ');
    expect(parseSpreadsheetId('  abc123  ')).toBe('abc123');
  });
});

describe('delete guards', () => {
  it('names the recipes that still use an ingredient', () => {
    const names = ingredientUsage('ing_salt', {
      ingredients: [],
      recipes: [{ ...blankRecipe(), id: 'rec_1', name: 'Rolls' }],
      recipeIngredients: [
        {
          id: 'rli_1',
          recipeId: 'rec_1',
          ingredientId: 'ing_salt',
          amountPerServing: 1,
          unit: 'tsp',
          prepNote: '',
          sortOrder: 10,
          yieldPercent: 100,
        },
      ],
      mealTemplates: [],
      mealTemplateItems: [],
      retreats: [],
      retreatMeals: [],
      retreatMealItems: [],
      recipeSwaps: [],
      snapshotRecipes: [],
      snapshotRecipeIngredients: [],
      snapshotSwaps: [],
      recipeNotes: [],
      groupProfiles: [],
      mealTasks: [],
      pantry: [],
      orders: [],
      orderLines: [],
      recipeSteps: [],
      mealTemplatePrepSteps: [],
      missingTables: [],
    });
    expect(names).toEqual(['Rolls']);
  });

  it('names templates and retreats that still use a recipe', () => {
    const usage = recipeUsage('rec_1', {
      ingredients: [],
      recipes: [],
      recipeIngredients: [],
      mealTemplates: [{ ...blankTemplate(), id: 'tpl_1', name: 'Burger Bar' }],
      mealTemplateItems: [
        { id: 'tli_1', templateId: 'tpl_1', recipeId: 'rec_1', role: 'main', sortOrder: 10, notes: '', dietaryTag: '' },
      ],
      retreats: [{ ...blankRetreat(), id: 'ret_1', name: 'Men’s Retreat' }],
      retreatMeals: [
        {
          id: 'rml_1',
          retreatId: 'ret_1',
          date: '2027-03-14',
          mealSlot: 'lunch',
          templateId: 'tpl_1',
          name: 'Burger Bar',
          guestOverride: '',
          staffOverride: '',
          notes: '',
          serveTime: '',
          drinks: '',
          sortOrder: 10,
        },
      ],
      retreatMealItems: [
        {
          id: 'rmi_1',
          retreatMealId: 'rml_1',
          recipeId: 'rec_1',
          role: 'main',
          sortOrder: 10,
          sourceTemplateId: 'tpl_1',
          sourceTemplateItemId: 'tli_1',
          swappedFromRecipeId: '',
          notes: '',
          dietaryTag: '',
          isCustom: '',
          customLabel: '',
        },
      ],
      recipeSwaps: [],
      snapshotRecipes: [],
      snapshotRecipeIngredients: [],
      snapshotSwaps: [],
      recipeNotes: [],
      groupProfiles: [],
      mealTasks: [],
      pantry: [],
      orders: [],
      orderLines: [],
      recipeSteps: [],
      mealTemplatePrepSteps: [],
      missingTables: [],
    });
    expect(usage.templates).toEqual(['Burger Bar']);
    expect(usage.retreats).toEqual(['Men’s Retreat']);
  });
});

describe('retreat validation', () => {
  it('asks for a name and a sensible date range', () => {
    expect(validateRetreat(retreat({ name: '  ' }))).toMatch(/name/i);
    expect(validateRetreat(retreat({ endDate: '2027-03-01' }))).toMatch(/end date/i);
    expect(validateRetreat(retreat())).toBeNull();
  });
});

/**
 * Sample content for the practice notebook only.
 * It never writes to Google. Dates follow today so Home can show
 * Sample Pines Retreat as underway while Scott reviews the new look.
 */

import { blankIngredient, blankRecipe, blankRetreat, blankTemplate } from '../domain/drafts';
import { daysBetween, parseISODate, seasonForMonth, shiftISODate, todayISO } from '../domain/dates';
import type { Ingredient, MealTemplateItem, Recipe, RecipeIngredient, Retreat, RetreatMeal, RetreatMealItem } from '../domain/models';
import type { KitchenRepository } from './repository';

export const SAMPLE_PINES_ID = 'ret_sample_pines';
export const SAMPLE_LATER_ID = 'ret_sample_later';

export interface SampleWeekend {
  startDate: string;
  endDate: string;
  friday: string;
  saturday: string;
  sunday: string;
  monday: string;
}

function weekday(iso: string): number {
  const parsed = parseISODate(iso);
  if (!parsed) return 0;
  return new Date(parsed.year, parsed.month - 1, parsed.day).getDay();
}

/**
 * Friday–Monday around today.
 * When today is already Friday through Monday, that weekend is used.
 * When today is Tuesday through Thursday, the retreat starts today and
 * still ends on Monday, so Home shows it as underway. Saturday has no meals.
 */
export function samplePinesDates(today = todayISO()): SampleWeekend {
  const day = weekday(today);
  let friday: string;
  if (day === 5) friday = today;
  else if (day === 6) friday = shiftISODate(today, -1);
  else if (day === 0) friday = shiftISODate(today, -2);
  else if (day === 1) friday = shiftISODate(today, -3);
  else friday = shiftISODate(today, 5 - day);
  const saturday = shiftISODate(friday, 1);
  const sunday = shiftISODate(friday, 2);
  const monday = shiftISODate(friday, 3);
  const startDate = today < friday ? today : friday;
  const endDate = today > monday ? today : monday;
  return { startDate, endDate, friday, saturday, sunday, monday };
}

function ingredient(
  id: string,
  name: string,
  unit: string,
  category: string,
  extra: Partial<Ingredient> = {},
): Ingredient {
  return { ...blankIngredient(), id, name, defaultUnit: unit, category, ...extra };
}

function recipe(partial: Partial<Recipe> & Pick<Recipe, 'id' | 'name'>): Recipe {
  return { ...blankRecipe(), servings: 1, ...partial };
}

function line(id: string, recipeId: string, ingredientId: string, amount: number, unit: string, sortOrder: number): RecipeIngredient {
  return { id, recipeId, ingredientId, amountPerServing: amount, unit, prepNote: '', sortOrder, yieldPercent: 100 };
}

function meal(id: string, retreatId: string, date: string, mealSlot: string, name: string, sortOrder: number): RetreatMeal {
  return {
    id,
    retreatId,
    date,
    mealSlot,
    templateId: '',
    name,
    guestOverride: '',
    staffOverride: '',
    notes: '',
    sortOrder,
    serveTime: '',
    drinks: '',
  };
}

function item(
  id: string,
  retreatMealId: string,
  recipeId: string,
  role: string,
  sortOrder: number,
  extra: Partial<RetreatMealItem> = {},
): RetreatMealItem {
  return {
    id,
    retreatMealId,
    recipeId,
    role,
    sortOrder,
    sourceTemplateId: '',
    sourceTemplateItemId: '',
    swappedFromRecipeId: '',
    notes: '',
    dietaryTag: '',
    isCustom: '',
    customLabel: '',
    ...extra,
  };
}

async function clearPracticeBook(repo: KitchenRepository): Promise<void> {
  const data = await repo.load();
  for (const retreat of data.retreats) await repo.deleteRetreat(retreat.id);
  for (const template of data.mealTemplates) await repo.deleteTemplate(template.id);
  for (const recipeRow of data.recipes) await repo.deleteRecipe(recipeRow.id);
  for (const ingredientRow of data.ingredients) await repo.deleteIngredient(ingredientRow.id);
  for (const profile of data.groupProfiles) await repo.deleteGroupProfile(profile.id);
  for (const pantry of data.pantry) await repo.deletePantryItem(pantry.id);
}

/** Writes the sample book into the open practice repository. */
export async function writeSamplePractice(repo: KitchenRepository, today = todayISO()): Promise<void> {
  await repo.ensureSchema();
  await clearPracticeBook(repo);

  const dates = samplePinesDates(today);
  const seasonYear = parseISODate(dates.friday);
  const season = seasonYear ? seasonForMonth(seasonYear.month) : 'Winter';
  const year = seasonYear ? String(seasonYear.year) : '';

  const ingredients = [
    ingredient('ing_sample_beef', 'Ground beef', 'lb', 'Meat', { vendor: 'US Foods', itemNumber: '1234567', packSize: '10', packUnit: 'lb', casePrice: '42.50' }),
    ingredient('ing_sample_beans', 'Kidney beans', 'lb', 'Dry goods', { vendor: 'US Foods', itemNumber: '2345678', packSize: '6', packUnit: 'lb', casePrice: '18.00' }),
    ingredient('ing_sample_onion', 'Onion', 'lb', 'Produce', { vendor: 'Local Vendor', packSize: '25', packUnit: 'lb' }),
    ingredient('ing_sample_eggs', 'Eggs', 'each', 'Dairy', { vendor: "Sam's Club", packSize: '15', packUnit: 'each', casePrice: '4.80' }),
    ingredient('ing_sample_oats', 'Rolled oats', 'lb', 'Dry goods', { vendor: 'US Foods', itemNumber: '3456789', packSize: '25', packUnit: 'lb', casePrice: '22.10' }),
    ingredient('ing_sample_potato', 'Potato', 'lb', 'Produce', { vendor: 'Local Vendor' }),
    ingredient('ing_sample_roast', 'Beef roast', 'lb', 'Meat', { vendor: 'US Foods', itemNumber: '4567890', packSize: '20', packUnit: 'lb', casePrice: '96.00' }),
    ingredient('ing_sample_bun', 'Burger bun', 'each', 'Bakery', { vendor: 'US Foods', itemNumber: '5678901', packSize: '12', packUnit: 'each', casePrice: '6.40' }),
    ingredient('ing_sample_gfbun', 'Gluten-free bun', 'each', 'Bakery'),
    ingredient('ing_sample_lettuce', 'Lettuce', 'lb', 'Produce', { vendor: 'Local Vendor' }),
    ingredient('ing_sample_flour', 'Flour', 'lb', 'Dry goods', { vendor: 'US Foods', itemNumber: '6789012', packSize: '50', packUnit: 'lb', casePrice: '19.75' }),
  ];
  for (const row of ingredients) await repo.saveIngredient(row);

  const chili = recipe({
    id: 'rec_sample_chili',
    name: 'Camp chili',
    category: 'Main',
    cookMinutes: 45,
    ovenType: 'griddle/stovetop',
    instructions: 'Brown the beef.\nAdd onion and beans, and simmer.\nHolding: keep hot on the line.',
  });
  const eggs = recipe({
    id: 'rec_sample_eggs',
    name: 'Scrambled eggs',
    category: 'Breakfast',
    cookMinutes: 15,
    ovenType: 'griddle/stovetop',
  });
  const oats = recipe({
    id: 'rec_sample_oats',
    name: 'Oatmeal',
    category: 'Breakfast',
    cookMinutes: 20,
    ovenType: 'griddle/stovetop',
  });
  const salad = recipe({
    id: 'rec_sample_salad',
    name: 'Green salad',
    category: 'Salad',
    cookMinutes: 0,
    ovenType: 'none',
    instructions: 'Wash and tear the lettuce.\nToss just before serving.',
  });
  const potatoes = recipe({
    id: 'rec_sample_potatoes',
    name: 'Roasted potatoes',
    category: 'Side',
    cookMinutes: 40,
    ovenTemp: 400,
    ovenType: 'Blodgett',
    panType: 'full-sheet',
    pansPerBatch: 2,
    instructions: 'Cut into chunks.\nRoast until browned.',
  });
  const roast = recipe({
    id: 'rec_sample_roast',
    name: 'Beef roast',
    category: 'Main',
    cookMinutes: 90,
    ovenTemp: 325,
    ovenType: 'Blodgett',
    leadHours: Math.max(48, (daysBetween(today, dates.monday) + 1) * 24),
    leadNote: 'Thaw',
    instructions: 'Thaw in the fridge.\nRoast until the center is done.\nHolding: rest, then slice for the line.',
  });
  const buns = recipe({
    id: 'rec_sample_buns',
    name: 'Burger bun',
    category: 'Bread',
    ovenType: 'none',
    instructions: 'Warm the buns and set them on the line.',
  });
  const gfBuns = recipe({
    id: 'rec_sample_gfbuns',
    name: 'Gluten-free bun',
    category: 'Bread',
    dietaryTags: 'gf',
    ovenType: 'none',
    instructions: 'Set the gluten-free buns on a separate plate.',
  });
  const pancakes = recipe({
    id: 'rec_sample_pancakes',
    name: 'Pancakes',
    category: 'Breakfast',
    cookMinutes: 25,
    ovenType: 'griddle/stovetop',
  });
  const fruitCup = recipe({
    id: 'rec_sample_fruit',
    name: 'Fruit cup',
    category: 'Side',
    ovenType: 'none',
    instructions: 'Ingredient lines are not written yet.',
  });

  await repo.saveRecipe(chili, [
    line('rli_sample_chili_beef', chili.id, 'ing_sample_beef', 0.25, 'lb', 10),
    line('rli_sample_chili_beans', chili.id, 'ing_sample_beans', 0.1, 'lb', 20),
    line('rli_sample_chili_onion', chili.id, 'ing_sample_onion', 0.05, 'lb', 30),
  ]);
  await repo.saveRecipe(eggs, [line('rli_sample_eggs', eggs.id, 'ing_sample_eggs', 2, 'each', 10)]);
  await repo.saveRecipe(oats, [line('rli_sample_oats', oats.id, 'ing_sample_oats', 0.1, 'lb', 10)]);
  await repo.saveRecipe(salad, [line('rli_sample_salad', salad.id, 'ing_sample_lettuce', 0.15, 'lb', 10)]);
  await repo.saveRecipe(potatoes, [{ ...line('rli_sample_potato', potatoes.id, 'ing_sample_potato', 0.4, 'lb', 10), prepNote: 'cut into 1½-inch chunks' }]);
  await repo.saveRecipe(roast, [line('rli_sample_roast', roast.id, 'ing_sample_roast', 0.35, 'lb', 10)]);
  await repo.saveRecipe(buns, [line('rli_sample_bun', buns.id, 'ing_sample_bun', 1, 'each', 10)], [
    { id: 'swp_sample_gf', recipeId: buns.id, dietaryTag: 'gf', swapRecipeId: gfBuns.id, guestLabel: 'GF bun' },
  ]);
  await repo.saveRecipe(gfBuns, [line('rli_sample_gfbun', gfBuns.id, 'ing_sample_gfbun', 1, 'each', 10)]);
  await repo.saveRecipe(pancakes, [line('rli_sample_flour', pancakes.id, 'ing_sample_flour', 0.12, 'lb', 10)]);
  await repo.saveRecipe(fruitCup, []);

  const pines: Retreat = {
    ...blankRetreat(),
    id: SAMPLE_PINES_ID,
    name: 'Sample Pines Retreat',
    startDate: dates.startDate,
    endDate: dates.endDate,
    season,
    year,
    guestCount: 40,
    staffCount: 6,
    adultCount: 28,
    youthCount: 12,
    // Form fields keep "both" separate. Display math adds that guest to GF and DF,
    // so these values show as 3 gluten-free, 2 dairy-free, 1 both, 1 nut-free.
    gfCount: 2,
    dfCount: 1,
    gfDfCount: 1,
    nutFreeCount: 1,
    fullTimeStaffCount: 6,
    eventType: 'Retreat',
    allDayDrinks: 'yes',
    notes: 'Sample content for reviewing the kitchen look. Not a live retreat.',
  };
  await repo.saveRetreat(pines);

  const laterStart = shiftISODate(dates.monday, 18);
  const later: Retreat = {
    ...blankRetreat(),
    id: SAMPLE_LATER_ID,
    name: 'Sample Ridge Weekend',
    startDate: laterStart,
    endDate: shiftISODate(laterStart, 2),
    season,
    year,
    guestCount: 24,
    staffCount: 4,
    adultCount: 24,
    eventType: 'Retreat',
    allDayDrinks: 'no',
  };
  await repo.saveRetreat(later);

  const fridayDinner = meal('rml_sample_fri_dinner', pines.id, dates.friday, 'dinner', 'Chili supper', 30);
  const sundayBreakfast = meal('rml_sample_sun_breakfast', pines.id, dates.sunday, 'breakfast', 'Sunday breakfast', 10);
  const sundayLunch = meal('rml_sample_sun_lunch', pines.id, dates.sunday, 'lunch', 'Sunday lunch', 20);
  const sundayTemplate = {
    ...blankTemplate(),
    id: 'tpl_sample_sunday',
    name: 'Sunday supper',
    pansAndUtensils: 'Sheet pans and serving spoons',
  };
  const sundayItems: MealTemplateItem[] = [
    { id: 'tli_sample_roast', templateId: sundayTemplate.id, recipeId: roast.id, role: 'main', sortOrder: 10, notes: '', dietaryTag: '', servedIn: 'Chafer', temp: 'Sterno', utensil: 'Tongs', utensilQty: '2', panSize: 'Full', chafer: '' },
    { id: 'tli_sample_potato', templateId: sundayTemplate.id, recipeId: potatoes.id, role: 'side', sortOrder: 20, notes: '', dietaryTag: '', servedIn: 'Chafer', temp: 'Sterno', utensil: 'Spoon', utensilQty: '1', panSize: 'Half', chafer: '' },
    { id: 'tli_sample_salad', templateId: sundayTemplate.id, recipeId: salad.id, role: 'salad', sortOrder: 30, notes: '', dietaryTag: '', servedIn: 'Bowl', temp: 'Iced', utensil: 'Tongs', utensilQty: '1', panSize: 'Full', chafer: '' },
    { id: 'tli_sample_bun', templateId: sundayTemplate.id, recipeId: buns.id, role: 'bread', sortOrder: 40, notes: '', dietaryTag: '', servedIn: 'Basket', temp: 'Room', utensil: '', utensilQty: '', panSize: '', chafer: 'None' },
  ];
  await repo.saveTemplate(sundayTemplate, sundayItems);

  const sundayDinner = {
    ...meal('rml_sample_sun_dinner', pines.id, dates.sunday, 'dinner', 'Sunday supper', 30),
    templateId: sundayTemplate.id,
  };
  const sundaySnack = meal('rml_sample_sun_snack', pines.id, dates.sunday, 'snack', 'Fruit and cookies', 40);
  const mondayBreakfast = meal('rml_sample_mon_breakfast', pines.id, dates.monday, 'breakfast', 'Monday breakfast', 10);

  await repo.saveMeal(fridayDinner, [
    item('rmi_sample_fri_chili', fridayDinner.id, chili.id, 'main', 10),
    item('rmi_sample_fri_salad', fridayDinner.id, salad.id, 'salad', 20),
  ]);
  await repo.saveMeal(sundayBreakfast, [
    item('rmi_sample_sun_eggs', sundayBreakfast.id, eggs.id, 'main', 10),
    item('rmi_sample_sun_oats', sundayBreakfast.id, oats.id, 'side', 20),
  ]);
  await repo.saveMeal(sundayLunch, [
    item('rmi_sample_sun_chili', sundayLunch.id, chili.id, 'main', 10),
    item('rmi_sample_sun_salad', sundayLunch.id, salad.id, 'salad', 20),
  ]);
  await repo.saveMeal(sundayDinner, [
    item('rmi_sample_sun_roast', sundayDinner.id, roast.id, 'main', 10, { sourceTemplateId: sundayTemplate.id, sourceTemplateItemId: 'tli_sample_roast' }),
    item('rmi_sample_sun_potato', sundayDinner.id, potatoes.id, 'side', 20, { sourceTemplateId: sundayTemplate.id, sourceTemplateItemId: 'tli_sample_potato' }),
    item('rmi_sample_sun_salad', sundayDinner.id, salad.id, 'salad', 25, { sourceTemplateId: sundayTemplate.id, sourceTemplateItemId: 'tli_sample_salad' }),
    item('rmi_sample_sun_bun', sundayDinner.id, buns.id, 'bread', 30, { sourceTemplateId: sundayTemplate.id, sourceTemplateItemId: 'tli_sample_bun' }),
  ]);
  await repo.saveMeal(sundaySnack, [
    item('rmi_sample_sun_snack_salad', sundaySnack.id, salad.id, 'other', 10),
  ]);
  await repo.saveMeal(mondayBreakfast, [
    item('rmi_sample_mon_pancakes', mondayBreakfast.id, pancakes.id, 'main', 10),
    item('rmi_sample_mon_eggs', mondayBreakfast.id, eggs.id, 'side', 20),
    item('rmi_sample_mon_fruit', mondayBreakfast.id, fruitCup.id, 'side', 30),
  ]);

  const ridgeLunch = meal('rml_sample_ridge_lunch', later.id, laterStart, 'lunch', 'Ridge lunch', 20);
  await repo.saveMeal(ridgeLunch, [
    item('rmi_sample_ridge_chili', ridgeLunch.id, chili.id, 'main', 10),
  ]);

  await repo.savePantryItem({
    id: 'pan_sample_beef',
    ingredientId: 'ing_sample_beef',
    storageLocation: 'Freezer',
    quantity: 8,
    unit: 'lb',
    notes: 'Sample on-hand amount',
    updatedAt: new Date().toISOString(),
  });
  await repo.savePantryItem({
    id: 'pan_sample_onion',
    ingredientId: 'ing_sample_onion',
    storageLocation: 'Walk-in',
    quantity: 0,
    unit: 'lb',
    notes: 'Quantity left blank on purpose',
    updatedAt: new Date().toISOString(),
    quantityKnown: false,
  });

  const pastOrderId = 'ord_sample_past';
  await repo.saveOrder(
    {
      id: pastOrderId,
      retreatId: pines.id,
      poNumber: '400',
      status: 'Received',
      deliveryDate: dates.friday,
      bufferPercent: 12,
      createdAt: '2026-12-01T12:00:00.000Z',
      updatedAt: '2026-12-02T12:00:00.000Z',
      notes: 'Sample past order',
    },
    [
      {
        id: 'orl_sample_past_beef',
        orderId: pastOrderId,
        ingredientId: 'ing_sample_beef',
        productNumber: '1234567',
        quantity: 2,
        unit: 'CS',
        source: 'US Foods',
        note: '',
      },
    ],
  );
}

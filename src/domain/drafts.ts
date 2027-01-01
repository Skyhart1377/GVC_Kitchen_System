/** Blank records for the "new" screens. The id is minted once and then kept. */

import { createId } from '../data/ids';
import type { GroupProfile, Ingredient, KitchenData, MealTemplate, Recipe, Retreat, RetreatMeal } from './models';
import { emptyKitchen } from './models';

export function blankIngredient(): Ingredient {
  return {
    id: createId('ing'),
    name: '',
    category: 'Other',
    defaultUnit: '',
    allergens: '',
    notes: '',
    createdAt: '',
    updatedAt: '',
    altitudeRole: '',
    itemNumber: '',
    packSize: '',
    packUnit: '',
    casePrice: '',
    vendor: '',
    storageLocation: '',
    foodRole: '',
  };
}

export function blankRecipe(): Recipe {
  return {
    id: createId('rec'),
    name: '',
    category: 'Main',
    servings: 1,
    instructions: '',
    dietaryTags: '',
    notes: '',
    createdAt: '',
    updatedAt: '',
    bakedGood: false,
    panType: '',
    pansPerBatch: 0,
    ovenTemp: 0,
    ovenFan: '',
    cookMinutes: 0,
    ovenType: '',
    leadHours: 0,
    leadNote: '',
    isPlanB: false,
  };
}

export function blankTemplate(): MealTemplate {
  return {
    id: createId('tpl'),
    name: '',
    description: '',
    notes: '',
    createdAt: '',
    updatedAt: '',
    drinks: '',
    dressings: '',
    pansAndUtensils: '',
    prepTimeline: '',
  };
}

export function blankRetreat(): Retreat {
  return {
    id: createId('ret'),
    name: '',
    startDate: '',
    endDate: '',
    season: '',
    year: '',
    guestCount: 0,
    staffCount: 0,
    gfCount: 0,
    dfCount: 0,
    nutFreeCount: 0,
    vegetarianCount: 0,
    veganCount: 0,
    otherDietaryCount: 0,
    otherDietaryLabel: '',
    notes: '',
    createdAt: '',
    updatedAt: '',
    archivedAt: '',
    gfDfCount: 0,
    groupProfileId: '',
    eventType: '',
    allDayDrinks: '',
    volunteerCount: 0,
    bridgeStudentCount: 0,
    summerStaffCount: 0,
    fullTimeStaffCount: 0,
    fullTimerKidsCount: 0,
    adultCount: 0,
    youthCount: 0,
    breakfastTime: '',
    lunchTime: '',
    dinnerTime: '',
    snackTime: '',
  };
}

export function blankGroup(): GroupProfile {
  return {
    id: createId('grp'),
    name: '',
    proteinFactor: 0,
    notes: '',
    ageMix: '',
    genderMix: '',
    eventType: '',
    starchFactor: 0,
    vegFactor: 0,
    breadFactor: 0,
    dessertFactor: 0,
    drinksFactor: 0,
    drinkHabits: '',
    allDayDrinks: '',
    spiceTolerance: '',
    kidFriendly: '',
    favoriteMeals: '',
    thingsToAvoid: '',
    serviceStyle: '',
    breakfastTime: '',
    lunchTime: '',
    dinnerTime: '',
    snackTime: '',
    leftoverNotes: '',
    portionAdjustments: '',
  };
}

export function blankMeal(partial: Partial<RetreatMeal> = {}): RetreatMeal {
  return {
    id: '',
    retreatId: '',
    date: '',
    mealSlot: '',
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

/**
 * Older copies of the book (an offline cache from before these columns)
 * still open. Missing fields stay blank instead of crashing a screen.
 */
export function normalizeKitchen(data: Partial<KitchenData> | null | undefined): KitchenData {
  const source = data ?? {};
  return {
    ...emptyKitchen(),
    ...source,
    ingredients: (source.ingredients ?? []).map((item) => ({ ...blankIngredient(), ...item })),
    recipes: (source.recipes ?? []).map((item) => ({ ...blankRecipe(), ...item })),
    retreats: (source.retreats ?? []).map((item) => ({ ...blankRetreat(), ...item })),
    retreatMeals: (source.retreatMeals ?? []).map((item) => ({ ...blankMeal(), ...item })),
    groupProfiles: (source.groupProfiles ?? []).map((item) => ({ ...blankGroup(), ...item })),
    recipeNotes: source.recipeNotes ?? [],
    mealTasks: source.mealTasks ?? [],
    pantry: source.pantry ?? [],
    orders: source.orders ?? [],
    orderLines: source.orderLines ?? [],
    recipeSteps: source.recipeSteps ?? [],
    mealTemplatePrepSteps: source.mealTemplatePrepSteps ?? [],
    missingTables: source.missingTables ?? [],
  };
}

/** Blank records for the "new" screens. The id is minted once and then kept. */

import { createId } from '../data/ids';
import type { Ingredient, MealTemplate, Recipe, Retreat } from './models';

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
    chaferCount: 0,
    prepTimeline: '',
  };
}

export function blankRetreat(): Retreat {
  return {
    id: createId('ret'),
    name: '',
    startDate: '',
    endDate: '',
    season: 'Summer',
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
  };
}

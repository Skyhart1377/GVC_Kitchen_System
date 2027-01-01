/**
 * Maps between sheet rows and the typed kitchen objects.
 * Blank numeric cells become 0. Override cells stay strings so blank
 * ("use the retreat count") is different from 0 ("nobody at this meal").
 */

import type {
  GroupProfile,
  Ingredient,
  MealTask,
  MealTemplate,
  MealTemplateItem,
  KitchenOrder,
  OrderLine,
  PantryItem,
  Recipe,
  RecipeIngredient,
  RecipeNote,
  RecipeSwap,
  Retreat,
  RetreatMeal,
  RetreatMealItem,
  SnapshotRecipe,
  SnapshotRecipeIngredient,
  SnapshotSwap,
} from '../domain/models';
import { amount, count, firstText, fromAmount, fromCount, fromOrder, text, type Row } from './codec';
import type { MealTemplatePrepStep, RecipeStep } from '../domain/models';

export function toIngredient(row: Row): Ingredient {
  return {
    id: text(row, 'id'),
    name: text(row, 'name'),
    category: text(row, 'category'),
    defaultUnit: text(row, 'defaultUnit'),
    allergens: text(row, 'allergens'),
    notes: text(row, 'notes'),
    createdAt: text(row, 'createdAt'),
    updatedAt: text(row, 'updatedAt'),
    altitudeRole: text(row, 'altitudeRole'),
    itemNumber: text(row, 'itemNumber'),
    packSize: text(row, 'packSize'),
    packUnit: text(row, 'packUnit'),
    casePrice: text(row, 'casePrice'),
    vendor: text(row, 'vendor'),
    storageLocation: text(row, 'storageLocation'),
    foodRole: text(row, 'foodRole'),
    active: text(row, 'active'),
  };
}

export function fromIngredient(item: Ingredient): Row {
  return {
    id: item.id,
    name: item.name.trim(),
    category: item.category.trim(),
    defaultUnit: item.defaultUnit.trim(),
    allergens: item.allergens.trim(),
    notes: item.notes.trim(),
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
    altitudeRole: (item.altitudeRole ?? '').trim(),
    itemNumber: (item.itemNumber ?? '').trim(),
    packSize: (item.packSize ?? '').trim(),
    packUnit: (item.packUnit ?? '').trim(),
    casePrice: (item.casePrice ?? '').trim(),
    vendor: (item.vendor ?? '').trim(),
    storageLocation: (item.storageLocation ?? '').trim(),
    foodRole: (item.foodRole ?? '').trim(),
  };
}

export function toRecipe(row: Row): Recipe {
  return {
    id: text(row, 'id'),
    name: text(row, 'name'),
    category: text(row, 'category'),
    servings: count(row, 'servings'),
    instructions: row.instructions ?? '',
    dietaryTags: text(row, 'dietaryTags'),
    notes: row.notes ?? '',
    createdAt: text(row, 'createdAt'),
    updatedAt: text(row, 'updatedAt'),
    bakedGood: text(row, 'bakedGood') === 'yes',
    panType: text(row, 'panType'),
    pansPerBatch: count(row, 'pansPerBatch'),
    ovenTemp: count(row, 'ovenTemp'),
    ovenFan: text(row, 'ovenFan'),
    cookMinutes: count(row, 'cookMinutes'),
    ovenType: text(row, 'ovenType'),
    leadHours: count(row, 'leadHours'),
    leadNote: text(row, 'leadNote'),
    isPlanB: text(row, 'isPlanB') === 'yes',
    active: text(row, 'active'),
    holdMethod: text(row, 'holdMethod'),
    holdTempF: count(row, 'holdTempF'),
    maxHoldMinutes: count(row, 'maxHoldMinutes'),
    leftoverNote: text(row, 'leftoverNote'),
  };
}

export function fromRecipe(item: Recipe): Row {
  return {
    id: item.id,
    name: item.name.trim(),
    category: item.category.trim(),
    servings: fromCount(item.servings),
    instructions: item.instructions.trim(),
    dietaryTags: item.dietaryTags.trim(),
    notes: item.notes.trim(),
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
    bakedGood: item.bakedGood ? 'yes' : '',
    panType: item.panType.trim(),
    pansPerBatch: fromCount(item.pansPerBatch),
    ovenTemp: fromCount(item.ovenTemp),
    ovenFan: item.ovenFan.trim(),
    cookMinutes: fromCount(item.cookMinutes),
    ovenType: (item.ovenType ?? '').trim(),
    leadHours: fromCount(item.leadHours ?? 0),
    leadNote: (item.leadNote ?? '').trim(),
    isPlanB: item.isPlanB ? 'yes' : '',
  };
}

export function toRecipeIngredient(row: Row): RecipeIngredient {
  return {
    id: text(row, 'id'),
    recipeId: text(row, 'recipeId'),
    ingredientId: text(row, 'ingredientId'),
    amountPerServing: amount(row, 'amountPerServing'),
    unit: text(row, 'unit'),
    prepNote: text(row, 'prepNote'),
    sortOrder: count(row, 'sortOrder'),
    yieldPercent: count(row, 'yieldPercent') || 100,
  };
}

export function fromRecipeIngredient(item: RecipeIngredient): Row {
  return {
    id: item.id,
    recipeId: item.recipeId,
    ingredientId: item.ingredientId,
    amountPerServing: fromAmount(item.amountPerServing),
    unit: (item.unit ?? '').trim(),
    prepNote: item.prepNote.trim(),
    sortOrder: fromOrder(item.sortOrder),
    yieldPercent: fromCount(item.yieldPercent || 100),
  };
}

export function toMealTemplate(row: Row): MealTemplate {
  return {
    id: text(row, 'id'),
    name: text(row, 'name'),
    description: text(row, 'description'),
    notes: row.notes ?? '',
    createdAt: text(row, 'createdAt'),
    updatedAt: text(row, 'updatedAt'),
    drinks: text(row, 'drinks'),
    dressings: text(row, 'dressings'),
    pansAndUtensils: text(row, 'pansAndUtensils'),
    prepTimeline: row.prepTimeline ?? '',
    defaultMealSlot: text(row, 'defaultMealSlot'),
    active: text(row, 'active'),
  };
}

export function fromMealTemplate(item: MealTemplate): Row {
  return {
    id: item.id,
    name: item.name.trim(),
    description: item.description.trim(),
    notes: item.notes.trim(),
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
    drinks: (item.drinks ?? '').trim(),
    dressings: (item.dressings ?? '').trim(),
    pansAndUtensils: (item.pansAndUtensils ?? '').trim(),
    prepTimeline: (item.prepTimeline ?? '').trim(),
  };
}

export function toMealTemplateItem(row: Row): MealTemplateItem {
  return {
    id: text(row, 'id'),
    templateId: text(row, 'templateId'),
    recipeId: text(row, 'recipeId'),
    role: text(row, 'role'),
    sortOrder: count(row, 'sortOrder'),
    notes: text(row, 'notes'),
    dietaryTag: text(row, 'dietaryTag'),
    servedIn: text(row, 'servedIn'),
    temp: text(row, 'temp'),
    utensil: text(row, 'utensil'),
    utensilQty: text(row, 'utensilQty'),
    panSize: text(row, 'panSize'),
    chafer: text(row, 'chafer'),
    lineType: text(row, 'lineType'),
    portionTool: text(row, 'portionTool'),
  };
}

export function fromMealTemplateItem(item: MealTemplateItem): Row {
  return {
    id: item.id,
    templateId: item.templateId,
    recipeId: item.recipeId,
    role: item.role.trim(),
    sortOrder: fromOrder(item.sortOrder),
    notes: item.notes.trim(),
    dietaryTag: (item.dietaryTag ?? '').trim(),
    servedIn: (item.servedIn ?? '').trim(),
    temp: (item.temp ?? '').trim(),
    utensil: (item.utensil ?? '').trim(),
    utensilQty: (item.utensilQty ?? '').trim(),
    panSize: (item.panSize ?? '').trim(),
    chafer: (item.chafer ?? '').trim(),
  };
}

export function toRetreat(row: Row): Retreat {
  return {
    id: text(row, 'id'),
    name: text(row, 'name'),
    startDate: text(row, 'startDate'),
    endDate: text(row, 'endDate'),
    season: text(row, 'season'),
    year: yearText(row),
    guestCount: count(row, 'guestCount'),
    staffCount: count(row, 'staffCount'),
    gfCount: count(row, 'gfCount'),
    dfCount: count(row, 'dfCount'),
    nutFreeCount: count(row, 'nutFreeCount'),
    vegetarianCount: count(row, 'vegetarianCount'),
    veganCount: count(row, 'veganCount'),
    otherDietaryCount: count(row, 'otherDietaryCount'),
    otherDietaryLabel: text(row, 'otherDietaryLabel'),
    notes: row.notes ?? '',
    createdAt: text(row, 'createdAt'),
    updatedAt: text(row, 'updatedAt'),
    archivedAt: text(row, 'archivedAt'),
    gfDfCount: count(row, 'gfDfCount'),
    groupProfileId: text(row, 'groupProfileId'),
    eventType: text(row, 'eventType'),
    allDayDrinks: text(row, 'allDayDrinks'),
    volunteerCount: count(row, 'volunteerCount'),
    bridgeStudentCount: count(row, 'bridgeStudentCount'),
    summerStaffCount: count(row, 'summerStaffCount'),
    fullTimeStaffCount: count(row, 'fullTimeStaffCount'),
    fullTimerKidsCount: count(row, 'fullTimerKidsCount'),
    adultCount: count(row, 'adultCount'),
    youthCount: count(row, 'youthCount'),
    breakfastTime: text(row, 'breakfastTime'),
    lunchTime: text(row, 'lunchTime'),
    dinnerTime: text(row, 'dinnerTime'),
    snackTime: text(row, 'snackTime'),
    status: text(row, 'status'),
    active: text(row, 'active'),
  };
}

export function fromRetreat(item: Retreat): Row {
  return {
    id: item.id,
    name: item.name.trim(),
    startDate: item.startDate.trim(),
    endDate: item.endDate.trim(),
    season: item.season.trim(),
    year: item.year.trim(),
    guestCount: fromCount(item.guestCount),
    staffCount: fromCount(item.staffCount),
    gfCount: fromCount(item.gfCount),
    dfCount: fromCount(item.dfCount),
    nutFreeCount: fromCount(item.nutFreeCount),
    vegetarianCount: fromCount(item.vegetarianCount),
    veganCount: fromCount(item.veganCount),
    otherDietaryCount: fromCount(item.otherDietaryCount),
    otherDietaryLabel: item.otherDietaryLabel.trim(),
    notes: item.notes.trim(),
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
    archivedAt: item.archivedAt.trim(),
    gfDfCount: fromCount(item.gfDfCount ?? 0),
    groupProfileId: (item.groupProfileId ?? '').trim(),
    eventType: (item.eventType ?? '').trim(),
    allDayDrinks: (item.allDayDrinks ?? '').trim(),
    volunteerCount: fromCount(item.volunteerCount ?? 0),
    bridgeStudentCount: fromCount(item.bridgeStudentCount ?? 0),
    summerStaffCount: fromCount(item.summerStaffCount ?? 0),
    fullTimeStaffCount: fromCount(item.fullTimeStaffCount ?? 0),
    fullTimerKidsCount: fromCount(item.fullTimerKidsCount ?? 0),
    adultCount: fromCount(item.adultCount ?? 0),
    youthCount: fromCount(item.youthCount ?? 0),
    breakfastTime: (item.breakfastTime ?? '').trim(),
    lunchTime: (item.lunchTime ?? '').trim(),
    dinnerTime: (item.dinnerTime ?? '').trim(),
    snackTime: (item.snackTime ?? '').trim(),
  };
}

export function toRetreatMeal(row: Row): RetreatMeal {
  return {
    id: text(row, 'id'),
    retreatId: text(row, 'retreatId'),
    date: text(row, 'date'),
    mealSlot: text(row, 'mealSlot'),
    templateId: text(row, 'templateId'),
    name: text(row, 'name'),
    guestOverride: (row.guestOverride ?? '').trim(),
    staffOverride: (row.staffOverride ?? '').trim(),
    notes: row.notes ?? '',
    sortOrder: count(row, 'sortOrder'),
    serveTime: text(row, 'serveTime'),
    drinks: text(row, 'drinks'),
  };
}

export function fromRetreatMeal(item: RetreatMeal): Row {
  return {
    id: item.id,
    retreatId: item.retreatId,
    date: item.date.trim(),
    mealSlot: item.mealSlot.trim(),
    templateId: item.templateId.trim(),
    name: item.name.trim(),
    guestOverride: item.guestOverride.trim(),
    staffOverride: item.staffOverride.trim(),
    notes: item.notes.trim(),
    sortOrder: fromOrder(item.sortOrder),
    serveTime: (item.serveTime ?? '').trim(),
    drinks: (item.drinks ?? '').trim(),
  };
}

export function toRetreatMealItem(row: Row): RetreatMealItem {
  return {
    id: text(row, 'id'),
    retreatMealId: text(row, 'retreatMealId'),
    recipeId: text(row, 'recipeId'),
    role: text(row, 'role'),
    sortOrder: count(row, 'sortOrder'),
    sourceTemplateId: text(row, 'sourceTemplateId'),
    sourceTemplateItemId: text(row, 'sourceTemplateItemId'),
    swappedFromRecipeId: text(row, 'swappedFromRecipeId'),
    notes: text(row, 'notes'),
    dietaryTag: text(row, 'dietaryTag'),
    isCustom: text(row, 'isCustom'),
    customLabel: text(row, 'customLabel'),
  };
}

export function fromRetreatMealItem(item: RetreatMealItem): Row {
  return {
    id: item.id,
    retreatMealId: item.retreatMealId,
    recipeId: item.recipeId,
    role: item.role.trim(),
    sortOrder: fromOrder(item.sortOrder),
    sourceTemplateId: item.sourceTemplateId.trim(),
    sourceTemplateItemId: item.sourceTemplateItemId.trim(),
    swappedFromRecipeId: item.swappedFromRecipeId.trim(),
    notes: item.notes.trim(),
    dietaryTag: (item.dietaryTag ?? '').trim(),
    isCustom: (item.isCustom ?? '').trim(),
    customLabel: (item.customLabel ?? '').trim(),
  };
}

export function toRecipeSwap(row: Row): RecipeSwap {
  return {
    id: text(row, 'id'),
    recipeId: text(row, 'recipeId'),
    dietaryTag: text(row, 'dietaryTag'),
    swapRecipeId: text(row, 'swapRecipeId'),
    guestLabel: text(row, 'guestLabel'),
  };
}

export function fromRecipeSwap(item: RecipeSwap): Row {
  return {
    id: item.id,
    recipeId: item.recipeId,
    dietaryTag: item.dietaryTag.trim(),
    swapRecipeId: item.swapRecipeId.trim(),
    guestLabel: (item.guestLabel ?? '').trim(),
  };
}

export function toSnapshotRecipe(row: Row): SnapshotRecipe {
  return {
    id: text(row, 'id'),
    retreatId: text(row, 'retreatId'),
    sourceRecipeId: text(row, 'sourceRecipeId'),
    name: text(row, 'name'),
    category: text(row, 'category'),
    servings: count(row, 'servings'),
    instructions: row.instructions ?? '',
    dietaryTags: text(row, 'dietaryTags'),
    notes: row.notes ?? '',
    bakedGood: text(row, 'bakedGood') === 'yes',
    panType: text(row, 'panType'),
    pansPerBatch: count(row, 'pansPerBatch'),
    ovenTemp: count(row, 'ovenTemp'),
    ovenFan: text(row, 'ovenFan'),
    cookMinutes: count(row, 'cookMinutes'),
    ovenType: text(row, 'ovenType'),
    leadHours: count(row, 'leadHours'),
    leadNote: text(row, 'leadNote'),
    isPlanB: text(row, 'isPlanB') === 'yes',
  };
}

export function fromSnapshotRecipe(item: SnapshotRecipe): Row {
  return {
    id: item.id,
    retreatId: item.retreatId,
    sourceRecipeId: item.sourceRecipeId,
    name: item.name.trim(),
    category: item.category.trim(),
    servings: fromCount(item.servings),
    instructions: item.instructions.trim(),
    dietaryTags: item.dietaryTags.trim(),
    notes: item.notes.trim(),
    bakedGood: item.bakedGood ? 'yes' : '',
    panType: item.panType.trim(),
    pansPerBatch: fromCount(item.pansPerBatch),
    ovenTemp: fromCount(item.ovenTemp),
    ovenFan: item.ovenFan.trim(),
    cookMinutes: fromCount(item.cookMinutes),
    ovenType: (item.ovenType ?? '').trim(),
    leadHours: fromCount(item.leadHours ?? 0),
    leadNote: (item.leadNote ?? '').trim(),
    isPlanB: item.isPlanB ? 'yes' : '',
  };
}

export function toSnapshotRecipeIngredient(row: Row): SnapshotRecipeIngredient {
  return {
    id: text(row, 'id'),
    snapshotRecipeId: text(row, 'snapshotRecipeId'),
    ingredientName: text(row, 'ingredientName'),
    amountPerServing: amount(row, 'amountPerServing'),
    unit: text(row, 'unit'),
    prepNote: text(row, 'prepNote'),
    sortOrder: count(row, 'sortOrder'),
    altitudeRole: text(row, 'altitudeRole'),
    foodRole: text(row, 'foodRole'),
    yieldPercent: count(row, 'yieldPercent') || 100,
  };
}

export function fromSnapshotRecipeIngredient(item: SnapshotRecipeIngredient): Row {
  return {
    id: item.id,
    snapshotRecipeId: item.snapshotRecipeId,
    ingredientName: item.ingredientName.trim(),
    amountPerServing: fromAmount(item.amountPerServing),
    unit: (item.unit ?? '').trim(),
    prepNote: item.prepNote.trim(),
    sortOrder: fromOrder(item.sortOrder),
    altitudeRole: item.altitudeRole.trim(),
    foodRole: (item.foodRole ?? '').trim(),
    yieldPercent: fromCount(item.yieldPercent || 100),
  };
}

export function toSnapshotSwap(row: Row): SnapshotSwap {
  return {
    id: text(row, 'id'),
    retreatId: text(row, 'retreatId'),
    sourceRecipeId: text(row, 'sourceRecipeId'),
    dietaryTag: text(row, 'dietaryTag'),
    swapSourceRecipeId: text(row, 'swapSourceRecipeId'),
    guestLabel: text(row, 'guestLabel'),
  };
}

export function fromSnapshotSwap(item: SnapshotSwap): Row {
  return {
    id: item.id,
    retreatId: item.retreatId,
    sourceRecipeId: item.sourceRecipeId,
    dietaryTag: item.dietaryTag.trim(),
    swapSourceRecipeId: item.swapSourceRecipeId.trim(),
    guestLabel: (item.guestLabel ?? '').trim(),
  };
}

/** Blank and 1 both stay blank in the sheet. 1.0 is the default when the cell is empty. */
export function fromFactor(value: number): string {
  if (!Number.isFinite(value) || value <= 0 || value === 1) return '';
  return fromAmount(value);
}

export function toRecipeNote(row: Row): RecipeNote {
  return { id: text(row, 'id'), recipeId: text(row, 'recipeId'), note: row.note ?? '', createdAt: text(row, 'createdAt') };
}

export function fromRecipeNote(item: RecipeNote): Row {
  return { id: item.id, recipeId: item.recipeId, note: item.note.trim(), createdAt: item.createdAt };
}

export function toGroupProfile(row: Row): GroupProfile {
  return {
    id: text(row, 'id'),
    name: text(row, 'name'),
    proteinFactor: amount(row, 'proteinFactor'),
    notes: row.notes ?? '',
    ageMix: text(row, 'ageMix'),
    genderMix: text(row, 'genderMix'),
    eventType: text(row, 'eventType'),
    starchFactor: amount(row, 'starchFactor'),
    vegFactor: amount(row, 'vegFactor'),
    breadFactor: amount(row, 'breadFactor'),
    dessertFactor: amount(row, 'dessertFactor'),
    drinksFactor: amount(row, 'drinksFactor'),
    drinkHabits: text(row, 'drinkHabits'),
    allDayDrinks: text(row, 'allDayDrinks'),
    spiceTolerance: text(row, 'spiceTolerance'),
    kidFriendly: text(row, 'kidFriendly'),
    favoriteMeals: row.favoriteMeals ?? '',
    thingsToAvoid: row.thingsToAvoid ?? '',
    serviceStyle: text(row, 'serviceStyle'),
    breakfastTime: text(row, 'breakfastTime'),
    lunchTime: text(row, 'lunchTime'),
    dinnerTime: text(row, 'dinnerTime'),
    snackTime: text(row, 'snackTime'),
    leftoverNotes: row.leftoverNotes ?? '',
    portionAdjustments: row.portionAdjustments ?? '',
  };
}

export function fromGroupProfile(item: GroupProfile): Row {
  return {
    id: item.id,
    name: item.name.trim(),
    proteinFactor: fromFactor(item.proteinFactor),
    notes: item.notes.trim(),
    ageMix: item.ageMix.trim(),
    genderMix: item.genderMix.trim(),
    eventType: item.eventType.trim(),
    starchFactor: fromFactor(item.starchFactor),
    vegFactor: fromFactor(item.vegFactor),
    breadFactor: fromFactor(item.breadFactor),
    dessertFactor: fromFactor(item.dessertFactor),
    drinksFactor: fromFactor(item.drinksFactor),
    drinkHabits: item.drinkHabits.trim(),
    allDayDrinks: item.allDayDrinks.trim(),
    spiceTolerance: item.spiceTolerance.trim(),
    kidFriendly: item.kidFriendly.trim(),
    favoriteMeals: item.favoriteMeals.trim(),
    thingsToAvoid: item.thingsToAvoid.trim(),
    serviceStyle: item.serviceStyle.trim(),
    breakfastTime: item.breakfastTime.trim(),
    lunchTime: item.lunchTime.trim(),
    dinnerTime: item.dinnerTime.trim(),
    snackTime: item.snackTime.trim(),
    leftoverNotes: item.leftoverNotes.trim(),
    portionAdjustments: item.portionAdjustments.trim(),
  };
}

export function toMealTask(row: Row): MealTask {
  return { id: text(row, 'id'), retreatMealId: text(row, 'retreatMealId'), task: text(row, 'task'), sortOrder: count(row, 'sortOrder') };
}

export function fromMealTask(item: MealTask): Row {
  return { id: item.id, retreatMealId: item.retreatMealId, task: item.task.trim(), sortOrder: fromOrder(item.sortOrder) };
}

export function toPantryItem(row: Row): PantryItem {
  const rawQuantity = (row.quantity ?? '').trim();
  return {
    id: text(row, 'id'),
    ingredientId: text(row, 'ingredientId'),
    storageLocation: text(row, 'storageLocation'),
    quantity: amount(row, 'quantity'),
    unit: text(row, 'unit'),
    notes: row.notes ?? '',
    updatedAt: text(row, 'updatedAt'),
    quantityKnown: rawQuantity !== '',
  };
}

export function fromPantryItem(item: PantryItem): Row {
  return {
    id: item.id,
    ingredientId: item.ingredientId,
    storageLocation: item.storageLocation.trim(),
    quantity: item.quantityKnown === false ? '' : fromAmount(item.quantity),
    unit: item.unit.trim(),
    notes: item.notes.trim(),
    updatedAt: item.updatedAt,
  };
}

export function toKitchenOrder(row: Row): KitchenOrder {
  return {
    id: text(row, 'id'),
    retreatId: text(row, 'retreatId'),
    // Master sheets store the PO in poCode. Older sheets used poNumber.
    poNumber: firstText(row, ['poNumber', 'poCode']),
    status: text(row, 'status'),
    deliveryDate: text(row, 'deliveryDate'),
    bufferPercent: amount(row, 'bufferPercent'),
    createdAt: text(row, 'createdAt'),
    updatedAt: text(row, 'updatedAt'),
    notes: row.notes ?? '',
  };
}

export function fromKitchenOrder(item: KitchenOrder): Row {
  return {
    id: item.id,
    retreatId: item.retreatId,
    poNumber: item.poNumber.trim(),
    poCode: item.poNumber.trim(),
    status: item.status.trim(),
    deliveryDate: item.deliveryDate.trim(),
    bufferPercent: fromAmount(item.bufferPercent),
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
    notes: item.notes.trim(),
  };
}

export function toOrderLine(row: Row): OrderLine {
  return {
    id: text(row, 'id'),
    orderId: text(row, 'orderId'),
    ingredientId: text(row, 'ingredientId'),
    productNumber: firstText(row, ['productNumber']) || productFromSource(text(row, 'source')),
    quantity: amount(row, firstFilledKey(row, ['quantity', 'qtyOrdered'])),
    unit: kitchenOrderUnit(firstText(row, ['unit', 'orderUnit'])),
    source: text(row, 'source'),
    note: firstText(row, ['note', 'notes']),
  };
}

export function fromOrderLine(item: OrderLine): Row {
  return {
    id: item.id,
    orderId: item.orderId,
    ingredientId: item.ingredientId,
    productNumber: item.productNumber.trim(),
    quantity: fromAmount(item.quantity),
    qtyOrdered: fromAmount(item.quantity),
    unit: item.unit.trim(),
    orderUnit: masterOrderUnit(item.unit),
    source: item.source.trim(),
    note: item.note.trim(),
    notes: item.note.trim(),
  };
}

/** Year cells sometimes arrive as 2027.0. Keep the four-digit year Scott typed. */
function yearText(row: Row): string {
  const raw = text(row, 'year');
  if (/^\d+\.0+$/.test(raw)) return raw.replace(/\.0+$/, '');
  return raw;
}

function firstFilledKey(row: Row, keys: readonly string[]): string {
  for (const key of keys) {
    if ((row[key] ?? '').trim()) return key;
  }
  return keys[0] ?? '';
}

function productFromSource(source: string): string {
  return /^\d+$/.test(source.trim()) ? source.trim() : '';
}

function kitchenOrderUnit(unit: string): string {
  const value = unit.trim().toLowerCase();
  if (value === 'case' || value === 'cs') return 'CS';
  if (value === 'each' || value === 'ea') return 'EA';
  return unit.trim();
}

function masterOrderUnit(unit: string): string {
  const value = unit.trim().toLowerCase();
  if (value === 'cs' || value === 'case') return 'case';
  if (value === 'ea' || value === 'each') return 'each';
  return unit.trim();
}

export function toRecipeStep(row: Row): RecipeStep {
  return {
    id: text(row, 'id'),
    recipeId: text(row, 'recipeId'),
    stepNumber: count(row, 'stepNumber'),
    label: text(row, 'label'),
    text: row.text ?? '',
    minutes: count(row, 'minutes'),
    station: text(row, 'station'),
    canRunParallel: text(row, 'canRunParallel'),
    dependsOnStepId: text(row, 'dependsOnStepId'),
    ingredientIds: text(row, 'ingredientIds'),
    updatedAt: text(row, 'updatedAt'),
    donenessCue: text(row, 'donenessCue'),
    targetTempF: count(row, 'targetTempF'),
    activeMinutes: count(row, 'activeMinutes'),
    warning: text(row, 'warning'),
    altitudeNote: text(row, 'altitudeNote'),
    parallelNote: text(row, 'parallelNote'),
  };
}

export function toMealTemplatePrepStep(row: Row): MealTemplatePrepStep {
  return {
    id: text(row, 'id'),
    templateId: text(row, 'templateId'),
    sortOrder: count(row, 'sortOrder'),
    when: text(row, 'when'),
    offsetMinutes: count(row, 'offsetMinutes'),
    task: row.task ?? '',
    ovenTemp: count(row, 'ovenTemp'),
    assignedCook: text(row, 'assignedCook'),
    notes: row.notes ?? '',
    updatedAt: text(row, 'updatedAt'),
    recipeStepId: text(row, 'recipeStepId'),
    station: text(row, 'station'),
  };
}

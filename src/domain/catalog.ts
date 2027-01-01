/**
 * Shared lists for screens and the spreadsheet.
 * Meal slots, seasons, and dietary tags live here so a later feature
 * (auto-swaps, oven plans, PDFs) uses the same words the sheet already stores.
 */

/** Camp seasons on a new retreat. Winter is no longer offered. */
export const SEASONS = ['Spring', 'Summer', 'Fall'] as const;
export type Season = (typeof SEASONS)[number];

/** Older retreats may still say Winter. Screens must keep showing that value. */
export const LEGACY_SEASONS = ['Winter'] as const;

export const MEAL_SLOTS = ['breakfast', 'lunch', 'dinner', 'snack'] as const;
export type MealSlot = (typeof MEAL_SLOTS)[number];

export const MEAL_SLOT_LABELS: Record<MealSlot, string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  dinner: 'Dinner',
  snack: 'Snack',
};

export const DISH_ROLES = ['main', 'side', 'salad', 'bread', 'dessert', 'beverage', 'other'] as const;
export type DishRole = (typeof DISH_ROLES)[number];

export const DISH_ROLE_LABELS: Record<DishRole, string> = {
  main: 'Main',
  side: 'Side',
  salad: 'Salad',
  bread: 'Bread',
  dessert: 'Dessert',
  beverage: 'Drink',
  other: 'Other',
};

export const INGREDIENT_CATEGORIES = [
  'Produce',
  'Dairy',
  'Meat',
  'Seafood',
  'Bakery',
  'Dry goods',
  'Frozen',
  'Beverage',
  'Spice',
  'Other',
] as const;

export const RECIPE_CATEGORIES = [
  'Breakfast',
  'Main',
  'Side',
  'Salad',
  'Bread',
  'Dessert',
  'Drink',
  'Sauce',
  'Other',
] as const;

/** Older rows may say Beverage. The field still accepts that value. */
export const LEGACY_RECIPE_CATEGORIES = ['Beverage'] as const;

/** Keys stored in the sheet. Labels are what Scott sees. */
export const DIETARY_TAGS = [
  ['gf', 'Gluten-free'],
  ['df', 'Dairy-free'],
  ['nut-free', 'Nut-free'],
  ['vegetarian', 'Vegetarian'],
  ['vegan', 'Vegan'],
] as const;

export const ALLERGENS = [
  ['gluten', 'Gluten'],
  ['dairy', 'Dairy'],
  ['egg', 'Egg'],
  ['soy', 'Soy'],
  ['peanut', 'Peanut'],
  ['tree-nut', 'Tree nut'],
  ['fish', 'Fish'],
  ['shellfish', 'Shellfish'],
  ['sesame', 'Sesame'],
] as const;

export const VENDORS = ['US Foods', 'Local Vendor', "Sam's Club"] as const;

export const FOOD_ROLES = [
  ['protein', 'Protein'],
  ['starch', 'Starch'],
  ['veg', 'Vegetable'],
  ['bread', 'Bread'],
  ['dessert', 'Dessert'],
  ['drinks', 'Drinks'],
] as const;

export const COMMON_UNITS = [
  'tsp',
  'tbsp',
  'cup',
  'qt',
  'gal',
  'oz',
  'lb',
  'g',
  'kg',
  'each',
  'clove',
  'bunch',
  'can',
  'slice',
] as const;

export function mealSlotLabel(slot: string): string {
  if ((MEAL_SLOTS as readonly string[]).includes(slot)) {
    return MEAL_SLOT_LABELS[slot as MealSlot];
  }
  return slot || 'Meal';
}

export function dishRoleLabel(role: string): string {
  if ((DISH_ROLES as readonly string[]).includes(role)) {
    return DISH_ROLE_LABELS[role as DishRole];
  }
  return role || 'Dish';
}

export function slotIndex(slot: string): number {
  const index = (MEAL_SLOTS as readonly string[]).indexOf(slot);
  return index === -1 ? MEAL_SLOTS.length : index;
}

/** Comma-separated sheet cells <-> checkbox lists. */
export function splitTags(value: string): string[] {
  return value
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
}

export function joinTags(values: readonly string[]): string {
  return values.filter(Boolean).join(', ');
}

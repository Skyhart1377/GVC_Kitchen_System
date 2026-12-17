/**
 * One spreadsheet tab per table. The id column is the only link between tabs.
 * Adding a column later is safe: the app finds columns by header name,
 * and it will not reorder or delete columns Scott adds by hand.
 *
 * Later milestones can add tabs (pantry lots, orders, oven plans) without
 * changing these ids. Do not rename a header that already has data unless
 * you also teach the codec the old name.
 */

export const TABLE_NAMES = [
  'Ingredients',
  'Recipes',
  'RecipeIngredients',
  'MealTemplates',
  'MealTemplateItems',
  'Retreats',
  'RetreatMeals',
  'RetreatMealItems',
] as const;

export type TableName = (typeof TABLE_NAMES)[number];

export const TABLE_HEADERS: Record<TableName, readonly string[]> = {
  Ingredients: ['id', 'name', 'category', 'defaultUnit', 'allergens', 'notes', 'createdAt', 'updatedAt'],
  Recipes: [
    'id',
    'name',
    'category',
    'servings',
    'instructions',
    'dietaryTags',
    'notes',
    'createdAt',
    'updatedAt',
  ],
  RecipeIngredients: ['id', 'recipeId', 'ingredientId', 'amountPerServing', 'unit', 'prepNote', 'sortOrder'],
  MealTemplates: ['id', 'name', 'description', 'notes', 'createdAt', 'updatedAt'],
  MealTemplateItems: ['id', 'templateId', 'recipeId', 'role', 'sortOrder', 'notes'],
  Retreats: [
    'id',
    'name',
    'startDate',
    'endDate',
    'season',
    'year',
    'guestCount',
    'staffCount',
    'gfCount',
    'dfCount',
    'nutFreeCount',
    'vegetarianCount',
    'veganCount',
    'otherDietaryCount',
    'otherDietaryLabel',
    'notes',
    'createdAt',
    'updatedAt',
  ],
  RetreatMeals: [
    'id',
    'retreatId',
    'date',
    'mealSlot',
    'templateId',
    'name',
    'guestOverride',
    'staffOverride',
    'notes',
    'sortOrder',
  ],
  RetreatMealItems: [
    'id',
    'retreatMealId',
    'recipeId',
    'role',
    'sortOrder',
    'sourceTemplateId',
    'sourceTemplateItemId',
    'swappedFromRecipeId',
    'notes',
  ],
};

/** Planned tabs that are not created yet. Named here so the next milestone has a home. */
export const FUTURE_TABLES = [
  'InventoryLots',
  'Orders',
  'OrderLines',
  'GroupProfiles',
  'RecipeNotes',
] as const;

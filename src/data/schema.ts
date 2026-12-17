/**
 * One spreadsheet tab per table. The id column is the only link between tabs.
 * Adding a column later is safe: the app finds columns by header name,
 * and it will not reorder or delete columns Scott adds by hand.
 *
 * Columns are append-only. New fields go at the end of a tab.
 * Never rename, reorder, or remove a header that may already hold data.
 * A hand-typed column is kept. ensureSchema only adds tabs and headers
 * that are not there yet.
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
  'RecipeSwaps',
  'SnapshotRecipes',
  'SnapshotRecipeIngredients',
  'SnapshotSwaps',
] as const;

export type TableName = (typeof TABLE_NAMES)[number];

export const TABLE_HEADERS: Record<TableName, readonly string[]> = {
  Ingredients: ['id', 'name', 'category', 'defaultUnit', 'allergens', 'notes', 'createdAt', 'updatedAt', 'altitudeRole'],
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
    'bakedGood',
    'panType',
    'pansPerBatch',
    'ovenTemp',
    'ovenFan',
    'cookMinutes',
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
    'archivedAt',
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
  RecipeSwaps: ['id', 'recipeId', 'dietaryTag', 'swapRecipeId'],
  SnapshotRecipes: [
    'id',
    'retreatId',
    'sourceRecipeId',
    'name',
    'category',
    'servings',
    'instructions',
    'dietaryTags',
    'notes',
    'bakedGood',
    'panType',
    'pansPerBatch',
    'ovenTemp',
    'ovenFan',
    'cookMinutes',
  ],
  SnapshotRecipeIngredients: [
    'id',
    'snapshotRecipeId',
    'ingredientName',
    'amountPerServing',
    'unit',
    'prepNote',
    'sortOrder',
    'altitudeRole',
  ],
  SnapshotSwaps: ['id', 'retreatId', 'sourceRecipeId', 'dietaryTag', 'swapSourceRecipeId'],
};

/** Planned tabs that are not created yet. Named here so a later milestone has a home. */
export const FUTURE_TABLES = [
  'InventoryLots',
  'Orders',
  'OrderLines',
  'GroupProfiles',
  'RecipeNotes',
] as const;

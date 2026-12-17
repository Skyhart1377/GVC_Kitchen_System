/**
 * The in-memory shape of each spreadsheet tab.
 * Ids never change. Renaming a recipe or moving a row does not break
 * the meals that point at it.
 */

export interface Ingredient {
  id: string;
  name: string;
  category: string;
  defaultUnit: string;
  allergens: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
  /**
   * Blank, or one of leavening, sugar, liquid, yeast, flour.
   * Used only to flag 8,300 ft suggestions. It does not change the scaled amount.
   */
  altitudeRole: string;
  /** US Foods item number, when this food is ordered from them. */
  itemNumber: string;
  packSize: string;
  packUnit: string;
  /** Price for one case, as typed. Kept as text so cents are not rounded away. */
  casePrice: string;
  /** US Foods, Local Vendor, or blank. */
  vendor: string;
  storageLocation: string;
  /** protein, starch, or blank. Used for the back-to-back variety check. */
  foodRole: string;
}

export interface Recipe {
  id: string;
  name: string;
  category: string;
  /** How many people the written recipe was tested for. Scaling uses per-serving amounts. */
  servings: number;
  instructions: string;
  dietaryTags: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
  /** Yes when this recipe is baked and should show 8,300 ft guardrails. */
  bakedGood: boolean;
  /** full-sheet, half-sheet, long-2, long-4, long-6, short-2, short-4, or blank. */
  panType: string;
  /** How many of those pans the tested batch uses. Zero means it does not go in the oven. */
  pansPerBatch: number;
  /** Degrees F. Zero means not set. */
  ovenTemp: number;
  /** blank, high, low, or proof. */
  ovenFan: string;
  cookMinutes: number;
  /** Blodgett, Montague, combi, Alto-Shaam, griddle/stovetop, none, or blank. */
  ovenType: string;
  /** Hours before the meal to pull or prep this recipe. Zero means no reminder. */
  leadHours: number;
  leadNote: string;
  /** A quick fallback meal for a shorted delivery or a sudden headcount jump. */
  isPlanB: boolean;
}

export interface RecipeIngredient {
  id: string;
  recipeId: string;
  ingredientId: string;
  /** Amount of this ingredient for one person. */
  amountPerServing: number;
  unit: string;
  prepNote: string;
  sortOrder: number;
  /** Edible percent of the purchased amount. 100 means no trim or cook loss. */
  yieldPercent: number;
}

export interface MealTemplate {
  id: string;
  name: string;
  description: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
  drinks: string;
  dressings: string;
  pansAndUtensils: string;
  chaferCount: number;
  prepTimeline: string;
}

/** A live pointer to a recipe. Not a copy of the recipe's ingredients. */
export interface MealTemplateItem {
  id: string;
  templateId: string;
  recipeId: string;
  role: string;
  sortOrder: number;
  notes: string;
  /** Blank means the full headcount. A tag means this dish is only for that diet. */
  dietaryTag: string;
}

export interface Retreat {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  season: string;
  year: string;
  guestCount: number;
  staffCount: number;
  gfCount: number;
  dfCount: number;
  nutFreeCount: number;
  vegetarianCount: number;
  veganCount: number;
  otherDietaryCount: number;
  otherDietaryLabel: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
  /** Set when the retreat was archived. Blank means it still follows live recipes. */
  archivedAt: string;
  /**
   * Guests who are both gluten-free and dairy-free.
   * They are already inside the guest count. Prep adds them to both the GF and DF lines.
   */
  gfDfCount: number;
  /** Optional saved group, such as a conference that eats more protein. */
  groupProfileId: string;
}

/** A substitute cooked on top of the main recipe for one dietary tag. */
export interface RecipeSwap {
  id: string;
  recipeId: string;
  dietaryTag: string;
  swapRecipeId: string;
}

/**
 * Frozen copy of a recipe, written once when a retreat is archived.
 * Later edits to the live recipe do not change these rows.
 */
export interface SnapshotRecipe {
  id: string;
  retreatId: string;
  sourceRecipeId: string;
  name: string;
  category: string;
  servings: number;
  instructions: string;
  dietaryTags: string;
  notes: string;
  bakedGood: boolean;
  panType: string;
  pansPerBatch: number;
  ovenTemp: number;
  ovenFan: string;
  cookMinutes: number;
  ovenType: string;
  leadHours: number;
  leadNote: string;
  isPlanB: boolean;
}

export interface SnapshotRecipeIngredient {
  id: string;
  snapshotRecipeId: string;
  ingredientName: string;
  amountPerServing: number;
  unit: string;
  prepNote: string;
  sortOrder: number;
  altitudeRole: string;
  foodRole: string;
  yieldPercent: number;
}

export interface SnapshotSwap {
  id: string;
  retreatId: string;
  sourceRecipeId: string;
  dietaryTag: string;
  swapSourceRecipeId: string;
}

export interface RecipeNote {
  id: string;
  recipeId: string;
  note: string;
  createdAt: string;
}

export interface GroupProfile {
  id: string;
  name: string;
  /** 1.25 means protein dishes cook 25 percent more for this group. */
  proteinFactor: number;
  notes: string;
}

export interface MealTask {
  id: string;
  retreatMealId: string;
  task: string;
  sortOrder: number;
}

/** One on-hand pile. Demeter reads and writes this tab directly. */
export interface PantryItem {
  id: string;
  ingredientId: string;
  storageLocation: string;
  quantity: number;
  unit: string;
  notes: string;
  updatedAt: string;
}

export interface RetreatMeal {
  id: string;
  retreatId: string;
  date: string;
  mealSlot: string;
  /** Set when the meal was placed from a template. Blank for a single recipe. */
  templateId: string;
  name: string;
  /**
   * Blank means "use the retreat guest count".
   * "0" is a real override (nobody from that group at this meal).
   */
  guestOverride: string;
  staffOverride: string;
  notes: string;
  sortOrder: number;
  /** Clock time the meal is served, HH:MM, or blank. */
  serveTime: string;
}

/**
 * One dish on one retreat meal.
 * recipeId points at the live recipe. A side swap changes only this row.
 */
export interface RetreatMealItem {
  id: string;
  retreatMealId: string;
  recipeId: string;
  role: string;
  sortOrder: number;
  sourceTemplateId: string;
  sourceTemplateItemId: string;
  /** The recipe this slot had before a swap. Blank when it still matches the template. */
  swappedFromRecipeId: string;
  notes: string;
  /** Blank means the full headcount. A tag means this dish is only for that diet. */
  dietaryTag: string;
  /** yes when this line is a note, such as donuts from town, not a recipe. */
  isCustom: string;
  customLabel: string;
}

export interface KitchenData {
  ingredients: Ingredient[];
  recipes: Recipe[];
  recipeIngredients: RecipeIngredient[];
  mealTemplates: MealTemplate[];
  mealTemplateItems: MealTemplateItem[];
  retreats: Retreat[];
  retreatMeals: RetreatMeal[];
  retreatMealItems: RetreatMealItem[];
  recipeSwaps: RecipeSwap[];
  snapshotRecipes: SnapshotRecipe[];
  snapshotRecipeIngredients: SnapshotRecipeIngredient[];
  snapshotSwaps: SnapshotSwap[];
  recipeNotes: RecipeNote[];
  groupProfiles: GroupProfile[];
  mealTasks: MealTask[];
  pantry: PantryItem[];
  /** Tabs that still need "Create the spreadsheet tabs" in Settings. */
  missingTables: string[];
}

export function emptyKitchen(): KitchenData {
  return {
    ingredients: [],
    recipes: [],
    recipeIngredients: [],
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
    missingTables: [],
  };
}

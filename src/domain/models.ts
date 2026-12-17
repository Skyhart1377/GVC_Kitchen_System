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
}

export interface MealTemplate {
  id: string;
  name: string;
  description: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

/** A live pointer to a recipe. Not a copy of the recipe's ingredients. */
export interface MealTemplateItem {
  id: string;
  templateId: string;
  recipeId: string;
  role: string;
  sortOrder: number;
  notes: string;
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
    missingTables: [],
  };
}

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
  /** US Foods, Local Vendor, Sam's Club, or blank. A hand-typed vendor is kept. */
  vendor: string;
  storageLocation: string;
  /**
   * protein, starch, veg, bread, dessert, drinks, or blank.
   * Group portion factors and the variety check both use this. Blank uses 1.0.
   */
  foodRole: string;
  /** yes, no, or blank. Blank is treated as still in use. */
  active?: string;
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
  /** yes, no, or blank. Blank is treated as still in use. */
  active?: string;
  holdMethod?: string;
  holdTempF?: number;
  maxHoldMinutes?: number;
  leftoverNote?: string;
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
  prepTimeline: string;
  defaultMealSlot?: string;
  /** yes, no, or blank. Inactive blocks stay hidden from pickers unless asked. */
  active?: string;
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
  /** Serving dish, such as a chafer or hotel pan. Blank on older templates. */
  servedIn?: string;
  /** Sterno, Iced, Room, or free text. Blank on older templates. */
  temp?: string;
  utensil?: string;
  utensilQty?: string;
  /** Full or Half. Blank on older templates. */
  panSize?: string;
  /** Hot, Cold, or None. Blank means use the default from Temp. */
  chafer?: string;
  /** main or dietary. Dietary lines live on the meal block, not on the retreat dish. */
  lineType?: string;
  portionTool?: string;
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
  /** GroupProfiles.id. This column already sits right after gfDfCount on the live sheet. */
  groupProfileId: string;
  /** Retreat, camp, conference, or whatever the group calls the visit. */
  eventType: string;
  /** yes, no, or blank. Blank is treated as no on the calendar header. */
  allDayDrinks: string;
  volunteerCount: number;
  bridgeStudentCount: number;
  summerStaffCount: number;
  fullTimeStaffCount: number;
  fullTimerKidsCount: number;
  /** Blank (0) means the calendar counts every guest as an adult. */
  adultCount: number;
  youthCount: number;
  breakfastTime: string;
  lunchTime: string;
  dinnerTime: string;
  snackTime: string;
  status?: string;
  active?: string;
}

/** A substitute cooked on top of the main recipe for one dietary tag. */
export interface RecipeSwap {
  id: string;
  recipeId: string;
  dietaryTag: string;
  swapRecipeId: string;
  /** Short guest-menu label, such as GF Noodles. Blank falls back to the swap recipe name. */
  guestLabel: string;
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
  /** Copied from the live swap at archive time. Blank on older snapshots. */
  guestLabel: string;
}

export interface RecipeNote {
  id: string;
  recipeId: string;
  note: string;
  createdAt: string;
}

/**
 * A returning group. Portion factors default to 1.0 when the cell is blank.
 * Columns are append-only after id, name, proteinFactor, and notes.
 */
export interface GroupProfile {
  id: string;
  name: string;
  /** 0 means blank, which scaling treats as 1.0. */
  proteinFactor: number;
  notes: string;
  ageMix: string;
  genderMix: string;
  eventType: string;
  starchFactor: number;
  vegFactor: number;
  breadFactor: number;
  dessertFactor: number;
  drinksFactor: number;
  drinkHabits: string;
  allDayDrinks: string;
  spiceTolerance: string;
  kidFriendly: string;
  favoriteMeals: string;
  thingsToAvoid: string;
  serviceStyle: string;
  breakfastTime: string;
  lunchTime: string;
  dinnerTime: string;
  snackTime: string;
  leftoverNotes: string;
  portionAdjustments: string;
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
  /**
   * False when the quantity cell is blank. Ordering then shows "-" and
   * subtracts nothing. A typed 0 is a real empty pile.
   */
  quantityKnown?: boolean;
}

/** One saved grocery order for one retreat. */
export interface KitchenOrder {
  id: string;
  retreatId: string;
  poNumber: string;
  /** Draft, Submitted, or Received. */
  status: string;
  /** YYYY-MM-DD, or blank when the delivery day is not set. */
  deliveryDate: string;
  bufferPercent: number;
  createdAt: string;
  updatedAt: string;
  notes: string;
}

/** One ingredient line on a saved order. */
export interface OrderLine {
  id: string;
  orderId: string;
  ingredientId: string;
  productNumber: string;
  quantity: number;
  /** CS or EA for a US Foods import. Other sources may keep the kitchen unit. */
  unit: string;
  source: string;
  note: string;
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
  /** Blank uses the retreat's usual time for this meal slot. HH:MM also works for the cook clock. */
  serveTime: string;
  /** Blank uses the template drinks, then the all-day drinks line. */
  drinks: string;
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

/** One numbered cooking step from the RecipeSteps tab. */
export interface RecipeStep {
  id: string;
  recipeId: string;
  stepNumber: number;
  label: string;
  text: string;
  minutes: number;
  station: string;
  canRunParallel: string;
  dependsOnStepId: string;
  ingredientIds: string;
  updatedAt: string;
  donenessCue: string;
  targetTempF: number;
  activeMinutes: number;
  warning: string;
  altitudeNote: string;
  parallelNote: string;
}

/** One backwards prep task for a meal block. */
export interface MealTemplatePrepStep {
  id: string;
  templateId: string;
  sortOrder: number;
  when: string;
  offsetMinutes: number;
  task: string;
  ovenTemp: number;
  assignedCook: string;
  notes: string;
  updatedAt: string;
  recipeStepId: string;
  station: string;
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
  orders: KitchenOrder[];
  orderLines: OrderLine[];
  recipeSteps: RecipeStep[];
  mealTemplatePrepSteps: MealTemplatePrepStep[];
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
    orders: [],
    orderLines: [],
    recipeSteps: [],
    mealTemplatePrepSteps: [],
    missingTables: [],
  };
}

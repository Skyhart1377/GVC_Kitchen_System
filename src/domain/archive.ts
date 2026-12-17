/**
 * Live recipes versus a frozen retreat.
 *
 * A normal retreat stores recipe ids. Editing the recipe updates that retreat.
 * Archiving writes a snapshot of the recipe text, ingredient lines, and dietary
 * swaps. After that, the retreat reads the snapshot. A clone is a new live
 * retreat: it points at today's recipes and starts out unarchived.
 */

import { createId } from '../data/ids';
import { DIETARY_TAGS } from './catalog';
import { itemsForMeal } from './menu';
import type {
  KitchenData,
  RecipeSwap,
  Retreat,
  RetreatMeal,
  RetreatMealItem,
  SnapshotRecipe,
  SnapshotRecipeIngredient,
  SnapshotSwap,
} from './models';
import { mealHeadcount } from './scaling';
import { altitudeFlag, altitudeOvenNote, type AltitudeFlag } from './altitude';
import { formatQuantity } from './units';
import { planOvens, type OvenDish, type OvenPlan } from './ovens';

export function isArchived(retreat: Pick<Retreat, 'archivedAt'>): boolean {
  return retreat.archivedAt.trim() !== '';
}

export interface ViewLine {
  ingredientName: string;
  amountPerServing: number;
  unit: string;
  prepNote: string;
  altitudeRole: string;
}

export interface RecipeView {
  id: string;
  name: string;
  instructions: string;
  servings: number;
  bakedGood: boolean;
  panType: string;
  pansPerBatch: number;
  ovenTemp: number;
  ovenFan: string;
  cookMinutes: number;
  lines: ViewLine[];
  frozen: boolean;
  missingSnapshot: boolean;
}

export function viewRecipe(data: KitchenData, retreat: Retreat | null, recipeId: string): RecipeView | null {
  if (retreat && isArchived(retreat)) {
    const snap = data.snapshotRecipes.find((item) => item.retreatId === retreat.id && item.sourceRecipeId === recipeId);
    if (snap) {
      const lines = data.snapshotRecipeIngredients
        .filter((line) => line.snapshotRecipeId === snap.id)
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((line) => ({
          ingredientName: line.ingredientName,
          amountPerServing: line.amountPerServing,
          unit: line.unit,
          prepNote: line.prepNote,
          altitudeRole: line.altitudeRole,
        }));
      return { ...snap, id: snap.sourceRecipeId, lines, frozen: true, missingSnapshot: false };
    }
  }
  const recipe = data.recipes.find((item) => item.id === recipeId);
  if (!recipe) return null;
  const lines = data.recipeIngredients
    .filter((line) => line.recipeId === recipe.id)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((line) => {
      const ingredient = data.ingredients.find((item) => item.id === line.ingredientId);
      return {
        ingredientName: ingredient?.name || 'Missing ingredient',
        amountPerServing: line.amountPerServing,
        unit: line.unit,
        prepNote: line.prepNote,
        altitudeRole: ingredient?.altitudeRole ?? '',
      };
    });
  return {
    ...recipe,
    lines,
    frozen: false,
    missingSnapshot: Boolean(retreat && isArchived(retreat)),
  };
}

export interface SwapCook {
  tag: string;
  label: string;
  /** People the swap is cooked for. They are already inside the main headcount. */
  count: number;
  view: RecipeView;
}

function tagLabel(tag: string): string {
  return DIETARY_TAGS.find(([key]) => key === tag)?.[1] ?? tag;
}

function dietaryCount(retreat: Retreat, tag: string): number {
  if (tag === 'gf') return retreat.gfCount;
  if (tag === 'df') return retreat.dfCount;
  if (tag === 'nut-free') return retreat.nutFreeCount;
  if (tag === 'vegetarian') return retreat.vegetarianCount;
  if (tag === 'vegan') return retreat.veganCount;
  return 0;
}

export function swapsFor(data: KitchenData, retreat: Retreat, recipeId: string): SwapCook[] {
  const links = isArchived(retreat)
    ? data.snapshotSwaps
        .filter((swap) => swap.retreatId === retreat.id && swap.sourceRecipeId === recipeId)
        .map((swap) => ({ tag: swap.dietaryTag, swapId: swap.swapSourceRecipeId }))
    : data.recipeSwaps
        .filter((swap) => swap.recipeId === recipeId)
        .map((swap) => ({ tag: swap.dietaryTag, swapId: swap.swapRecipeId }));
  const cooked: SwapCook[] = [];
  for (const link of links) {
    const count = dietaryCount(retreat, link.tag);
    if (count <= 0) continue;
    const view = viewRecipe(data, retreat, link.swapId);
    if (!view) continue;
    cooked.push({ tag: link.tag, label: tagLabel(link.tag), count, view });
  }
  return cooked;
}

export interface ScaledRow {
  ingredientName: string;
  totalLabel: string;
  perPersonLabel: string;
  prepNote: string;
  flag: AltitudeFlag | null;
}

export function scaleView(lines: readonly ViewLine[], people: number, baked: boolean): ScaledRow[] {
  const headcount = people > 0 ? people : 0;
  return lines.map((line) => {
    const total = line.amountPerServing * headcount;
    return {
      ingredientName: line.ingredientName,
      totalLabel: formatQuantity(total, line.unit),
      perPersonLabel: formatQuantity(line.amountPerServing, line.unit),
      prepNote: line.prepNote,
      flag: altitudeFlag({ baked, role: line.altitudeRole, scaledAmount: total, unit: line.unit }),
    };
  });
}

export interface PresentedDish {
  role: string;
  people: number;
  view: RecipeView;
  rows: ScaledRow[];
  ovenNote: string;
  swaps: Array<SwapCook & { rows: ScaledRow[]; ovenNote: string }>;
}

export interface PresentedMeal {
  people: number;
  guests: number;
  staff: number;
  dishes: PresentedDish[];
  oven: OvenPlan;
  frozen: boolean;
}

function ovenNoteFor(view: RecipeView): string {
  if (!view.bakedGood) return '';
  return altitudeOvenNote(view.ovenTemp, view.cookMinutes);
}

export function presentMeal(data: KitchenData, retreat: Retreat, meal: RetreatMeal): PresentedMeal {
  const head = mealHeadcount(retreat, meal);
  const dishes: PresentedDish[] = [];
  const ovenDishes: OvenDish[] = [];
  for (const item of itemsForMeal(data.retreatMealItems, meal.id)) {
    const view = viewRecipe(data, retreat, item.recipeId);
    if (!view) continue;
    const swaps = swapsFor(data, retreat, item.recipeId).map((swap) => ({
      ...swap,
      rows: scaleView(swap.view.lines, swap.count, swap.view.bakedGood),
      ovenNote: ovenNoteFor(swap.view),
    }));
    dishes.push({
      role: item.role,
      people: head.total,
      view,
      rows: scaleView(view.lines, head.total, view.bakedGood),
      ovenNote: ovenNoteFor(view),
      swaps,
    });
    ovenDishes.push({
      name: view.name,
      panType: view.panType,
      pansPerBatch: view.pansPerBatch,
      servings: view.servings,
      people: head.total,
      ovenTemp: view.ovenTemp,
      ovenFan: view.ovenFan,
    });
    for (const swap of swaps) {
      ovenDishes.push({
        name: `${swap.view.name} (${swap.label})`,
        panType: swap.view.panType,
        pansPerBatch: swap.view.pansPerBatch,
        servings: swap.view.servings,
        people: swap.count,
        ovenTemp: swap.view.ovenTemp,
        ovenFan: swap.view.ovenFan,
      });
    }
  }
  return { people: head.total, guests: head.guests, staff: head.staff, dishes, oven: planOvens(ovenDishes), frozen: isArchived(retreat) };
}

export interface ArchivePlan {
  recipes: SnapshotRecipe[];
  lines: SnapshotRecipeIngredient[];
  swaps: SnapshotSwap[];
}

/** The rows to write when a retreat is archived. Built from the live book. */
export function planArchive(data: KitchenData, retreatId: string, newId: (prefix: string) => string = createId): ArchivePlan {
  const mealIds = new Set(data.retreatMeals.filter((meal) => meal.retreatId === retreatId).map((meal) => meal.id));
  const used = new Set(
    data.retreatMealItems.filter((item) => mealIds.has(item.retreatMealId) && item.recipeId).map((item) => item.recipeId),
  );
  for (const swap of data.recipeSwaps) {
    if (used.has(swap.recipeId) && swap.swapRecipeId) used.add(swap.swapRecipeId);
  }
  const recipes: SnapshotRecipe[] = [];
  const lines: SnapshotRecipeIngredient[] = [];
  const swaps: SnapshotSwap[] = [];
  for (const recipeId of used) {
    const view = viewRecipe(data, null, recipeId);
    const live = data.recipes.find((item) => item.id === recipeId);
    if (!view || !live) continue;
    const snapshotId = newId('snp');
    recipes.push({
      id: snapshotId,
      retreatId,
      sourceRecipeId: recipeId,
      name: live.name,
      category: live.category,
      servings: live.servings,
      instructions: live.instructions,
      dietaryTags: live.dietaryTags,
      notes: live.notes,
      bakedGood: live.bakedGood,
      panType: view.panType,
      pansPerBatch: view.pansPerBatch,
      ovenTemp: view.ovenTemp,
      ovenFan: view.ovenFan,
      cookMinutes: view.cookMinutes,
    });
    view.lines.forEach((line, index) => {
      lines.push({
        id: newId('snl'),
        snapshotRecipeId: snapshotId,
        ingredientName: line.ingredientName,
        amountPerServing: line.amountPerServing,
        unit: line.unit,
        prepNote: line.prepNote,
        sortOrder: (index + 1) * 10,
        altitudeRole: line.altitudeRole,
      });
    });
  }
  for (const swap of data.recipeSwaps) {
    if (!used.has(swap.recipeId)) continue;
    swaps.push({
      id: newId('sns'),
      retreatId,
      sourceRecipeId: swap.recipeId,
      dietaryTag: swap.dietaryTag,
      swapSourceRecipeId: swap.swapRecipeId,
    });
  }
  return { recipes, lines, swaps };
}

export function planClone(input: {
  source: Retreat;
  meals: readonly RetreatMeal[];
  items: readonly RetreatMealItem[];
  name: string;
  startDate: string;
  endDate: string;
  season: string;
  year: string;
  guestCount: number;
  staffCount: number;
  newId?: (prefix: string) => string;
}): { retreat: Retreat; meals: RetreatMeal[]; items: RetreatMealItem[] } {
  const newId = input.newId ?? createId;
  const retreatId = newId('ret');
  const retreat: Retreat = {
    ...input.source,
    id: retreatId,
    name: input.name.trim(),
    startDate: input.startDate,
    endDate: input.endDate,
    season: input.season,
    year: input.year,
    guestCount: input.guestCount,
    staffCount: input.staffCount,
    archivedAt: '',
    createdAt: '',
    updatedAt: '',
  };
  const meals: RetreatMeal[] = [];
  const items: RetreatMealItem[] = [];
  for (const meal of input.meals.filter((item) => item.retreatId === input.source.id)) {
    const mealId = newId('rml');
    meals.push({ ...meal, id: mealId, retreatId });
    for (const item of input.items.filter((row) => row.retreatMealId === meal.id)) {
      items.push({ ...item, id: newId('rmi'), retreatMealId: mealId });
    }
  }
  return { retreat, meals, items };
}

export function seasonRank(season: string): number {
  if (season === 'Spring') return 0;
  if (season === 'Summer') return 1;
  if (season === 'Fall') return 2;
  if (season === 'Winter') return 3;
  return 4;
}

/** Year, then Spring, Summer, Fall, Winter, then start date. */
export function compareRetreats(a: Retreat, b: Retreat): number {
  const year = (b.year || '0000').localeCompare(a.year || '0000');
  if (year !== 0) return year;
  const season = seasonRank(a.season) - seasonRank(b.season);
  if (season !== 0) return season;
  return a.startDate.localeCompare(b.startDate) || a.name.localeCompare(b.name);
}

export type { RecipeSwap };

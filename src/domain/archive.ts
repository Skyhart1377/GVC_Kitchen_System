/**
 * Live recipes versus a frozen retreat.
 *
 * A normal retreat stores recipe ids. Editing the recipe updates that retreat.
 * Archiving writes a snapshot of the recipe text, ingredient lines, and dietary
 * swaps. After that, the retreat reads the snapshot. A clone is a new live
 * retreat: it points at today's recipes and starts out unarchived.
 */

import { createId } from '../data/ids';
import { addYearsISO, daysBetween, shiftISODate, suggestSeasonYear } from './dates';
import { portionFactor } from './groups';
import { itemsForMeal } from './menu';
import type {
  GroupProfile,
  KitchenData,
  RecipeSwap,
  Retreat,
  RetreatMeal,
  RetreatMealItem,
  SnapshotRecipe,
  SnapshotRecipeIngredient,
  SnapshotSwap,
} from './models';
import { dietaryPeople, dietaryTagLabel, isEstimated, portionForDish } from './diet';
import { mealHeadcount } from './scaling';
import { altitudeFlag, altitudeOvenNote, type AltitudeFlag } from './altitude';
import { rawAmount } from './phase1';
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
  foodRole: string;
  yieldPercent: number;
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
  ovenType: string;
  lines: ViewLine[];
  estimated: boolean;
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
          foodRole: line.foodRole,
          yieldPercent: line.yieldPercent || 100,
        }));
      return { ...snap, id: snap.sourceRecipeId, lines, frozen: true, missingSnapshot: false, estimated: isEstimated(snap.notes) };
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
        foodRole: ingredient?.foodRole ?? '',
        yieldPercent: line.yieldPercent || 100,
      };
    });
  return {
    ...recipe,
    lines,
    frozen: false,
    missingSnapshot: Boolean(retreat && isArchived(retreat)),
    estimated: isEstimated(recipe.notes),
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
  return dietaryTagLabel(tag);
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
    const count = dietaryPeople(retreat, link.tag);
    if (count <= 0) continue;
    const view = viewRecipe(data, retreat, link.swapId);
    if (!view) continue;
    cooked.push({ tag: link.tag, label: tagLabel(link.tag), count, view });
  }
  return cooked;
}

export interface ScaledRow {
  ingredientName: string;
  totalAmount: number;
  unit: string;
  totalLabel: string;
  perPersonLabel: string;
  prepNote: string;
  flag: AltitudeFlag | null;
  /** Purchased amount when trim or cook loss applies. */
  rawLabel: string;
}

export function scaleView(
  lines: readonly ViewLine[],
  people: number,
  baked: boolean,
  profile?: GroupProfile | null,
): ScaledRow[] {
  const headcount = people > 0 ? people : 0;
  return lines.map((line) => {
    const factor = portionFactor(profile, line.foodRole);
    const total = line.amountPerServing * headcount * factor;
    const yieldPercent = line.yieldPercent || 100;
    const purchased = rawAmount(total, yieldPercent);
    return {
      ingredientName: line.ingredientName,
      totalAmount: total,
      unit: line.unit,
      totalLabel: formatQuantity(total, line.unit),
      perPersonLabel: formatQuantity(line.amountPerServing, line.unit),
      prepNote: line.prepNote,
      flag: altitudeFlag({ baked, role: line.altitudeRole, scaledAmount: total, unit: line.unit }),
      rawLabel: yieldPercent < 100 ? `${formatQuantity(purchased, line.unit)} as purchased` : '',
    };
  });
}

export interface PresentedDish {
  role: string;
  people: number;
  dietaryOnly: boolean;
  portionLabel: string;
  customLabel: string;
  view: RecipeView;
  rows: ScaledRow[];
  ovenNote: string;
  swaps: Array<SwapCook & { rows: ScaledRow[]; ovenNote: string }>;
}

export interface TemplateService {
  drinks: string;
  dressings: string;
  pansAndUtensils: string;
  prepTimeline: string;
}

export interface PresentedMeal {
  people: number;
  guests: number;
  staff: number;
  dishes: PresentedDish[];
  oven: OvenPlan;
  frozen: boolean;
  service: TemplateService | null;
}

function ovenNoteFor(view: RecipeView): string {
  if (!view.bakedGood) return '';
  return altitudeOvenNote(view.ovenTemp, view.cookMinutes);
}

export function presentMeal(data: KitchenData, retreat: Retreat, meal: RetreatMeal): PresentedMeal {
  const head = mealHeadcount(retreat, meal);
  const profile = data.groupProfiles.find((item) => item.id === retreat.groupProfileId) ?? null;
  const dishes: PresentedDish[] = [];
  const ovenDishes: OvenDish[] = [];
  for (const item of itemsForMeal(data.retreatMealItems, meal.id)) {
    if (item.isCustom === 'yes') {
      dishes.push({
        role: item.role,
        people: head.total,
        dietaryOnly: false,
        portionLabel: '',
        customLabel: item.customLabel || 'Note',
        view: {
          id: item.id,
          name: item.customLabel || 'Note',
          instructions: '',
          servings: 1,
          bakedGood: false,
          panType: '',
          pansPerBatch: 0,
          ovenTemp: 0,
          ovenFan: '',
          cookMinutes: 0,
          ovenType: 'none',
          lines: [],
          frozen: false,
          missingSnapshot: false,
          estimated: false,
        },
        rows: [],
        ovenNote: '',
        swaps: [],
      });
      continue;
    }
    const view = viewRecipe(data, retreat, item.recipeId);
    if (!view) continue;
    const portion = portionForDish({
      headcount: head.total,
      dietaryTag: item.dietaryTag,
      recipeId: item.recipeId,
      retreat,
      swaps: data.recipeSwaps,
    });
    const estimated = view.estimated || isEstimated(item.notes);
    const swaps = swapsFor(data, retreat, item.recipeId).map((swap) => ({
      ...swap,
      rows: scaleView(swap.view.lines, swap.count, swap.view.bakedGood, profile),
      ovenNote: ovenNoteFor(swap.view),
    }));
    dishes.push({
      role: item.role,
      people: portion.people,
      dietaryOnly: portion.dietaryOnly,
      portionLabel: portion.dietaryOnly ? `${dietaryTagLabel(portion.tag)} only · ${portion.people} people, not the full meal` : '',
      customLabel: '',
      view: { ...view, estimated },
      rows: scaleView(view.lines, portion.people, view.bakedGood, profile),
      ovenNote: ovenNoteFor(view),
      swaps,
    });
    ovenDishes.push({
      name: view.name,
      panType: view.panType,
      pansPerBatch: view.pansPerBatch,
      servings: view.servings,
      people: portion.people,
      ovenTemp: view.ovenTemp,
      ovenFan: view.ovenFan,
      ovenType: view.ovenType,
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
        ovenType: swap.view.ovenType,
      });
    }
  }
  const template = data.mealTemplates.find((item) => item.id === meal.templateId);
  const structuredPrep = template
    ? (data.mealTemplatePrepSteps ?? [])
        .filter((step) => step.templateId === template.id)
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((step) => `${step.when ? `[${step.when}] ` : ''}${step.task}`.trim())
        .filter(Boolean)
        .join('\n')
    : '';
  const prepTimeline = structuredPrep || template?.prepTimeline || '';
  const service = template && (template.drinks || template.dressings || template.pansAndUtensils || prepTimeline)
    ? {
        drinks: template.drinks,
        dressings: template.dressings,
        pansAndUtensils: template.pansAndUtensils,
        prepTimeline,
      }
    : null;
  return { people: head.total, guests: head.guests, staff: head.staff, dishes, oven: planOvens(ovenDishes), frozen: isArchived(retreat), service };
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
      ovenType: live.ovenType,
      leadHours: live.leadHours,
      leadNote: live.leadNote,
      isPlanB: live.isPlanB,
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
        foodRole: line.foodRole,
        yieldPercent: line.yieldPercent || 100,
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
      guestLabel: swap.guestLabel ?? '',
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
  const shift = daysBetween(input.source.startDate, input.startDate);
  for (const meal of input.meals.filter((item) => item.retreatId === input.source.id)) {
    const mealId = newId('rml');
    meals.push({ ...meal, id: mealId, retreatId, date: shiftISODate(meal.date, shift) });
    for (const item of input.items.filter((row) => row.retreatMealId === meal.id)) {
      items.push({ ...item, id: newId('rmi'), retreatMealId: mealId });
    }
  }
  return { retreat, meals, items };
}

/**
 * Clone last year's menu onto the dates being set up.
 * When no dates are typed yet, the copy lands one year later.
 * Pass id to drop the meals onto a retreat that was just started.
 */
export function planLastYearClone(input: {
  source: Retreat;
  meals: readonly RetreatMeal[];
  items: readonly RetreatMealItem[];
  profileId: string;
  name?: string;
  startDate?: string;
  endDate?: string;
  season?: string;
  year?: string;
  guestCount?: number;
  staffCount?: number;
  id?: string;
}): { retreat: Retreat; meals: RetreatMeal[]; items: RetreatMealItem[] } {
  const startDate = input.startDate || addYearsISO(input.source.startDate, 1);
  const endDate = input.endDate || addYearsISO(input.source.endDate, 1);
  const suggestion = suggestSeasonYear(startDate);
  const plan = planClone({
    source: input.source,
    meals: input.meals,
    items: input.items,
    name: (input.name || input.source.name).trim(),
    startDate,
    endDate,
    season: input.season || input.source.season,
    year: input.year || suggestion?.year || input.source.year,
    guestCount: input.guestCount && input.guestCount > 0 ? input.guestCount : input.source.guestCount,
    staffCount: input.staffCount && input.staffCount > 0 ? input.staffCount : input.source.staffCount,
  });
  plan.retreat.groupProfileId = input.profileId || input.source.groupProfileId;
  if (input.id && input.id !== plan.retreat.id) {
    for (const meal of plan.meals) meal.retreatId = input.id;
    plan.retreat.id = input.id;
  }
  return plan;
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

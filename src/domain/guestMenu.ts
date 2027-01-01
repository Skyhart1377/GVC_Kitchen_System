/**
 * Guest menu layout for one landscape letter page.
 * Days with no meals stay hidden. Empty meal cells stay blank.
 * Font and padding shrink until the page fits, down to a 7pt floor.
 */

import { MEAL_SLOTS, mealSlotLabel, type MealSlot } from './catalog';
import { drinksForMeal, serveTime } from './calendar';
import { weekdayShort } from './dates';
import { itemsForMeal, mealsOnDate, scheduledDates } from './menu';
import type { KitchenData, Retreat, RetreatMeal } from './models';
import { isArchived, viewRecipe } from './archive';

export const GUEST_PAGE_HEIGHT_IN = 7.7;
export const GUEST_FONT_START_PT = 11;
export const GUEST_FONT_FLOOR_PT = 7;

export interface GuestDishLine {
  name: string;
  gfSubstitute: string;
}

export interface GuestMealCell {
  mealName: string;
  dishes: GuestDishLine[];
  drinks: string;
}

export interface GuestMenuModel {
  title: string;
  datesLabel: string;
  eventType: string;
  spanLabel: string;
  days: { date: string; weekday: string }[];
  slots: { slot: MealSlot; label: string; time: string }[];
  cells: Record<string, GuestMealCell | null>;
  maxCellLines: number;
}

export interface GuestMenuFit {
  fontPt: number;
  paddingPx: number;
  fits: boolean;
  contentHeightIn: number;
  pageHeightIn: number;
}

function cellKey(date: string, slot: string): string {
  return `${date}:${slot}`;
}

export function guestMenuSpanLabel(dates: readonly string[]): string {
  if (dates.length === 0) return 'Menu';
  const first = weekdayShort(dates[0] ?? '');
  const last = weekdayShort(dates[dates.length - 1] ?? '');
  if (!first) return 'Menu';
  if (first === last) return `${first} Menu`;
  return `${first} – ${last} Menu`;
}

export function buildGuestMenu(data: KitchenData, retreat: Retreat): GuestMenuModel {
  const meals = data.retreatMeals.filter((meal) => meal.retreatId === retreat.id);
  const days = scheduledDates(meals).map((date) => ({ date, weekday: weekdayShort(date) }));
  const slots = (meals.some((meal) => meal.mealSlot === 'snack') ? [...MEAL_SLOTS] : (['breakfast', 'lunch', 'dinner', 'snack'] as MealSlot[])).map(
    (slot) => ({
      slot,
      label: slot === 'snack' ? 'Evening snack' : mealSlotLabel(slot),
      time: slot === 'snack' ? '' : serveTime(retreat, slot),
    }),
  );
  const cells: Record<string, GuestMealCell | null> = {};
  let maxCellLines = 1;
  for (const day of days) {
    for (const slot of slots) {
      const meal = mealsOnDate(meals, day.date).find((item) => item.mealSlot === slot.slot);
      if (!meal) {
        cells[cellKey(day.date, slot.slot)] = null;
        continue;
      }
      const cell = mealCell(data, retreat, meal);
      cells[cellKey(day.date, slot.slot)] = cell;
      const lines = 1 + cell.dishes.length + (cell.drinks ? 1 : 0);
      if (lines > maxCellLines) maxCellLines = lines;
    }
  }
  return {
    title: retreat.name,
    datesLabel: retreat.startDate && retreat.endDate ? `${retreat.startDate} – ${retreat.endDate}` : '',
    eventType: retreat.eventType.trim(),
    spanLabel: guestMenuSpanLabel(days.map((day) => day.date)),
    days,
    slots,
    cells,
    maxCellLines,
  };
}

function mealCell(data: KitchenData, retreat: Retreat, meal: RetreatMeal): GuestMealCell {
  const dishes: GuestDishLine[] = [];
  for (const item of itemsForMeal(data.retreatMealItems, meal.id)) {
    if (item.isCustom === 'yes') {
      dishes.push({ name: item.customLabel || 'Note', gfSubstitute: '' });
      continue;
    }
    const view = viewRecipe(data, retreat, item.recipeId);
    if (!view) continue;
    // The red label is the gluten-free swap recipe's name. No swap means no label.
    const sourceId = item.swappedFromRecipeId || item.recipeId;
    const original = item.swappedFromRecipeId ? viewRecipe(data, retreat, item.swappedFromRecipeId) : null;
    dishes.push({
      name: original?.name || view.name,
      gfSubstitute: glutenFreeSwapName(data, retreat, sourceId),
    });
  }
  const template = meal.templateId ? data.mealTemplates.find((entry) => entry.id === meal.templateId)?.drinks ?? '' : '';
  return {
    mealName: meal.name,
    dishes,
    drinks: drinksForMeal(meal, template, retreat.allDayDrinks === 'yes'),
  };
}

/**
 * Guest PDF label for a gluten-free substitute.
 * Uses guestLabel when it is filled in, otherwise the swap recipe name.
 * Blank when the recipe has no gluten-free swap.
 */
export function glutenFreeSwapName(data: KitchenData, retreat: Retreat, recipeId: string): string {
  if (isArchived(retreat)) {
    const swap = data.snapshotSwaps.find(
      (entry) => entry.retreatId === retreat.id && entry.sourceRecipeId === recipeId && entry.dietaryTag === 'gf' && entry.swapSourceRecipeId,
    );
    if (!swap) return '';
    return (swap.guestLabel ?? '').trim() || viewRecipe(data, retreat, swap.swapSourceRecipeId)?.name || '';
  }
  const swap = data.recipeSwaps.find((entry) => entry.recipeId === recipeId && entry.dietaryTag === 'gf' && entry.swapRecipeId);
  if (!swap) return '';
  return (swap.guestLabel ?? '').trim() || viewRecipe(data, retreat, swap.swapRecipeId)?.name || '';
}

export function guestCell(model: GuestMenuModel, date: string, slot: string): GuestMealCell | null {
  return model.cells[cellKey(date, slot)] ?? null;
}

/** True when every shown day has no meal in this slot. */
export function guestSlotEmpty(model: GuestMenuModel, slot: string): boolean {
  return model.days.every((day) => !guestCell(model, day.date, slot));
}

/**
 * Shrink type and padding until the estimated page fits.
 * If the 7pt floor still overflows, fits is false and nothing is dropped.
 */
export function fitGuestMenu(input: {
  dayCount: number;
  mealRows: number;
  maxCellLines: number;
  showDrinks: boolean;
  emptyRows?: number;
}): GuestMenuFit {
  const pageHeightIn = GUEST_PAGE_HEIGHT_IN;
  let fontPt = GUEST_FONT_START_PT;
  let paddingPx = 6;
  let contentHeightIn = estimateHeight(input, fontPt, paddingPx);
  while (contentHeightIn > pageHeightIn && fontPt > GUEST_FONT_FLOOR_PT) {
    fontPt = Math.max(GUEST_FONT_FLOOR_PT, Math.round((fontPt - 0.5) * 10) / 10);
    paddingPx = Math.max(2, paddingPx - 0.4);
    contentHeightIn = estimateHeight(input, fontPt, paddingPx);
  }
  return {
    fontPt,
    paddingPx,
    fits: contentHeightIn <= pageHeightIn,
    contentHeightIn,
    pageHeightIn,
  };
}

function estimateHeight(
  input: { mealRows: number; maxCellLines: number; showDrinks: boolean; emptyRows?: number },
  fontPt: number,
  paddingPx: number,
): number {
  const lineIn = (fontPt * 1.25) / 72;
  const padIn = (paddingPx * 2) / 96;
  const headerIn = (fontPt * 3.4) / 72 + 0.18;
  const footerIn = (fontPt * 1.8) / 72 + 0.12;
  const lines = Math.max(1, input.maxCellLines) + (input.showDrinks ? 0 : -0.4);
  const rowIn = padIn + lineIn * Math.max(2, lines);
  const emptyRows = Math.min(input.mealRows, input.emptyRows ?? 0);
  const filledRows = input.mealRows - emptyRows;
  const emptyRowIn = padIn + lineIn;
  return headerIn + filledRows * rowIn + emptyRows * emptyRowIn + footerIn;
}

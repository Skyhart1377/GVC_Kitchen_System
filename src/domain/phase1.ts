/**
 * Phase 1 kitchen math that sits beside scaling:
 * thaw reminders, variety, same-day batching, a backwards cook clock,
 * cost per head, trim yield, and the current week.
 */

import { eachDate } from './dates';
import type { Ingredient, Recipe, RecipeIngredient, Retreat, RetreatMeal, RetreatMealItem } from './models';
import { slotIndex } from './catalog';
import { formatQuantity } from './units';

export function rawAmount(cooked: number, yieldPercent: number): number {
  const yieldFactor = yieldPercent > 0 && yieldPercent < 100 ? yieldPercent / 100 : 1;
  return cooked / yieldFactor;
}

export function parseClock(value: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
}

export function formatClock(minutes: number): string {
  const day = ((minutes % 1440) + 1440) % 1440;
  const hours = Math.floor(day / 60);
  const mins = day % 60;
  const suffix = hours >= 12 ? 'PM' : 'AM';
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${hour12}:${String(mins).padStart(2, '0')} ${suffix}`;
}

export interface TimelineStep {
  at: string;
  text: string;
}

/** Work backward from the serve time. Warm hold is 250°F low fan. */
export function backwardsTimeline(
  serveTime: string,
  dishes: readonly { name: string; cookMinutes: number; warmHold: boolean }[],
): TimelineStep[] {
  const serve = parseClock(serveTime);
  if (serve === null) return [];
  const steps: { minutes: number; text: string }[] = [{ minutes: serve, text: 'Serve' }];
  for (const dish of dishes) {
    if (dish.cookMinutes <= 0) continue;
    const start = serve - dish.cookMinutes;
    steps.push({
      minutes: start,
      text: dish.warmHold ? `Move ${dish.name} to warm hold` : `Start ${dish.name}`,
    });
  }
  return steps
    .sort((a, b) => a.minutes - b.minutes)
    .map((step) => ({ at: formatClock(step.minutes), text: step.text }));
}

export interface PrepReminder {
  text: string;
}

export function prepReminders(input: {
  today: string;
  retreats: readonly Pick<Retreat, 'id' | 'name' | 'archivedAt'>[];
  meals: readonly Pick<RetreatMeal, 'id' | 'retreatId' | 'date' | 'name' | 'mealSlot'>[];
  items: readonly Pick<RetreatMealItem, 'retreatMealId' | 'recipeId' | 'isCustom'>[];
  recipes: readonly Pick<Recipe, 'id' | 'name' | 'leadHours' | 'leadNote'>[];
}): PrepReminder[] {
  const reminders: PrepReminder[] = [];
  for (const meal of input.meals) {
    const retreat = input.retreats.find((item) => item.id === meal.retreatId);
    if (!retreat || retreat.archivedAt) continue;
    if (!meal.date) continue;
    for (const item of input.items) {
      if (item.retreatMealId !== meal.id || item.isCustom === 'yes' || !item.recipeId) continue;
      const recipe = input.recipes.find((entry) => entry.id === item.recipeId);
      if (!recipe || recipe.leadHours <= 0) continue;
      const leadDays = Math.ceil(recipe.leadHours / 24);
      const start = shiftDate(meal.date, -leadDays);
      if (input.today >= start && input.today <= meal.date) {
        reminders.push({
          text: `${recipe.leadNote || 'Prep'} by ${shortDay(meal.date)} · ${recipe.name} for ${meal.name || meal.mealSlot} (${retreat.name}).`,
        });
      }
    }
  }
  return reminders;
}

/** Thu Dec 31, without the year, for a reminder line. */
function shortDay(iso: string): string {
  const [year, month, day] = iso.split('-').map(Number);
  if (!year || !month || !day) return iso;
  const date = new Date(year, month - 1, day);
  const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${weekdays[date.getDay()] ?? ''} ${months[month - 1] ?? ''} ${day}`.trim();
}

function shiftDate(iso: string, days: number): string {
  const [year, month, day] = iso.split('-').map(Number);
  if (!year || !month || !day) return iso;
  const date = new Date(year, month - 1, day);
  date.setDate(date.getDate() + days);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function varietyWarnings(input: {
  meals: readonly RetreatMeal[];
  items: readonly RetreatMealItem[];
  lines: readonly RecipeIngredient[];
  ingredients: readonly Pick<Ingredient, 'id' | 'name' | 'foodRole'>[];
}): string[] {
  const ordered = [...input.meals].sort((a, b) => a.date.localeCompare(b.date) || slotIndex(a.mealSlot) - slotIndex(b.mealSlot));
  const warnings: string[] = [];
  for (let index = 1; index < ordered.length; index += 1) {
    const previous = ordered[index - 1];
    const current = ordered[index];
    if (!previous || !current) continue;
    for (const role of ['protein', 'starch'] as const) {
      const shared = sharedRole(previous, current, role, input);
      if (shared) {
        warnings.push(`${shared} is a ${role} in ${previous.name || previous.mealSlot} and again in ${current.name || current.mealSlot}.`);
      }
    }
  }
  return warnings;
}

function namesFor(meal: RetreatMeal, role: string, input: {
  items: readonly RetreatMealItem[];
  lines: readonly RecipeIngredient[];
  ingredients: readonly Pick<Ingredient, 'id' | 'name' | 'foodRole'>[];
}): string[] {
  const recipeIds = input.items.filter((item) => item.retreatMealId === meal.id && item.isCustom !== 'yes').map((item) => item.recipeId);
  const ingredientIds = input.lines.filter((line) => recipeIds.includes(line.recipeId)).map((line) => line.ingredientId);
  return input.ingredients
    .filter((ingredient) => ingredient.foodRole === role && ingredientIds.includes(ingredient.id))
    .map((ingredient) => ingredient.name);
}

function sharedRole(a: RetreatMeal, b: RetreatMeal, role: string, input: {
  items: readonly RetreatMealItem[];
  lines: readonly RecipeIngredient[];
  ingredients: readonly Pick<Ingredient, 'id' | 'name' | 'foodRole'>[];
}): string {
  const left = new Set(namesFor(a, role, input));
  return namesFor(b, role, input).find((name) => left.has(name)) ?? '';
}

export interface LaterPrep {
  name: string;
  laterLabel: string;
}

export function laterToday(input: {
  meal: RetreatMeal;
  dayMeals: readonly RetreatMeal[];
  items: readonly RetreatMealItem[];
  lines: readonly RecipeIngredient[];
  ingredients: readonly Pick<Ingredient, 'id' | 'name'>[];
  peopleFor: (meal: RetreatMeal, recipeId: string) => number;
}): LaterPrep[] {
  const laterMeals = input.dayMeals.filter((meal) => meal.date === input.meal.date && slotIndex(meal.mealSlot) > slotIndex(input.meal.mealSlot));
  const currentIds = input.items.filter((item) => item.retreatMealId === input.meal.id).map((item) => item.recipeId);
  const currentLines = input.lines.filter((line) => currentIds.includes(line.recipeId));
  const results: LaterPrep[] = [];
  for (const line of currentLines) {
    const ingredient = input.ingredients.find((item) => item.id === line.ingredientId);
    if (!ingredient) continue;
    let later = 0;
    for (const meal of laterMeals) {
      const ids = input.items.filter((item) => item.retreatMealId === meal.id).map((item) => item.recipeId);
      for (const other of input.lines.filter((entry) => ids.includes(entry.recipeId) && entry.ingredientId === line.ingredientId)) {
        later += other.amountPerServing * input.peopleFor(meal, other.recipeId);
      }
    }
    if (later > 0) results.push({ name: ingredient.name, laterLabel: formatQuantity(later, line.unit) });
  }
  return results;
}

export function unitPrice(casePrice: string, packSize: string): number | null {
  const price = Number(casePrice);
  const size = Number(packSize);
  if (!Number.isFinite(price) || !Number.isFinite(size) || price < 0 || size <= 0) return null;
  return price / size;
}

export function lineCost(input: { amount: number; unit: string; packUnit: string; casePrice: string; packSize: string; yieldPercent: number }): number | null {
  if (input.unit.trim().toLowerCase() !== input.packUnit.trim().toLowerCase()) return null;
  const price = unitPrice(input.casePrice, input.packSize);
  if (price === null) return null;
  return rawAmount(input.amount, input.yieldPercent) * price;
}

/** Sunday through Saturday that contains the date. */
export function weekContaining(iso: string): { start: string; end: string } {
  const [year, month, day] = iso.split('-').map(Number);
  const date = new Date(year || 2027, (month || 1) - 1, day || 1);
  const sunday = new Date(date);
  sunday.setDate(date.getDate() - date.getDay());
  const start = `${sunday.getFullYear()}-${String(sunday.getMonth() + 1).padStart(2, '0')}-${String(sunday.getDate()).padStart(2, '0')}`;
  const days = eachDate(start, shiftDate(start, 6));
  return { start, end: days.at(-1) ?? start };
}

export function overlapsWeek(retreat: Pick<Retreat, 'startDate' | 'endDate'>, start: string, end: string): boolean {
  return Boolean(retreat.startDate && retreat.endDate && retreat.startDate <= end && retreat.endDate >= start);
}

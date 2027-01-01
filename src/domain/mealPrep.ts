/**
 * Per-meal prep math: serving-line chafers, the dietary line, a backwards
 * prep clock, recipe-card steps, and the chef split by whole dish.
 * Amounts always come from the existing scaling math.
 */

import { presentMeal } from './archive';
import { serveTime } from './calendar';
import { mealSlotLabel } from './catalog';
import { dietaryPeople, dietaryTagLabel } from './diet';
import { itemsForMeal } from './menu';
import type { KitchenData, MealTemplateItem, Retreat, RetreatMeal } from './models';
import { formatClock, parseClock } from './phase1';
import { mealHeadcount } from './scaling';
import { displaySteps, isPlaceholderRecipe } from './steps';

export type ChaferKind = 'Hot' | 'Cold' | 'None';

export interface ServingLine {
  id: string;
  recipeId: string;
  name: string;
  role: string;
  dietaryTag: string;
  servedIn: string;
  temp: string;
  utensil: string;
  utensilQty: string;
  panSize: string;
  chafer: ChaferKind;
  dietary: boolean;
}

export interface ChaferCount {
  hot: number;
  cold: number;
  label: string;
}

/** Sterno holds hot, Iced holds cold, anything else needs no chafer. */
export function defaultChafer(temp: string): ChaferKind {
  const value = temp.trim().toLowerCase();
  if (value === 'sterno') return 'Hot';
  if (value === 'iced') return 'Cold';
  return 'None';
}

/** A typed Hot, Cold, or None wins. Blank uses the default from Temp. */
export function resolvedChafer(temp: string, chafer: string): ChaferKind {
  const value = chafer.trim();
  if (value === 'Hot' || value === 'Cold' || value === 'None') return value;
  return defaultChafer(temp);
}

function panUnits(panSize: string): number {
  return panSize.trim().toLowerCase() === 'half' ? 0.5 : 1;
}

function countKind(lines: readonly ServingLine[], kind: 'Hot' | 'Cold'): number {
  return lines.filter((line) => line.chafer === kind).reduce((sum, line) => sum + panUnits(line.panSize), 0);
}

function chaferLabel(hot: number, cold: number): string {
  if (hot > 0 && cold > 0) return `Hot: ${hot} · Cold: ${cold}`;
  if (hot > 0) return `# of chafers: ${hot}`;
  if (cold > 0) return `# of chafers: ${cold}`;
  return '# of chafers: 0';
}

export function countChafers(lines: readonly ServingLine[]): ChaferCount {
  const hot = countKind(lines, 'Hot');
  const cold = countKind(lines, 'Cold');
  return { hot, cold, label: chaferLabel(hot, cold) };
}

function servingFields(item: MealTemplateItem | undefined): Pick<ServingLine, 'servedIn' | 'temp' | 'utensil' | 'utensilQty' | 'panSize' | 'chafer'> {
  const temp = item?.temp ?? '';
  return {
    servedIn: item?.servedIn ?? '',
    temp,
    utensil: item?.utensil ?? '',
    utensilQty: item?.utensilQty ?? '',
    panSize: item?.panSize ?? '',
    chafer: resolvedChafer(temp, item?.chafer ?? ''),
  };
}

/** Serving rows for one retreat meal, in the meal's line order. */
export function servingLines(data: KitchenData, _retreat: Retreat, meal: RetreatMeal): ServingLine[] {
  const mealItems = itemsForMeal(data.retreatMealItems, meal.id);
  const templateItems = meal.templateId
    ? data.mealTemplateItems.filter((item) => item.templateId === meal.templateId)
    : [];
  return mealItems
    .filter((item) => item.recipeId || item.isCustom === 'yes')
    .map((item) => {
      const templateItem =
        templateItems.find((row) => row.id === item.sourceTemplateItemId) ??
        templateItems.find((row) => row.recipeId === item.recipeId);
      const recipe = data.recipes.find((entry) => entry.id === item.recipeId);
      const fields = servingFields(templateItem);
      return {
        id: item.id,
        recipeId: item.recipeId,
        name: item.customLabel || recipe?.name || 'Recipe',
        role: item.role,
        dietaryTag: item.dietaryTag,
        ...fields,
        dietary: Boolean(item.dietaryTag),
      };
    });
}

export interface DietaryLine {
  label: string;
  count: number;
  chafer: ChaferCount;
}

export function dietaryServingLines(data: KitchenData, retreat: Retreat, meal: RetreatMeal): DietaryLine[] {
  const lines = servingLines(data, retreat, meal);
  const presented = presentMeal(data, retreat, meal);
  const rows: DietaryLine[] = [];
  const seen = new Set<string>();

  // Retreat dishes do not carry dietary rows. Read them from the linked meal block.
  for (const item of templateDietaryItems(data, meal)) {
    const recipe = data.recipes.find((entry) => entry.id === item.recipeId);
    const name = recipe?.name || 'Dietary dish';
    const tag = item.dietaryTag ? dietaryTagLabel(item.dietaryTag) : 'Dietary line';
    const count = item.dietaryTag ? dietaryPeople(retreat, item.dietaryTag) : 0;
    const key = `${item.id}:${name}`;
    if (seen.has(key)) continue;
    seen.add(key);
    rows.push({
      label: `${name} · ${tag}`,
      count,
      chafer: countChafers([
        {
          id: item.id,
          recipeId: item.recipeId,
          name,
          role: item.role,
          dietaryTag: item.dietaryTag,
          servedIn: item.servedIn ?? '',
          temp: item.temp ?? '',
          utensil: item.utensil ?? '',
          utensilQty: item.utensilQty ?? '',
          panSize: item.panSize ?? '',
          chafer: resolvedChafer(item.temp ?? '', item.chafer ?? ''),
          dietary: true,
        },
      ]),
    });
  }

  for (const line of lines.filter((item) => item.dietary)) {
    const count = dietaryPeople(retreat, line.dietaryTag);
    const key = `${line.id}:${line.name}`;
    if (seen.has(key)) continue;
    seen.add(key);
    rows.push({ label: `${line.name} · ${dietaryTagLabel(line.dietaryTag)}`, count, chafer: countChafers([line]) });
  }
  for (const dish of presented.dishes) {
    for (const swap of dish.swaps) {
      const swapLine = lines.find((line) => line.recipeId === swap.view.id);
      const key = `swap:${swap.view.id}:${swap.label}`;
      if (seen.has(key)) continue;
      seen.add(key);
      rows.push({
        label: `${swap.view.name} · ${swap.label}`,
        count: swap.count,
        chafer: countChafers(swapLine ? [swapLine] : []),
      });
    }
  }
  return rows;
}

/** Dietary serving lines from the meal block this retreat meal was placed from. */
export function templateDietaryItems(data: KitchenData, meal: RetreatMeal): MealTemplateItem[] {
  const templateId = meal.templateId || data.retreatMealItems.find((item) => item.retreatMealId === meal.id)?.sourceTemplateId || '';
  if (!templateId) return [];
  return data.mealTemplateItems
    .filter((item) => item.templateId === templateId && (item.lineType ?? '').trim().toLowerCase() === 'dietary')
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

export interface PrepClockStep {
  timeLeft: string;
  time: string;
  task: string;
  assignedTo: string;
}

/** Count back from the meal serve time. Oven dishes carry their temperature. */
export function mealPrepClock(data: KitchenData, retreat: Retreat, meal: RetreatMeal): PrepClockStep[] {
  const serveLabel = serveTime(retreat, meal.mealSlot, meal);
  const serve = parseClock(toClock(serveLabel));
  if (serve === null) return [];

  // Prefer the structured MealTemplatePrepSteps timeline when the block has one.
  const prepSteps = meal.templateId
    ? (data.mealTemplatePrepSteps ?? [])
        .filter((step) => step.templateId === meal.templateId)
        .sort((a, b) => b.offsetMinutes - a.offsetMinutes || a.sortOrder - b.sortOrder)
    : [];
  if (prepSteps.length > 0) {
    const rows = prepSteps.map((step) => {
      const minutes = serve - Math.max(step.offsetMinutes, 0);
      const when = step.when && step.when !== 'Day Of' ? `${step.when}: ` : '';
      const oven = step.ovenTemp > 0 ? ` · Oven ${step.ovenTemp}°F` : '';
      return {
        timeLeft: formatLead(Math.max(step.offsetMinutes, 0)),
        time: formatClock(minutes),
        task: `${when}${step.task}${oven}`,
        assignedTo: step.assignedCook,
      };
    });
    rows.push({ timeLeft: '0 min', time: formatClock(serve), task: 'Serve', assignedTo: '' });
    return rows;
  }

  const presented = presentMeal(data, retreat, meal);
  const steps: { minutes: number; task: string }[] = [{ minutes: serve, task: 'Serve' }];
  for (const dish of presented.dishes) {
    if (dish.view.cookMinutes <= 0 && dish.view.ovenTemp <= 0) continue;
    const start = serve - Math.max(dish.view.cookMinutes, 0);
    const oven = dish.view.ovenTemp > 0 ? ` · Oven ${dish.view.ovenTemp}°F` : '';
    steps.push({
      minutes: start,
      task: `${dish.view.ovenTemp > 0 ? 'Start' : 'Prep'} ${dish.view.name}${oven}`,
    });
  }
  return steps
    .sort((a, b) => a.minutes - b.minutes)
    .map((step) => ({
      timeLeft: formatLead(serve - step.minutes),
      time: formatClock(step.minutes),
      task: step.task,
      assignedTo: '',
    }));
}

function toClock(label: string): string {
  if (parseClock(label) !== null) return label;
  const match = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(label.trim());
  if (!match) return label;
  let hours = Number(match[1]) % 12;
  if (match[3]?.toUpperCase() === 'PM') hours += 12;
  return `${String(hours).padStart(2, '0')}:${match[2]}`;
}

function formatLead(minutes: number): string {
  if (minutes <= 0) return '0 min';
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hours === 0) return `${mins} min`;
  if (mins === 0) return `${hours} hr`;
  return `${hours} hr ${mins} min`;
}

export interface RecipeCardDish {
  id: string;
  name: string;
  role: string;
  dietary: boolean;
  leadHours: number;
  ovenTemp: number;
  bakedGood: boolean;
  ingredients: string[];
  steps: string[];
  holding: string;
  placeholder: boolean;
}

export function recipeCardDishes(data: KitchenData, retreat: Retreat, meal: RetreatMeal): RecipeCardDish[] {
  const presented = presentMeal(data, retreat, meal);
  const dishes: RecipeCardDish[] = presented.dishes.map((dish) => ({
    id: dish.view.id,
    name: dish.customLabel || dish.view.name,
    role: dish.role,
    dietary: dish.dietaryOnly,
    leadHours: data.recipes.find((recipe) => recipe.id === dish.view.id)?.leadHours ?? 0,
    ovenTemp: dish.view.ovenTemp,
    bakedGood: dish.view.bakedGood,
    ingredients: dish.rows.map((row) => {
      const note = row.prepNote ? `, ${row.prepNote}` : '';
      return `${row.totalLabel} ${row.ingredientName}${note}`;
    }),
    steps: displaySteps(data, dish.view.id, dish.view.instructions),
    holding: holdingNote(dish.view.instructions, dish.view.ovenFan),
    placeholder: isPlaceholderRecipe(data.recipes.find((recipe) => recipe.id === dish.view.id)),
  }));
  for (const dish of presented.dishes) {
    for (const swap of dish.swaps) {
      dishes.push({
        id: swap.view.id,
        name: swap.view.name,
        role: dish.role,
        dietary: true,
        leadHours: data.recipes.find((recipe) => recipe.id === swap.view.id)?.leadHours ?? 0,
        ovenTemp: swap.view.ovenTemp,
        bakedGood: swap.view.bakedGood,
        ingredients: swap.rows.map((row) => `${row.totalLabel} ${row.ingredientName}`),
        steps: displaySteps(data, swap.view.id, swap.view.instructions),
        holding: holdingNote(swap.view.instructions, swap.view.ovenFan),
        placeholder: isPlaceholderRecipe(data.recipes.find((recipe) => recipe.id === swap.view.id)),
      });
    }
  }

  // Dietary-line dishes from the meal block come after the regular retreat dishes.
  for (const item of templateDietaryItems(data, meal)) {
    if (dishes.some((dish) => dish.id === item.recipeId && dish.dietary)) continue;
    const recipe = data.recipes.find((entry) => entry.id === item.recipeId);
    if (!recipe) continue;
    dishes.push({
      id: recipe.id,
      name: recipe.name,
      role: item.role,
      dietary: true,
      leadHours: recipe.leadHours,
      ovenTemp: recipe.ovenTemp,
      bakedGood: recipe.bakedGood,
      ingredients: data.recipeIngredients
        .filter((line) => line.recipeId === recipe.id)
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((line) => {
          const food = data.ingredients.find((entry) => entry.id === line.ingredientId);
          return `${line.amountPerServing} ${line.unit} ${food?.name ?? 'Ingredient'}`.trim();
        }),
      steps: displaySteps(data, recipe.id, recipe.instructions),
      holding: holdingNote(recipe.instructions, recipe.ovenFan),
      placeholder: isPlaceholderRecipe(recipe),
    });
  }

  const regular = dishes.filter((dish) => !dish.dietary).sort((a, b) => b.leadHours - a.leadHours || a.name.localeCompare(b.name));
  const dietary = dishes.filter((dish) => dish.dietary);
  return [...regular, ...dietary];
}

export function splitSteps(instructions: string): string[] {
  return instructions
    .split(/\n+/)
    .map((line) => line.replace(/^\s*\d+[\).:-]\s*/, '').trim())
    .filter((line) => line && !/^holding:/i.test(line));
}

function holdingNote(instructions: string, ovenFan: string): string {
  const line = instructions.split(/\n+/).find((entry) => /hold/i.test(entry));
  if (line) return line.replace(/^holding:\s*/i, '').trim();
  if (ovenFan === 'low') return 'Warm hold at 250°F, low fan.';
  return '';
}

export type ChefCount = 1 | 2 | 3;

export interface CookColumn {
  label: string;
  dishes: RecipeCardDish[];
}

function isCookA(dish: RecipeCardDish): boolean {
  return !dish.dietary && (dish.role === 'main' || dish.ovenTemp > 0);
}

/** Split by whole dish. Step-level tags are not on recipes yet. */
export function splitByChef(dishes: readonly RecipeCardDish[], chefs: ChefCount): CookColumn[] {
  if (chefs === 1) return [{ label: '1 cook', dishes: [...dishes] }];
  const cookA = dishes.filter(isCookA);
  const cookC = dishes.filter((dish) => dish.dietary);
  const cookB = dishes.filter((dish) => !isCookA(dish) && !dish.dietary);
  if (chefs === 2) {
    return [
      { label: 'Cook A · mains and oven', dishes: cookA },
      { label: 'Cook B · sides and line', dishes: [...cookB, ...cookC] },
    ];
  }
  return [
    { label: 'Cook A · mains and oven', dishes: cookA },
    { label: 'Cook B · sides and line', dishes: cookB },
    { label: 'Cook C · dietary and line setup', dishes: cookC },
  ];
}

export function mealHeadsUp(data: KitchenData, retreat: Retreat, meal: RetreatMeal): string {
  const presented = presentMeal(data, retreat, meal);
  const notes: string[] = [];
  for (const dish of presented.dishes) {
    const recipe = data.recipes.find((entry) => entry.id === dish.view.id);
    if (recipe && recipe.leadHours > 0) notes.push(`${recipe.leadNote || 'Prep'} ${recipe.name} ahead`);
    for (const swap of dish.swaps) {
      if (swap.count > 0) notes.push(`${swap.view.name} for ${swap.count}`);
    }
  }
  return notes.join(' · ');
}

export function recipeCardMeta(data: KitchenData, retreat: Retreat, meal: RetreatMeal): string {
  const presented = presentMeal(data, retreat, meal);
  const parts = [`Makes ${presented.people} servings`];
  const minutes = Math.max(0, ...presented.dishes.map((dish) => dish.view.cookMinutes));
  if (minutes > 0) parts.push(`~${formatLead(minutes)}`);
  if (presented.dishes.some((dish) => dish.view.bakedGood)) parts.push('Adjusted for 8,300 ft');
  return parts.join(' | ');
}

export function mealPrepTitle(retreat: Retreat, meal: RetreatMeal, dayLabel: string): string {
  const head = mealHeadcount(retreat, meal);
  return `${meal.name || mealSlotLabel(meal.mealSlot)} · ${dayLabel} · ${head.total} to feed`;
}

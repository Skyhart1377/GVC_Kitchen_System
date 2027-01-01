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
import { displaySteps, isPlaceholderRecipe, prepStepViews, type PrepStepView } from './steps';
import { formatNumber, formatQuantity, isKnownKitchenUnit } from './units';
import { PAN_LABELS, type PanType } from './ovens';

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
  recipeId: string;
  sameAsMain: boolean;
}

export function dietaryServingLines(data: KitchenData, retreat: Retreat, meal: RetreatMeal): DietaryLine[] {
  const lines = servingLines(data, retreat, meal);
  const presented = presentMeal(data, retreat, meal);
  const rows: DietaryLine[] = [];
  const seen = new Set<string>();
  const mainRecipeIds = new Set(lines.filter((line) => !line.dietary && line.recipeId).map((line) => line.recipeId));

  // Retreat dishes do not carry dietary rows. Read them from the linked meal block.
  for (const item of templateDietaryItems(data, meal)) {
    const recipe = data.recipes.find((entry) => entry.id === item.recipeId);
    const name = recipe?.name || 'Dietary dish';
    const tag = item.dietaryTag ? dietaryTagLabel(item.dietaryTag) : 'Dietary line';
    const count = item.dietaryTag ? dietaryPeople(retreat, item.dietaryTag) : 0;
    const key = `${item.id}:${name}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const sameAsMain = Boolean(item.recipeId && mainRecipeIds.has(item.recipeId));
    rows.push({
      // Keep the dietary line, but say when it is the same recipe already on the meal.
      label: sameAsMain ? `${name}, dietary: same recipe as main` : `${name} · ${tag}`,
      count,
      recipeId: item.recipeId,
      sameAsMain,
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
    rows.push({
      label: `${line.name} · ${dietaryTagLabel(line.dietaryTag)}`,
      count,
      recipeId: line.recipeId,
      sameAsMain: false,
      chafer: countChafers([line]),
    });
  }
  for (const dish of presented.dishes) {
    for (const swap of dish.swaps) {
      const swapLine = lines.find((line) => line.recipeId === swap.view.id);
      const key = `swap:${swap.view.id}:${swap.label}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const sameAsMain = mainRecipeIds.has(swap.view.id);
      rows.push({
        label: sameAsMain ? `${swap.view.name}, dietary: same recipe as main` : `${swap.view.name} · ${swap.label}`,
        count: swap.count,
        recipeId: swap.view.id,
        sameAsMain,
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

export interface PrepIngredientLine {
  name: string;
  amountLabel: string;
  /** Same scaled number the amount label was built from. */
  scaledAmount: number;
  checkUnit: boolean;
  note: string;
}

export interface StepTextPart {
  text: string;
  chip?: boolean;
  checkUnit?: boolean;
}

export interface DietarySwapNote {
  label: string;
  recipeId: string;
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
  ingredientLines: PrepIngredientLine[];
  steps: string[];
  stepViews: PrepStepView[];
  holding: string;
  placeholder: boolean;
  people: number;
  pansLabel: string;
  timeLabel: string;
  dietarySwaps: DietarySwapNote[];
}

export interface PrepBoard {
  cards: RecipeCardDish[];
  setOut: { id: string; name: string; placeholder: boolean }[];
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
    ingredientLines: [],
    steps: displaySteps(data, dish.view.id, dish.view.instructions),
    stepViews: prepStepViews(data, dish.view.id, dish.view.instructions),
    holding: holdingLeftoverLine(data.recipes.find((recipe) => recipe.id === dish.view.id)),
    placeholder: isPlaceholderRecipe(data.recipes.find((recipe) => recipe.id === dish.view.id)),
    people: dish.people,
    pansLabel: '',
    timeLabel: '',
    dietarySwaps: [],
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
        ingredientLines: [],
        steps: displaySteps(data, swap.view.id, swap.view.instructions),
        stepViews: prepStepViews(data, swap.view.id, swap.view.instructions),
        holding: holdingLeftoverLine(data.recipes.find((recipe) => recipe.id === swap.view.id)),
        placeholder: isPlaceholderRecipe(data.recipes.find((recipe) => recipe.id === swap.view.id)),
        people: swap.count,
        pansLabel: '',
        timeLabel: '',
        dietarySwaps: [],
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
      ingredients: [],
      ingredientLines: [],
      steps: displaySteps(data, recipe.id, recipe.instructions),
      stepViews: prepStepViews(data, recipe.id, recipe.instructions),
      holding: holdingLeftoverLine(recipe),
      placeholder: isPlaceholderRecipe(recipe),
      people: 0,
      pansLabel: '',
      timeLabel: '',
      dietarySwaps: [],
    });
  }

  const regular = dishes.filter((dish) => !dish.dietary).sort((a, b) => b.leadHours - a.leadHours || a.name.localeCompare(b.name));
  const dietary = dishes.filter((dish) => dish.dietary);
  return [...regular, ...dietary];
}

/**
 * One card per recipe id. A dietary line or swap that repeats a dish already
 * on the meal keeps its dietary listing, but its steps and ingredients show once.
 */
export function uniqueMealRecipes(dishes: readonly RecipeCardDish[]): RecipeCardDish[] {
  const seen = new Set<string>();
  const unique: RecipeCardDish[] = [];
  for (const dish of dishes) {
    if (!dish.id || seen.has(dish.id)) continue;
    seen.add(dish.id);
    unique.push(dish);
  }
  return unique;
}

function panEquipmentLabel(recipe: { panType: string; pansPerBatch: number; ovenType: string; ovenTemp: number } | undefined): string {
  if (!recipe) return '';
  const parts: string[] = [];
  if (recipe.panType && recipe.panType in PAN_LABELS) {
    const pan = PAN_LABELS[recipe.panType as PanType];
    parts.push(recipe.pansPerBatch > 0 ? `${recipe.pansPerBatch} × ${pan}` : pan);
  }
  if (recipe.ovenType) parts.push(recipe.ovenType);
  if (recipe.ovenTemp > 0) parts.push(`${recipe.ovenTemp}°F`);
  return parts.join(' · ');
}

function timeLabelFor(recipe: { cookMinutes: number } | undefined, steps: readonly PrepStepView[]): string {
  const fromRecipe = recipe?.cookMinutes ?? 0;
  const fromSteps = steps.reduce((sum, step) => sum + Math.max(step.minutes, 0), 0);
  const minutes = fromRecipe > 0 ? fromRecipe : fromSteps;
  if (minutes <= 0) return '';
  return formatLead(minutes);
}

/** Holding and leftovers only when the recipe row actually has that text. */
export function holdingLeftoverLine(recipe: {
  holdMethod?: string;
  holdTempF?: number;
  maxHoldMinutes?: number;
  leftoverNote?: string;
} | undefined): string {
  if (!recipe) return '';
  const parts: string[] = [];
  if (recipe.holdMethod?.trim()) parts.push(recipe.holdMethod.trim());
  if ((recipe.holdTempF ?? 0) > 0) parts.push(`${recipe.holdTempF}°F`);
  if ((recipe.maxHoldMinutes ?? 0) > 0) parts.push(`up to ${recipe.maxHoldMinutes} min`);
  if (recipe.leftoverNote?.trim()) parts.push(recipe.leftoverNote.trim());
  return parts.join(' · ');
}

function scaledIngredientLines(
  data: KitchenData,
  recipeId: string,
  people: number,
): PrepIngredientLine[] {
  return data.recipeIngredients
    .filter((line) => line.recipeId === recipeId)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((line) => {
      const food = data.ingredients.find((entry) => entry.id === line.ingredientId);
      const total = line.amountPerServing * Math.max(people, 0);
      const unit = (line.unit ?? '').trim();
      const known = isKnownKitchenUnit(unit);
      return {
        name: food?.name ?? 'Ingredient',
        amountLabel: known ? formatQuantity(total, unit) : `${formatNumber(total)}${unit ? ` ${unit}` : ''}`.trim(),
        scaledAmount: total,
        checkUnit: !known,
        note: line.prepNote.trim(),
      };
    });
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Simple plural: egg/eggs, and a name that already ends in s. */
function namePattern(name: string): string {
  const trimmed = name.trim();
  const base = escapeRegExp(trimmed);
  if (/s$/i.test(trimmed)) return `${base}?`;
  if (/[^aeiou]y$/i.test(trimmed)) return `${escapeRegExp(trimmed.slice(0, -1))}(?:y|ies)`;
  return `${base}(?:s|es)?`;
}

/**
 * Put the ingredient list's scaled amount into a step.
 * Longest name wins. A hard-coded number beside that name is replaced.
 * The amount comes from the same scaled line the ingredient list shows.
 */
export function injectStepAmounts(text: string, lines: readonly PrepIngredientLine[]): StepTextPart[] {
  if (!text || lines.length === 0) return [{ text }];
  const ordered = [...lines].filter((line) => line.name.trim()).sort((a, b) => b.name.length - a.name.length);
  type Hit = { start: number; end: number; line: PrepIngredientLine };
  const hits: Hit[] = [];
  for (const line of ordered) {
    const pattern = new RegExp(`(?:\\d+(?:\\.\\d+)?\\s*(?:[a-zA-Z]+)?\\s+)?\\b(${namePattern(line.name)})\\b`, 'gi');
    for (const match of text.matchAll(pattern)) {
      const start = match.index ?? 0;
      const end = start + match[0].length;
      if (hits.some((hit) => start < hit.end && end > hit.start)) continue;
      hits.push({ start, end, line });
    }
  }
  hits.sort((a, b) => a.start - b.start);
  if (hits.length === 0) return [{ text }];
  const parts: StepTextPart[] = [];
  let cursor = 0;
  for (const hit of hits) {
    const matched = text.slice(hit.start, hit.end);
    const nameOnly = matched.replace(/^\d+(?:\.\d+)?\s*(?:[a-zA-Z]+)?\s+/, '');
    if (hit.start > cursor) parts.push({ text: text.slice(cursor, hit.start) });
    parts.push({ text: hit.line.amountLabel, chip: true, checkUnit: hit.line.checkUnit });
    parts.push({ text: ` ${nameOnly}` });
    cursor = hit.end;
  }
  if (cursor < text.length) parts.push({ text: text.slice(cursor) });
  return parts;
}

/** One real example for the steps hint, taken from a card already on the page. */
export function stepAmountHint(cards: readonly RecipeCardDish[], guestCount: number): string {
  for (const card of cards) {
    const line = card.ingredientLines.find((item) => item.scaledAmount > 0 && item.name);
    if (!line) continue;
    return `Amounts in steps scale with headcount, e.g. ${guestCount} guests = ${line.amountLabel} ${line.name}`;
  }
  return 'Amounts in steps scale with headcount.';
}

function versionOfMain(dietaryName: string, mainName: string, mealName: string): boolean {
  const diet = dietaryName.toLowerCase();
  const main = mainName.toLowerCase();
  const meal = mealName.toLowerCase();
  if (main && diet.includes(main)) return true;
  // A GF or DF version belongs on the dish it names, or on the meal's namesake main.
  if (/\bgf\b|gluten-free|make it df|dairy-free/.test(diet) && main && (main === meal || diet.includes(main))) {
    return true;
  }
  return false;
}

/**
 * Prep cards for one meal: one card per recipe, summed amounts, dietary
 * versions tucked into the main card, and a set-out list for assemble-only items.
 */
export function buildPrepBoard(data: KitchenData, retreat: Retreat, meal: RetreatMeal): PrepBoard {
  const head = mealHeadcount(retreat, meal);
  const dishes = recipeCardDishes(data, retreat, meal);
  const templateId = meal.templateId || '';
  const templateMains = templateId
    ? data.mealTemplateItems.filter((item) => item.templateId === templateId && (item.lineType ?? 'main').trim().toLowerCase() !== 'dietary')
    : [];

  // Some retreat meals omit the template's main recipe. Add it so dietary versions have a home.
  for (const item of templateMains) {
    if (!item.recipeId || dishes.some((dish) => dish.id === item.recipeId)) continue;
    const recipe = data.recipes.find((entry) => entry.id === item.recipeId);
    if (!recipe) continue;
    dishes.unshift({
      id: recipe.id,
      name: recipe.name,
      role: item.role || 'main',
      dietary: false,
      leadHours: recipe.leadHours,
      ovenTemp: recipe.ovenTemp,
      bakedGood: recipe.bakedGood,
      ingredients: [],
      ingredientLines: [],
      steps: displaySteps(data, recipe.id, recipe.instructions),
      stepViews: prepStepViews(data, recipe.id, recipe.instructions),
      holding: '',
      placeholder: isPlaceholderRecipe(recipe),
      people: head.total,
      pansLabel: '',
      timeLabel: '',
      dietarySwaps: [],
    });
  }

  const peopleByRecipe = new Map<string, number>();
  for (const item of itemsForMeal(data.retreatMealItems, meal.id)) {
    if (!item.recipeId) continue;
    peopleByRecipe.set(item.recipeId, (peopleByRecipe.get(item.recipeId) ?? 0) + head.total);
  }
  for (const item of templateDietaryItems(data, meal)) {
    if (!item.recipeId) continue;
    const extra = item.dietaryTag ? dietaryPeople(retreat, item.dietaryTag) : 0;
    if (peopleByRecipe.has(item.recipeId)) {
      peopleByRecipe.set(item.recipeId, (peopleByRecipe.get(item.recipeId) ?? 0) + extra);
    } else if (!dishes.some((dish) => dish.id === item.recipeId && !dish.dietary)) {
      peopleByRecipe.set(item.recipeId, extra || head.total);
    }
  }

  const cards: RecipeCardDish[] = [];
  const setOut: PrepBoard['setOut'] = [];
  const seen = new Set<string>();

  for (const dish of dishes) {
    if (!dish.id || seen.has(dish.id)) continue;
    seen.add(dish.id);
    const recipe = data.recipes.find((entry) => entry.id === dish.id);
    const people = peopleByRecipe.get(dish.id) ?? head.total;
    const ingredientLines = scaledIngredientLines(data, dish.id, people);
    const stepViews = dish.stepViews.length > 0 ? dish.stepViews : prepStepViews(data, dish.id, recipe?.instructions ?? '');
    const card: RecipeCardDish = {
      ...dish,
      people,
      ingredientLines,
      ingredients: ingredientLines.map((line) => `${line.amountLabel} ${line.name}`),
      stepViews,
      steps: stepViews.map((step) => step.text),
      holding: holdingLeftoverLine(recipe),
      pansLabel: panEquipmentLabel(recipe),
      timeLabel: timeLabelFor(recipe, stepViews),
      dietarySwaps: [],
      placeholder: isPlaceholderRecipe(recipe) || dish.placeholder,
    };

    const isVersion = dish.dietary && cards.some((main) => versionOfMain(dish.name, main.name, meal.name));
    if (isVersion) {
      const main = [...cards].reverse().find((item) => versionOfMain(dish.name, item.name, meal.name)) ?? cards.find((item) => item.role === 'main');
      if (main) {
        main.dietarySwaps.push({ label: dish.name, recipeId: dish.id });
        continue;
      }
    }

    if (card.stepViews.length === 0 && card.ingredientLines.length === 0 && !card.dietary) {
      setOut.push({ id: card.id, name: card.name, placeholder: card.placeholder });
      continue;
    }
    cards.push(card);
  }

  // Dietary versions that were not already folded in, such as GF French Toast.
  for (const item of templateDietaryItems(data, meal)) {
    const recipe = data.recipes.find((entry) => entry.id === item.recipeId);
    if (!recipe) continue;
    if (cards.some((card) => card.id === recipe.id)) continue;
    if (cards.some((card) => card.dietarySwaps.some((swap) => swap.recipeId === recipe.id))) continue;
    const main =
      cards.find((card) => versionOfMain(recipe.name, card.name, '')) ??
      cards.find((card) => card.name.toLowerCase() === meal.name.toLowerCase()) ??
      cards.find((card) => card.role === 'main');
    if (main && (item.dietaryTag || versionOfMain(recipe.name, main.name, meal.name))) {
      main.dietarySwaps.push({ label: recipe.name, recipeId: recipe.id });
      continue;
    }
    if (
      !setOut.some((item) => item.id === recipe.id) &&
      prepStepViews(data, recipe.id, recipe.instructions).length === 0 &&
      scaledIngredientLines(data, recipe.id, head.total).length === 0
    ) {
      setOut.push({ id: recipe.id, name: recipe.name, placeholder: isPlaceholderRecipe(recipe) });
    }
  }

  return { cards, setOut };
}

export function splitSteps(instructions: string): string[] {
  return instructions
    .split(/\n+/)
    .map((line) => line.replace(/^\s*\d+[\).:-]\s*/, '').trim())
    .filter((line) => line && !/^holding:/i.test(line));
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

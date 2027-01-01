/**
 * Grocery math for one retreat.
 *
 * Headcount is guests + staff. Dietary counts stay inside that total.
 * A dietary-only dish, or a swap cooked on top of the main recipe, uses
 * the matching dietary count so the kitchen does not buy a full tray of
 * gluten-free buns for every guest.
 *
 * Each recipe is counted once per meal even if it is listed twice.
 * Buffer is added, then pantry on-hand is subtracted when the quantity is known.
 * The buy amount is rounded up to whole cases when pack size converts, otherwise
 * up to whole eaches or whole units of the recipe amount.
 */

import { isArchived, viewRecipe, swapsFor } from './archive';
import { portionForDish } from './diet';
import { portionFactor } from './groups';
import type { Ingredient, KitchenData, KitchenOrder, OrderLine, Retreat, RetreatMeal } from './models';
import { rawAmount } from './phase1';
import { mealHeadcount } from './scaling';
import { convertAmount, formatQuantity } from './units';

export interface GroceryLine {
  name: string;
  unit: string;
  amount: number;
  label: string;
  storage: string;
  vendor: string;
}

export const DEFAULT_BUFFER_PERCENT = 12;
export const DEFAULT_PO_NUMBER = '400';
export const ORDER_STATUSES = ['Draft', 'Submitted', 'Received'] as const;
export const PO_CHOICES = [
  { value: '400', label: '400 Kitchen' },
  { value: '300', label: '300 Custodial' },
  { value: '500', label: '500 Snack Shop' },
  { value: '600', label: '600 Coffee Shop' },
] as const;

/**
 * Column order for US Foods Create Order > Import.
 * Confirm this layout on the Premier Foodservice site before a live upload.
 */
export const US_FOODS_IMPORT_COLUMNS = ['productNumber', 'quantity', 'unit'] as const;

export type OrderSourceGroup = 'US Foods' | 'Local' | "Sam's Club" | 'Needs a source';

export interface OrderDriver {
  mealId: string;
  mealName: string;
  date: string;
  mealSlot: string;
  recipeId: string;
  recipeName: string;
  people: number;
  amount: number;
  unit: string;
}

export interface OrderNeedLine {
  ingredientId: string;
  name: string;
  productNumber: string;
  packSize: string;
  packUnit: string;
  source: OrderSourceGroup;
  vendor: string;
  needAmount: number;
  needUnit: string;
  needLabel: string;
  onHandLabel: string;
  onHandKnown: boolean;
  orderQty: number;
  orderUnit: string;
  caseOrEach: string;
  estimatedPrice: string;
  drivers: OrderDriver[];
}

export interface MissingRecipe {
  recipeId: string;
  recipeName: string;
  mealName: string;
  date: string;
}

export interface RetreatOrderPlan {
  lines: OrderNeedLine[];
  missingRecipes: MissingRecipe[];
  groups: { source: OrderSourceGroup; lines: OrderNeedLine[] }[];
}

export function sourceGroup(vendor: string): OrderSourceGroup {
  const value = vendor.trim().toLowerCase();
  if (value === 'us foods' || value === 'usfoods') return 'US Foods';
  if (value === "sam's club" || value === 'sams club' || value === 'sams') return "Sam's Club";
  if (value === 'local' || value === 'local vendor') return 'Local';
  return 'Needs a source';
}

export function isOpenOrder(order: Pick<KitchenOrder, 'status'>): boolean {
  const status = order.status.trim().toLowerCase();
  return status === '' || status === 'draft' || status === 'submitted';
}

export function ordersForRetreat(orders: readonly KitchenOrder[], retreatId: string): { open: KitchenOrder | null; past: KitchenOrder[] } {
  const mine = orders
    .filter((order) => order.retreatId === retreatId)
    .sort((a, b) => (b.updatedAt || b.createdAt).localeCompare(a.updatedAt || a.createdAt));
  const open = mine.find((order) => isOpenOrder(order)) ?? null;
  const past = mine.filter((order) => order.id !== open?.id);
  return { open, past };
}

function isEachUnit(unit: string): boolean {
  const key = unit.trim().toLowerCase();
  return key === 'each' || key === 'ea' || key === 'ea.' || key === 'count';
}

function parsePack(ingredient: Ingredient): { size: number; unit: string } | null {
  const raw = ingredient.packSize.trim();
  if (!raw) return null;
  const match = /^(\d+(?:\.\d+)?)\s*(.*)$/.exec(raw);
  if (!match) return null;
  const size = Number(match[1]);
  if (!Number.isFinite(size) || size <= 0) return null;
  const unit = (match[2] || ingredient.packUnit || ingredient.defaultUnit).trim();
  return { size, unit };
}

function addAmount(
  buckets: Map<string, { ingredient: Ingredient; amount: number; unit: string; drivers: OrderDriver[] }>,
  ingredient: Ingredient,
  amount: number,
  unit: string,
  driver: OrderDriver,
): void {
  if (!ingredient.id || !(amount > 0)) return;
  const existing = buckets.get(ingredient.id);
  if (!existing) {
    buckets.set(ingredient.id, { ingredient, amount, unit, drivers: [driver] });
    return;
  }
  const converted = convertAmount(amount, unit, existing.unit);
  if (converted === null) {
    existing.amount += amount;
  } else {
    existing.amount += converted;
  }
  existing.drivers.push(driver);
}

function pantryOnHand(data: KitchenData, ingredientId: string, unit: string): { known: boolean; amount: number } {
  const piles = data.pantry.filter((item) => item.ingredientId === ingredientId);
  if (piles.length === 0) return { known: false, amount: 0 };
  if (piles.some((item) => item.quantityKnown === false)) return { known: false, amount: 0 };
  let total = 0;
  for (const pile of piles) {
    const converted = convertAmount(pile.quantity, pile.unit || unit, unit);
    if (converted === null) return { known: false, amount: 0 };
    total += converted;
  }
  return { known: true, amount: total };
}

function roundUp(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Math.ceil(value - 1e-9);
}

function priceLabel(ingredient: Ingredient, orderQty: number, caseOrEach: string): string {
  const price = Number(ingredient.casePrice);
  if (!Number.isFinite(price) || price < 0 || orderQty <= 0) return '';
  if (caseOrEach === 'CS' || caseOrEach === 'EA') return (price * orderQty).toFixed(2);
  return '';
}

function ingredientLines(
  data: KitchenData,
  retreat: Retreat,
  recipeId: string,
  viewLines: readonly { ingredientName: string; amountPerServing: number; unit: string; foodRole: string; yieldPercent: number }[],
): { ingredient: Ingredient | undefined; amountPerServing: number; unit: string; foodRole: string; yieldPercent: number }[] {
  if (!isArchived(retreat)) {
    return data.recipeIngredients
      .filter((line) => line.recipeId === recipeId)
      .map((line) => {
        const ingredient = data.ingredients.find((item) => item.id === line.ingredientId);
        return {
          ingredient,
          amountPerServing: line.amountPerServing,
          unit: line.unit,
          foodRole: ingredient?.foodRole ?? '',
          yieldPercent: line.yieldPercent || 100,
        };
      });
  }
  return viewLines.map((line) => ({
    ingredient: data.ingredients.find((item) => item.name.toLowerCase() === line.ingredientName.toLowerCase()),
    amountPerServing: line.amountPerServing,
    unit: line.unit,
    foodRole: line.foodRole,
    yieldPercent: line.yieldPercent || 100,
  }));
}

function recipesOnMeal(data: KitchenData, meal: RetreatMeal): { recipeId: string; dietaryTag: string }[] {
  const seen = new Set<string>();
  const recipes: { recipeId: string; dietaryTag: string }[] = [];
  for (const item of data.retreatMealItems.filter((row) => row.retreatMealId === meal.id).sort((a, b) => a.sortOrder - b.sortOrder)) {
    if (item.isCustom === 'yes' || !item.recipeId || seen.has(item.recipeId)) continue;
    seen.add(item.recipeId);
    recipes.push({ recipeId: item.recipeId, dietaryTag: item.dietaryTag });
  }
  return recipes;
}

/** Build the order list for one retreat at the given buffer percent. */
export function buildRetreatOrder(data: KitchenData, retreat: Retreat, bufferPercent = DEFAULT_BUFFER_PERCENT): RetreatOrderPlan {
  const meals = data.retreatMeals.filter((meal) => meal.retreatId === retreat.id);
  const profile = data.groupProfiles.find((item) => item.id === retreat.groupProfileId) ?? null;
  const buckets = new Map<string, { ingredient: Ingredient; amount: number; unit: string; drivers: OrderDriver[] }>();
  const missingRecipes: MissingRecipe[] = [];
  const missingSeen = new Set<string>();
  const buffer = Number.isFinite(bufferPercent) && bufferPercent >= 0 ? bufferPercent : DEFAULT_BUFFER_PERCENT;
  const factor = 1 + buffer / 100;

  for (const meal of meals) {
    const head = mealHeadcount(retreat, meal);
    for (const linked of recipesOnMeal(data, meal)) {
      const view = viewRecipe(data, retreat, linked.recipeId);
      if (!view) continue;
      const portion = portionForDish({
        headcount: head.total,
        dietaryTag: linked.dietaryTag,
        recipeId: linked.recipeId,
        retreat,
        swaps: data.recipeSwaps,
      });
      if (view.lines.length === 0) {
        const key = `${meal.id}|${linked.recipeId}`;
        if (!missingSeen.has(key)) {
          missingSeen.add(key);
          missingRecipes.push({
            recipeId: linked.recipeId,
            recipeName: view.name,
            mealName: meal.name || meal.mealSlot,
            date: meal.date,
          });
        }
      }
      for (const line of ingredientLines(data, retreat, linked.recipeId, view.lines)) {
        const ingredient = line.ingredient;
        if (!ingredient) continue;
        const cooked = line.amountPerServing * portion.people * portionFactor(profile, line.foodRole || ingredient.foodRole);
        const purchased = rawAmount(cooked, line.yieldPercent || 100);
        addAmount(buckets, ingredient, purchased, line.unit, {
          mealId: meal.id,
          mealName: meal.name || meal.mealSlot,
          date: meal.date,
          mealSlot: meal.mealSlot,
          recipeId: linked.recipeId,
          recipeName: view.name,
          people: portion.people,
          amount: purchased,
          unit: line.unit,
        });
      }

      for (const swap of swapsFor(data, retreat, linked.recipeId)) {
        if (swap.view.lines.length === 0) {
          const key = `${meal.id}|${swap.view.id}`;
          if (!missingSeen.has(key)) {
            missingSeen.add(key);
            missingRecipes.push({
              recipeId: swap.view.id,
              recipeName: swap.view.name,
              mealName: meal.name || meal.mealSlot,
              date: meal.date,
            });
          }
        }
        for (const line of ingredientLines(data, retreat, swap.view.id, swap.view.lines)) {
          const ingredient = line.ingredient;
          if (!ingredient) continue;
          const cooked = line.amountPerServing * swap.count * portionFactor(profile, line.foodRole || ingredient.foodRole);
          const purchased = rawAmount(cooked, line.yieldPercent || 100);
          addAmount(buckets, ingredient, purchased, line.unit, {
            mealId: meal.id,
            mealName: meal.name || meal.mealSlot,
            date: meal.date,
            mealSlot: meal.mealSlot,
            recipeId: swap.view.id,
            recipeName: swap.view.name,
            people: swap.count,
            amount: purchased,
            unit: line.unit,
          });
        }
      }
    }
  }

  const lines: OrderNeedLine[] = [...buckets.values()].map((bucket) => {
    const needAmount = bucket.amount * factor;
    const onHand = pantryOnHand(data, bucket.ingredient.id, bucket.unit);
    const toBuy = onHand.known ? Math.max(0, needAmount - onHand.amount) : needAmount;
    const pack = parsePack(bucket.ingredient);
    let orderQty = roundUp(toBuy);
    let orderUnit = isEachUnit(bucket.unit) ? 'EA' : bucket.unit;
    let caseOrEach = isEachUnit(bucket.unit) ? 'EA' : bucket.unit;
    if (pack) {
      const packInNeed = convertAmount(pack.size, pack.unit || bucket.unit, bucket.unit);
      if (packInNeed && packInNeed > 0) {
        orderQty = roundUp(toBuy / packInNeed);
        orderUnit = 'CS';
        caseOrEach = 'CS';
      } else if (isEachUnit(pack.unit) || isEachUnit(bucket.unit)) {
        orderQty = roundUp(toBuy / pack.size);
        orderUnit = 'CS';
        caseOrEach = 'CS';
      }
    }
    return {
      ingredientId: bucket.ingredient.id,
      name: bucket.ingredient.name,
      productNumber: bucket.ingredient.itemNumber,
      packSize: bucket.ingredient.packSize,
      packUnit: bucket.ingredient.packUnit,
      source: sourceGroup(bucket.ingredient.vendor),
      vendor: bucket.ingredient.vendor,
      needAmount,
      needUnit: bucket.unit,
      needLabel: formatQuantity(needAmount, bucket.unit),
      onHandLabel: onHand.known ? formatQuantity(onHand.amount, bucket.unit) : '-',
      onHandKnown: onHand.known,
      orderQty,
      orderUnit,
      caseOrEach,
      estimatedPrice: priceLabel(bucket.ingredient, orderQty, caseOrEach === 'CS' || caseOrEach === 'EA' ? caseOrEach : ''),
      drivers: bucket.drivers,
    };
  });

  lines.sort((a, b) => a.name.localeCompare(b.name));
  const order: OrderSourceGroup[] = ['US Foods', 'Local', "Sam's Club", 'Needs a source'];
  const groups = order
    .map((source) => ({ source, lines: lines.filter((line) => line.source === source) }))
    .filter((group) => group.lines.length > 0);

  return { lines, missingRecipes, groups };
}

export function usFoodsImportRows(lines: readonly OrderNeedLine[]): string[][] {
  return lines
    .filter((line) => line.source === 'US Foods' && line.productNumber && line.orderQty > 0)
    .map((line) => [line.productNumber, String(line.orderQty), line.orderUnit === 'CS' ? 'CS' : 'EA']);
}

export function usFoodsImportCsv(lines: readonly OrderNeedLine[]): string {
  const rows = [US_FOODS_IMPORT_COLUMNS.map(String), ...usFoodsImportRows(lines)];
  return rows.map((row) => row.map(csvCell).join(',')).join('\n');
}

export function usFoodsCopyText(lines: readonly OrderNeedLine[]): string {
  return usFoodsImportRows(lines)
    .map((row) => `${row[0]} ${row[1]}`)
    .join('\n');
}

function csvCell(value: string): string {
  if (/[",\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

export function linesFromPlan(orderId: string, plan: RetreatOrderPlan, newId: (prefix: string) => string): OrderLine[] {
  return plan.lines
    .filter((line) => line.orderQty > 0)
    .map((line) => ({
      id: newId('orl'),
      orderId,
      ingredientId: line.ingredientId,
      productNumber: line.productNumber,
      quantity: line.orderQty,
      unit: line.orderUnit,
      source: line.source,
      note: '',
    }));
}

/** Older grocery list, still used by tests that check portion factors. */
export function buildGrocery(data: KitchenData, retreat: Retreat): GroceryLine[] {
  const plan = buildRetreatOrder(data, retreat, 0);
  return plan.lines.map((line) => ({
    name: line.name,
    unit: line.needUnit,
    amount: line.needAmount,
    label: line.needLabel,
    storage: data.ingredients.find((item) => item.id === line.ingredientId)?.storageLocation ?? '',
    vendor: line.vendor,
  }));
}

export function recipeAmountsReady(recipeId: string, lines: readonly { recipeId: string; amountPerServing: number }[]): boolean {
  const mine = lines.filter((line) => line.recipeId === recipeId);
  return mine.length > 0 && mine.every((line) => line.amountPerServing > 0);
}

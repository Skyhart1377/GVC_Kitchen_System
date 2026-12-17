/**
 * One grocery list for a retreat. Amounts already include the group portion factor.
 */

import { presentMeal } from './archive';
import type { KitchenData, Retreat } from './models';
import { formatQuantity } from './units';

export interface GroceryLine {
  name: string;
  unit: string;
  amount: number;
  label: string;
  storage: string;
  vendor: string;
}

export function buildGrocery(data: KitchenData, retreat: Retreat): GroceryLine[] {
  const meals = data.retreatMeals.filter((meal) => meal.retreatId === retreat.id);
  const buckets = new Map<string, GroceryLine>();
  for (const meal of meals) {
    const presented = presentMeal(data, retreat, meal);
    const rows = presented.dishes.flatMap((dish) => [dish.rows, ...dish.swaps.map((swap) => swap.rows)]).flat();
    for (const row of rows) {
      if (!row.ingredientName || row.totalAmount === 0) continue;
      const key = `${row.ingredientName.toLowerCase()}|${row.unit}`;
      const ingredient = data.ingredients.find((item) => item.name.toLowerCase() === row.ingredientName.toLowerCase());
      const existing = buckets.get(key);
      if (existing) {
        existing.amount += row.totalAmount;
        existing.label = formatQuantity(existing.amount, existing.unit);
      } else {
        buckets.set(key, {
          name: row.ingredientName,
          unit: row.unit,
          amount: row.totalAmount,
          label: formatQuantity(row.totalAmount, row.unit),
          storage: ingredient?.storageLocation ?? '',
          vendor: ingredient?.vendor ?? '',
        });
      }
    }
  }
  return [...buckets.values()].sort((a, b) => a.storage.localeCompare(b.storage) || a.name.localeCompare(b.name));
}

export function recipeAmountsReady(recipeId: string, lines: readonly { recipeId: string; amountPerServing: number }[]): boolean {
  const mine = lines.filter((line) => line.recipeId === recipeId);
  return mine.length > 0 && mine.every((line) => line.amountPerServing > 0);
}

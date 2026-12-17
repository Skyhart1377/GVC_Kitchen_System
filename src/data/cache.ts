/**
 * Last successful read of the Google Sheet, kept in this browser.
 * If camp Wi-Fi drops, the screens can still show that copy.
 * A Sunday–Saturday slice of the same read is stored beside it for Kitchen mode.
 */

import { todayISO } from '../domain/dates';
import type { KitchenData } from '../domain/models';
import { overlapsWeek, weekContaining } from '../domain/phase1';

const CACHE_KEY = 'gvc.cache.v1';
const WEEK_KEY = 'gvc.week.v1';

export interface CacheEntry {
  savedAt: string;
  spreadsheetId: string;
  data: KitchenData;
}

export function readCache(spreadsheetId: string, storage: Storage = localStorage): CacheEntry | null {
  try {
    const raw = storage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CacheEntry;
    if (!parsed || parsed.spreadsheetId !== spreadsheetId || !parsed.data) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function writeCache(entry: CacheEntry, storage: Storage = localStorage): void {
  storage.setItem(CACHE_KEY, JSON.stringify(entry));
  const week = weekContaining(todayISO());
  const retreats = entry.data.retreats.filter((retreat) => overlapsWeek(retreat, week.start, week.end));
  const retreatIds = new Set(retreats.map((retreat) => retreat.id));
  const meals = entry.data.retreatMeals.filter((meal) => retreatIds.has(meal.retreatId));
  const mealIds = new Set(meals.map((meal) => meal.id));
  storage.setItem(
    WEEK_KEY,
    JSON.stringify({
      savedAt: entry.savedAt,
      spreadsheetId: entry.spreadsheetId,
      start: week.start,
      end: week.end,
      retreats,
      meals,
      items: entry.data.retreatMealItems.filter((item) => mealIds.has(item.retreatMealId)),
    }),
  );
}

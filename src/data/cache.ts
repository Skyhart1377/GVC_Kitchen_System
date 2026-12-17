/**
 * Last successful read of the Google Sheet, kept in this browser.
 * If camp Wi-Fi drops, the screens can still show that copy.
 * A fuller "this week's menus" offline pack belongs in a later milestone;
 * it should write through this same key so there is one cache to reason about.
 */

import type { KitchenData } from '../domain/models';

const CACHE_KEY = 'gvc.cache.v1';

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
}

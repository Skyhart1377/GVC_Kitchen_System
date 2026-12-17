/**
 * Storage is a dropdown in the app and a plain text cell in the sheet.
 * A value Scott already typed, such as "Pantry", is left exactly as it is.
 * The screen shows that value under Other. Nothing rewrites it on open.
 */

export const STORAGE_PRESETS = ['Dry-Storage', 'Fridge', 'Freezer', 'Waitress Cove', 'Cleaning Closet'] as const;

export type StorageKind = 'dry' | 'fridge' | 'freezer' | 'cove' | 'clean' | 'other';

export function splitStorage(value: string): { preset: string; custom: string } {
  const trimmed = value.trim();
  if (!trimmed) return { preset: '', custom: '' };
  if ((STORAGE_PRESETS as readonly string[]).includes(trimmed)) return { preset: trimmed, custom: '' };
  return { preset: 'Other', custom: trimmed };
}

/** Other keeps the typed text. A preset replaces it. Empty Other stays empty. */
export function joinStorage(preset: string, custom: string): string {
  if (preset === 'Other') return custom.trim();
  if ((STORAGE_PRESETS as readonly string[]).includes(preset)) return preset;
  return '';
}

export function storageKind(value: string): StorageKind {
  const preset = splitStorage(value).preset;
  if (preset === 'Dry-Storage') return 'dry';
  if (preset === 'Fridge') return 'fridge';
  if (preset === 'Freezer') return 'freezer';
  if (preset === 'Waitress Cove') return 'cove';
  if (preset === 'Cleaning Closet') return 'clean';
  return 'other';
}

export function storageLabel(value: string): string {
  const split = splitStorage(value);
  if (!split.preset) return 'No storage';
  if (split.preset === 'Other') return split.custom || 'Other';
  return split.preset;
}

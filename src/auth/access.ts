/**
 * Who can change the kitchen book.
 *
 * Scott's Google email is the only editor. Every other signed-in account
 * is a viewer. There is no role-admin screen yet. When the camp director
 * needs view-only access, share the Google Sheet with them as a Viewer
 * and let them sign in — this function already treats them as a viewer.
 *
 * The real lock is the Google Sheet's sharing settings. This check only
 * hides edit buttons. A viewer whose sheet access is "Editor" could still
 * change cells by opening the sheet itself.
 */

export type AccessRole = 'owner' | 'viewer';

export function roleForEmail(email: string, ownerEmail: string): AccessRole {
  const owner = ownerEmail.trim().toLowerCase();
  const who = email.trim().toLowerCase();
  if (owner && who && owner === who) return 'owner';
  return 'viewer';
}

export function parseSpreadsheetId(input: string): string {
  const trimmed = input.trim();
  const match = /\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/.exec(trimmed);
  if (match?.[1]) return match[1];
  return trimmed;
}

export function looksLikeEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

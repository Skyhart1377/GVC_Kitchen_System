/**
 * Who can change the kitchen book.
 *
 * The setup screen still stores Scott's owner email as the owner label.
 * Anyone who signs in with that email, or with a grandviewcamp.org address,
 * can edit. Other signed-in accounts stay view-only.
 *
 * The real lock is still the Google Sheet's sharing settings. This check
 * only hides edit buttons. A viewer whose sheet access is "Editor" could
 * still change cells by opening the sheet itself.
 */

export type AccessRole = 'owner' | 'viewer';

const CAMP_DOMAIN = 'grandviewcamp.org';

/** The domain after the last @, lowercased. Empty when the address is not usable. */
export function emailDomain(email: string): string {
  const who = email.trim().toLowerCase();
  const at = who.lastIndexOf('@');
  if (at <= 0 || at === who.length - 1) return '';
  return who.slice(at + 1);
}

/**
 * True only for an exact grandviewcamp.org domain.
 * Lookalikes such as grandviewcamp.org.evil.com or notgrandviewcamp.org do not match.
 */
export function isCampEmail(email: string): boolean {
  return emailDomain(email) === CAMP_DOMAIN;
}

/** Owner email or any camp account may edit. Everyone else is view-only. */
export function canEditEmail(email: string, ownerEmail: string): boolean {
  const owner = ownerEmail.trim().toLowerCase();
  const who = email.trim().toLowerCase();
  if (!who) return false;
  if (owner && owner === who) return true;
  return isCampEmail(who);
}

export function roleForEmail(email: string, ownerEmail: string): AccessRole {
  return canEditEmail(email, ownerEmail) ? 'owner' : 'viewer';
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

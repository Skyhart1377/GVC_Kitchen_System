/**
 * Where this browser finds the Google client ID and the spreadsheet.
 *
 * Saved in localStorage after the setup screen. An optional config.json
 * next to the built site is only a fallback (see config.example.json).
 * Neither file is committed with real values.
 */

import { parseSpreadsheetId } from './auth/access';

export type Connection =
  | { mode: 'practice' }
  | { mode: 'sheet'; clientId: string; spreadsheetId: string; ownerEmail: string };

const KEY = 'gvc.connection.v1';

export function readConnection(): Connection | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Connection;
    if (parsed.mode === 'practice') return parsed;
    if (parsed.mode === 'sheet' && parsed.clientId && parsed.spreadsheetId && parsed.ownerEmail) {
      return {
        mode: 'sheet',
        clientId: parsed.clientId.trim(),
        spreadsheetId: parseSpreadsheetId(parsed.spreadsheetId),
        ownerEmail: parsed.ownerEmail.trim(),
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function writeConnection(connection: Connection): void {
  localStorage.setItem(KEY, JSON.stringify(connection));
}

export function clearConnection(): void {
  localStorage.removeItem(KEY);
}

export async function loadConnection(): Promise<Connection | null> {
  const local = readConnection();
  if (local) return local;
  try {
    const response = await fetch(`${import.meta.env.BASE_URL}config.json`, { cache: 'no-store' });
    if (!response.ok) return null;
    const json = (await response.json()) as { clientId?: string; spreadsheetId?: string; ownerEmail?: string };
    if (!json.clientId || !json.spreadsheetId || !json.ownerEmail) return null;
    return {
      mode: 'sheet',
      clientId: json.clientId.trim(),
      spreadsheetId: parseSpreadsheetId(json.spreadsheetId),
      ownerEmail: json.ownerEmail.trim(),
    };
  } catch {
    return null;
  }
}

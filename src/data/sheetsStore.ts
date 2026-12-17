/**
 * Reads and writes Scott's Google Sheet with the signed-in account's token.
 * The browser talks to Google directly. There is no camp server in the middle.
 *
 * Each save rewrites one tab. That is simple and safe at kitchen scale
 * (hundreds of rows, not hundreds of thousands). Unknown columns are kept
 * because the repository sends back every header it read.
 */

import type { TableStore } from './store';

const SHEETS_ROOT = 'https://sheets.googleapis.com/v4/spreadsheets';

export class SheetsError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'SheetsError';
    this.status = status;
  }
}

export function sheetRange(tab: string, a1: string): string {
  const escaped = `'${tab.replace(/'/g, "''")}'`;
  return `${escaped}!${a1}`;
}

/** Turn a Google error into a sentence Scott can act on. */
export function explainSheetsStatus(status: number, googleMessage: string): string {
  if (status === 401) return 'Google sign-in expired. Sign in again, then retry.';
  if (status === 403) {
    return 'This Google account cannot edit that spreadsheet. In Google Drive, share the sheet with this account as an Editor.';
  }
  if (status === 404) return 'No spreadsheet was found with that ID. Check the link on the setup screen.';
  if (status === 0) return 'The spreadsheet could not be reached. Check the camp Wi-Fi and try again.';
  return googleMessage || `Google Sheets returned an error (${status}).`;
}

interface SheetsStoreOptions {
  spreadsheetId: string;
  getToken: () => string;
  fetchImpl?: typeof fetch;
}

export function createSheetsStore(options: SheetsStoreOptions): TableStore {
  const fetchImpl = options.fetchImpl ?? fetch;
  const spreadsheetId = options.spreadsheetId;

  async function request(method: string, path: string, body?: unknown): Promise<unknown> {
    let token = '';
    try {
      token = options.getToken();
    } catch (error) {
      throw new SheetsError(error instanceof Error ? error.message : 'Not signed in.', 401);
    }
    if (!token) throw new SheetsError('Google sign-in expired. Sign in again, then retry.', 401);

    let response: Response;
    try {
      response = await fetchImpl(`${SHEETS_ROOT}/${spreadsheetId}${path}`, {
        method,
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch {
      throw new SheetsError(explainSheetsStatus(0, ''), 0);
    }

    if (!response.ok) {
      let googleMessage = response.statusText;
      try {
        const payload = (await response.json()) as { error?: { message?: string } };
        if (payload.error?.message) googleMessage = payload.error.message;
      } catch {
        // Ignore a non-JSON error body and use the status line.
      }
      throw new SheetsError(explainSheetsStatus(response.status, googleMessage), response.status);
    }

    if (response.status === 204) return {};
    const text = await response.text();
    if (!text) return {};
    return JSON.parse(text) as unknown;
  }

  async function sheetId(name: string): Promise<number | null> {
    const payload = (await request('GET', '?fields=sheets(properties(sheetId,title))')) as {
      sheets?: { properties?: { sheetId?: number; title?: string } }[];
    };
    const match = (payload.sheets ?? []).find((sheet) => sheet.properties?.title === name);
    return match?.properties?.sheetId ?? null;
  }

  return {
    async listTables() {
      const payload = (await request('GET', '?fields=sheets(properties(title))')) as {
        sheets?: { properties?: { title?: string } }[];
      };
      return (payload.sheets ?? [])
        .map((sheet) => sheet.properties?.title ?? '')
        .filter(Boolean);
    },

    async readTable(name) {
      const range = encodeURIComponent(sheetRange(name, 'A1:ZZ5000'));
      const payload = (await request('GET', `/values/${range}?majorDimension=ROWS`)) as {
        values?: unknown[][];
      };
      return (payload.values ?? []).map((row) => row.map((cell) => (cell === null || cell === undefined ? '' : String(cell))));
    },

    async writeTable(name, rows) {
      // Clear first so a shorter save does not leave deleted rows behind.
      const clearRange = encodeURIComponent(sheetRange(name, 'A1:ZZ5000'));
      await request('POST', `/values/${clearRange}:clear`, {});
      if (rows.length === 0) return;
      const writeRange = encodeURIComponent(sheetRange(name, 'A1'));
      await request('PUT', `/values/${writeRange}?valueInputOption=RAW`, {
        majorDimension: 'ROWS',
        values: rows,
      });
    },

    async addTable(name) {
      await request('POST', ':batchUpdate', {
        requests: [
          {
            addSheet: {
              properties: {
                title: name,
                gridProperties: { frozenRowCount: 1 },
              },
            },
          },
        ],
      });
    },

    async deleteTable(name) {
      const id = await sheetId(name);
      if (id === null) return;
      await request('POST', ':batchUpdate', {
        requests: [{ deleteSheet: { sheetId: id } }],
      });
    },
  };
}

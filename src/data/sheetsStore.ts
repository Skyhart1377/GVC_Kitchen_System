/**
 * Reads and writes Scott's Google Sheet with the signed-in account's token.
 * The browser talks to Google directly. There is no camp server in the middle.
 *
 * A full app load asks Google for the tab list once, then reads every needed
 * tab in one values:batchGet call. Later readTable calls use that in-memory
 * copy. A save updates the copy so the next screen does not spend another
 * read. Parallel callers share the same in-flight load.
 *
 * Each save still rewrites one tab. That is simple and safe at kitchen scale
 * (hundreds of rows, not hundreds of thousands). Unknown columns are kept
 * because the repository sends back every header it read.
 */

import type { TableStore } from './store';

const SHEETS_ROOT = 'https://sheets.googleapis.com/v4/spreadsheets';
/** How long a pop-out window may reuse the main window's last read. */
const SHARED_CACHE_MS = 60_000;
const SHARED_CACHE_KEY = 'gvc.sheets.book.v1';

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

interface SheetTab {
  title: string;
  sheetId: number | null;
}

interface BookCache {
  tabs: SheetTab[];
  tables: Map<string, string[][]>;
  savedAt: number;
}

interface SharedBook {
  spreadsheetId: string;
  savedAt: number;
  tabs: SheetTab[];
  tables: Record<string, string[][]>;
}

/** One cache per spreadsheet, shared by every store in this window. */
const books = new Map<string, BookCache>();
const inflight = new Map<string, Promise<BookCache>>();

/** Tests call this so one mocked spreadsheet does not leak into the next test. */
export function resetSheetsCache(): void {
  books.clear();
  inflight.clear();
}

function cloneGrid(rows: string[][]): string[][] {
  return rows.map((row) => [...row]);
}

function cellsToGrid(values: unknown[][] | undefined): string[][] {
  return (values ?? []).map((row) => row.map((cell) => (cell === null || cell === undefined ? '' : String(cell))));
}

function popoutWindow(): boolean {
  try {
    return typeof window !== 'undefined' && window.location.hash.includes('popout=1');
  } catch {
    return false;
  }
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function readSharedBook(spreadsheetId: string): BookCache | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(SHARED_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SharedBook;
    if (!parsed || parsed.spreadsheetId !== spreadsheetId || !parsed.tables || !Array.isArray(parsed.tabs)) return null;
    if (Date.now() - parsed.savedAt > SHARED_CACHE_MS) return null;
    const tables = new Map<string, string[][]>();
    for (const [name, rows] of Object.entries(parsed.tables)) {
      tables.set(name, cloneGrid(rows));
    }
    return { tabs: parsed.tabs, tables, savedAt: parsed.savedAt };
  } catch {
    return null;
  }
}

function writeSharedBook(spreadsheetId: string, book: BookCache): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const tables: Record<string, string[][]> = {};
    for (const [name, rows] of book.tables) tables[name] = cloneGrid(rows);
    const payload: SharedBook = {
      spreadsheetId,
      savedAt: book.savedAt,
      tabs: book.tabs,
      tables,
    };
    localStorage.setItem(SHARED_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // A full disk or a private window should not block the kitchen screens.
  }
}

function remember(spreadsheetId: string, book: BookCache): void {
  book.savedAt = Date.now();
  books.set(spreadsheetId, book);
  writeSharedBook(spreadsheetId, book);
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

  async function fetchBook(): Promise<BookCache> {
    const payload = (await request('GET', '?fields=sheets(properties(sheetId,title))')) as {
      sheets?: { properties?: { sheetId?: number; title?: string } }[];
    };
    const tabs: SheetTab[] = (payload.sheets ?? [])
      .map((sheet) => ({
        title: sheet.properties?.title ?? '',
        sheetId: sheet.properties?.sheetId ?? null,
      }))
      .filter((tab) => tab.title);

    // Read every tab that exists, including a leftover Sheet1, in one request.
    const needed = tabs.map((tab) => tab.title);
    const tables = new Map<string, string[][]>();
    if (needed.length > 0) {
      // One read for every kitchen tab. Google counts this as a single values request.
      const params = new URLSearchParams();
      params.set('majorDimension', 'ROWS');
      // Read each whole tab. A 5000-row cap would drop RecipeSteps on the master book.
      for (const name of needed) params.append('ranges', sheetRange(name, 'A:ZZ'));
      const batch = (await request('GET', `/values:batchGet?${params.toString()}`)) as {
        valueRanges?: { values?: unknown[][] }[];
      };
      needed.forEach((name, index) => {
        tables.set(name, cellsToGrid(batch.valueRanges?.[index]?.values));
      });
    }

    const book: BookCache = { tabs, tables, savedAt: Date.now() };
    remember(spreadsheetId, book);
    return book;
  }

  async function loadBook(): Promise<BookCache> {
    const cached = books.get(spreadsheetId);
    if (cached) return cached;
    const pending = inflight.get(spreadsheetId);
    if (pending) return pending;

    let shared = readSharedBook(spreadsheetId);
    // A pop-out opens a second window. Give the main window a moment to finish
    // its one read so the pop-out can reuse that copy instead of asking Google again.
    if (!shared && popoutWindow()) {
      for (let attempt = 0; attempt < 20 && !shared; attempt += 1) {
        await wait(100);
        shared = readSharedBook(spreadsheetId);
      }
    }
    if (shared) {
      books.set(spreadsheetId, shared);
      return shared;
    }

    const work = fetchBook().finally(() => {
      inflight.delete(spreadsheetId);
    });
    inflight.set(spreadsheetId, work);
    return work;
  }

  function currentBook(): BookCache | undefined {
    return books.get(spreadsheetId);
  }

  return {
    async listTables() {
      const book = await loadBook();
      return book.tabs.map((tab) => tab.title);
    },

    async readTable(name) {
      const book = await loadBook();
      return cloneGrid(book.tables.get(name) ?? []);
    },

    async writeTable(name, rows) {
      // Clear first so a shorter save does not leave deleted rows behind.
      const clearRange = encodeURIComponent(sheetRange(name, 'A1:ZZ5000'));
      await request('POST', `/values/${clearRange}:clear`, {});
      if (rows.length > 0) {
        const writeRange = encodeURIComponent(sheetRange(name, 'A1'));
        await request('PUT', `/values/${writeRange}?valueInputOption=RAW`, {
          majorDimension: 'ROWS',
          values: rows,
        });
      }
      const book = currentBook() ?? (await loadBook());
      book.tables.set(name, cloneGrid(rows));
      if (!book.tabs.some((tab) => tab.title === name)) {
        book.tabs.push({ title: name, sheetId: null });
      }
      remember(spreadsheetId, book);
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
      const book = currentBook() ?? (await loadBook());
      if (!book.tabs.some((tab) => tab.title === name)) {
        book.tabs.push({ title: name, sheetId: null });
      }
      if (!book.tables.has(name)) book.tables.set(name, []);
      remember(spreadsheetId, book);
    },

    async deleteTable(name) {
      const book = currentBook() ?? (await loadBook());
      const id = book.tabs.find((tab) => tab.title === name)?.sheetId ?? null;
      if (id === null) return;
      await request('POST', ':batchUpdate', {
        requests: [{ deleteSheet: { sheetId: id } }],
      });
      book.tabs = book.tabs.filter((tab) => tab.title !== name);
      book.tables.delete(name);
      remember(spreadsheetId, book);
    },

    async invalidateReads() {
      books.delete(spreadsheetId);
      inflight.delete(spreadsheetId);
    },
  };
}

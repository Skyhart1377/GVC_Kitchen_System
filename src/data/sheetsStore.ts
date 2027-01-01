/**
 * Reads and writes Scott's Google Sheet with the signed-in account's token.
 * The browser talks to Google directly. There is no camp server in the middle.
 *
 * A full app load asks Google for the tab list once, then reads every needed
 * tab in one values:batchGet call. Later readTable calls use that in-memory
 * copy. A save updates the copy so the next screen does not spend another
 * read. Parallel callers share the same in-flight load.
 *
 * A save updates only the rows that changed. It writes those row ranges,
 * appends brand-new rows, and clears a deleted row in place. Other rows stay
 * where they are. Unknown columns are kept because each written row still
 * carries every header the sheet already had.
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

/** A1 column letter for a zero-based index. 0 is A, 26 is AA. */
export function columnLetter(index: number): string {
  let n = index + 1;
  let letters = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    letters = String.fromCharCode(65 + rem) + letters;
    n = Math.floor((n - 1) / 26);
  }
  return letters || 'A';
}

function padRow(row: readonly string[], width: number): string[] {
  const next = row.map((cell) => cell ?? '');
  while (next.length < width) next.push('');
  return next.slice(0, Math.max(width, next.length));
}

function sameRow(a: readonly string[], b: readonly string[]): boolean {
  const width = Math.max(a.length, b.length);
  for (let index = 0; index < width; index += 1) {
    if ((a[index] ?? '') !== (b[index] ?? '')) return false;
  }
  return true;
}

function rowId(headers: readonly string[], row: readonly string[]): string {
  const index = headers.findIndex((header) => header.trim() === 'id');
  if (index === -1) return '';
  return (row[index] ?? '').trim();
}

/** Line the incoming row up with the sheet's own header order, including hand-typed columns. */
function alignRow(sheetHeaders: readonly string[], incomingHeaders: readonly string[], incomingRow: readonly string[]): string[] {
  return sheetHeaders.map((header) => {
    const index = incomingHeaders.findIndex((name) => name.trim() === header.trim());
    return index === -1 ? '' : (incomingRow[index] ?? '');
  });
}

function rowRange(tab: string, rowNumber: number, width: number): string {
  const last = columnLetter(Math.max(width, 1) - 1);
  return sheetRange(tab, `A${rowNumber}:${last}${rowNumber}`);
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
      const book = currentBook() ?? (await loadBook());
      const current = cloneGrid(book.tables.get(name) ?? []);
      const incoming = rows.map((row) => row.map((cell) => cell ?? ''));

      // A blank tab, or a tab with no header yet, still needs a first full write.
      const currentHeader = current[0] ?? [];
      const hasHeader = currentHeader.some((cell) => cell.trim() !== '');
      if (!hasHeader) {
        if (incoming.length > 0) {
          const writeRange = encodeURIComponent(sheetRange(name, 'A1'));
          await request('PUT', `/values/${writeRange}?valueInputOption=RAW`, {
            majorDimension: 'ROWS',
            values: incoming,
          });
        }
        book.tables.set(name, cloneGrid(incoming));
        if (!book.tabs.some((tab) => tab.title === name)) {
          book.tabs.push({ title: name, sheetId: null });
        }
        remember(spreadsheetId, book);
        return;
      }

      const incomingHeaders = (incoming[0] ?? []).map((header) => header.trim()).filter(Boolean);
      // Keep the sheet's column order. New headers, if any, go at the end.
      const sheetHeaders = [...currentHeader.map((header) => header.trim())];
      for (const header of incomingHeaders) {
        if (header && !sheetHeaders.includes(header)) sheetHeaders.push(header);
      }
      const width = Math.max(sheetHeaders.length, 1);
      const nextCache = current.map((row) => padRow(row, width));
      nextCache[0] = padRow(sheetHeaders, width);

      const updates: { range: string; values: string[][] }[] = [];
      if (!sameRow(padRow(currentHeader, width), nextCache[0] ?? [])) {
        updates.push({ range: rowRange(name, 1, width), values: [nextCache[0] ?? sheetHeaders] });
      }

      const currentById = new Map<string, number>();
      for (let index = 1; index < nextCache.length; index += 1) {
        const id = rowId(currentHeader, nextCache[index] ?? []);
        if (id && !currentById.has(id)) currentById.set(id, index);
      }

      const incomingIds = new Set<string>();
      const appended: string[][] = [];
      for (const incomingRow of incoming.slice(1)) {
        const aligned = padRow(alignRow(sheetHeaders, incoming[0] ?? [], incomingRow), width);
        const id = rowId(sheetHeaders, aligned);
        if (!id) continue;
        incomingIds.add(id);
        const cacheIndex = currentById.get(id);
        if (cacheIndex === undefined) {
          appended.push(aligned);
          continue;
        }
        if (!sameRow(nextCache[cacheIndex] ?? [], aligned)) {
          // Sheet rows are 1-based, and row 1 is the header.
          updates.push({ range: rowRange(name, cacheIndex + 1, width), values: [aligned] });
          nextCache[cacheIndex] = aligned;
        }
      }

      // Clear a deleted row in place. Do not pull later rows up.
      for (const [id, cacheIndex] of currentById) {
        if (incomingIds.has(id)) continue;
        const blank = Array.from({ length: width }, () => '');
        updates.push({ range: rowRange(name, cacheIndex + 1, width), values: [blank] });
        nextCache[cacheIndex] = blank;
      }

      if (updates.length > 0) {
        await request('POST', '/values:batchUpdate', {
          valueInputOption: 'RAW',
          data: updates.map((item) => ({
            range: item.range,
            majorDimension: 'ROWS',
            values: item.values,
          })),
        });
      }

      if (appended.length > 0) {
        const appendRange = encodeURIComponent(sheetRange(name, 'A1'));
        await request('POST', `/values/${appendRange}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`, {
          majorDimension: 'ROWS',
          values: appended,
        });
        nextCache.push(...appended);
      }

      book.tables.set(name, nextCache);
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

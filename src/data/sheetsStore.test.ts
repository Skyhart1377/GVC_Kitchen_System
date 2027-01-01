import { beforeEach, describe, expect, it } from 'vitest';
import { TABLE_HEADERS, TABLE_NAMES } from './schema';
import { KitchenRepository } from './repository';
import { blankIngredient } from '../domain/drafts';
import { columnLetter, createSheetsStore, explainSheetsStatus, resetSheetsCache, sheetRange, SheetsError } from './sheetsStore';

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('sheets wording', () => {
  it('quotes tab names and explains the errors Scott is likely to see', () => {
    expect(sheetRange("Cook's list", 'A1')).toBe("'Cook''s list'!A1");
    expect(columnLetter(0)).toBe('A');
    expect(columnLetter(26)).toBe('AA');
    expect(explainSheetsStatus(403, 'forbidden')).toMatch(/share the sheet/i);
    expect(explainSheetsStatus(404, 'missing')).toMatch(/No spreadsheet/i);
    expect(explainSheetsStatus(401, 'expired')).toMatch(/Sign in again/i);
  });
});

describe('sheets store', () => {
  beforeEach(() => {
    resetSheetsCache();
  });

  it('lists tabs and appends the first data row on a header-only tab', async () => {
    const calls: { url: string; method: string; body?: string }[] = [];
    const fetchImpl: typeof fetch = async (input, init) => {
      const url = String(input);
      calls.push({ url, method: init?.method ?? 'GET', body: typeof init?.body === 'string' ? init.body : undefined });
      if (url.includes('fields=sheets')) {
        return jsonResponse(200, { sheets: [{ properties: { title: 'Ingredients', sheetId: 1 } }] });
      }
      if (url.includes('values:batchGet')) {
        return jsonResponse(200, { valueRanges: [{ values: [['id', 'name']] }] });
      }
      if (url.includes(':append')) return jsonResponse(200, {});
      if (url.includes('values:batchUpdate')) return jsonResponse(200, {});
      return jsonResponse(404, { error: { message: 'nope' } });
    };

    const store = createSheetsStore({
      spreadsheetId: 'sheet123',
      getToken: () => 'token',
      fetchImpl,
    });

    await expect(store.listTables()).resolves.toEqual(['Ingredients']);
    await store.writeTable('Ingredients', [
      ['id', 'name'],
      ['ing_1', 'Salt'],
    ]);

    expect(calls.some((call) => call.url.includes(':clear'))).toBe(false);
    const append = calls.find((call) => call.url.includes(':append'));
    expect(append?.method).toBe('POST');
    expect(append?.body).toContain('Salt');
  });

  it('writes one changed row, not the whole tab, and keeps an unknown column', async () => {
    const calls: { url: string; method: string; body?: string }[] = [];
    const fetchImpl: typeof fetch = async (input, init) => {
      const url = String(input);
      calls.push({ url, method: init?.method ?? 'GET', body: typeof init?.body === 'string' ? init.body : undefined });
      if (url.includes('fields=sheets')) {
        return jsonResponse(200, { sheets: [{ properties: { title: 'Ingredients', sheetId: 1 } }] });
      }
      if (url.includes('values:batchGet')) {
        return jsonResponse(200, {
          valueRanges: [
            {
              values: [
                ['id', 'name', 'Bin'],
                ['ing_1', 'Salt', 'A3'],
                ['ing_2', 'Pepper', 'B1'],
              ],
            },
          ],
        });
      }
      if (url.includes('values:batchUpdate')) return jsonResponse(200, {});
      if (url.includes(':append') || url.includes(':clear') || init?.method === 'PUT') {
        return jsonResponse(500, { error: { message: 'whole-tab write is not allowed' } });
      }
      return jsonResponse(404, { error: { message: `unexpected ${url}` } });
    };

    const store = createSheetsStore({
      spreadsheetId: 'sheet123',
      getToken: () => 'token',
      fetchImpl,
    });
    await store.listTables();
    await store.writeTable('Ingredients', [
      ['id', 'name', 'Bin'],
      ['ing_1', 'Kosher salt', 'A3'],
      ['ing_2', 'Pepper', 'B1'],
    ]);

    const batch = calls.filter((call) => call.url.includes('values:batchUpdate'));
    expect(batch).toHaveLength(1);
    const body = JSON.parse(batch[0]?.body ?? '{}') as { data?: { range?: string; values?: string[][] }[] };
    expect(body.data).toHaveLength(1);
    expect(body.data?.[0]?.range).toContain('A2:');
    expect(body.data?.[0]?.values?.[0]).toEqual(['ing_1', 'Kosher salt', 'A3']);
    expect(calls.some((call) => call.url.includes(':clear'))).toBe(false);
    expect(calls.some((call) => call.method === 'PUT')).toBe(false);

    const cached = await store.readTable('Ingredients');
    expect(cached[1]).toEqual(['ing_1', 'Kosher salt', 'A3']);
    expect(cached[2]).toEqual(['ing_2', 'Pepper', 'B1']);
  });

  it('lets a repository save of one ingredient write only that row', async () => {
    const headers = [...TABLE_HEADERS.Ingredients, 'Bin'];
    const salt = headers.map((header) => (header === 'id' ? 'ing_1' : header === 'name' ? 'Salt' : header === 'Bin' ? 'A3' : header === 'createdAt' || header === 'updatedAt' ? 't0' : ''));
    const pepper = headers.map((header) => (header === 'id' ? 'ing_2' : header === 'name' ? 'Pepper' : header === 'Bin' ? 'B1' : ''));
    const calls: { url: string; method: string; body?: string }[] = [];
    const fetchImpl: typeof fetch = async (input, init) => {
      const url = String(input);
      calls.push({ url, method: init?.method ?? 'GET', body: typeof init?.body === 'string' ? init.body : undefined });
      if (url.includes('fields=sheets')) {
        return jsonResponse(200, {
          sheets: TABLE_NAMES.map((title, index) => ({ properties: { title, sheetId: index + 1 } })),
        });
      }
      if (url.includes('values:batchGet')) {
        return jsonResponse(200, {
          valueRanges: TABLE_NAMES.map((name) => ({
            values: name === 'Ingredients' ? [headers, salt, pepper] : [TABLE_HEADERS[name]],
          })),
        });
      }
      if (url.includes('values:batchUpdate')) return jsonResponse(200, {});
      return jsonResponse(404, { error: { message: `unexpected ${url}` } });
    };

    const store = createSheetsStore({ spreadsheetId: 'sheet123', getToken: () => 'token', fetchImpl });
    const repo = new KitchenRepository(store);
    await repo.saveIngredient({ ...blankIngredient(), id: 'ing_1', name: 'Kosher salt', createdAt: 't0' }, 't1');

    const batch = calls.filter((call) => call.url.includes('values:batchUpdate'));
    expect(batch).toHaveLength(1);
    const body = JSON.parse(batch[0]?.body ?? '{}') as { data?: { range?: string; values?: string[][] }[] };
    expect(body.data).toHaveLength(1);
    expect(body.data?.[0]?.values?.[0]?.[1]).toBe('Kosher salt');
    expect(body.data?.[0]?.values?.[0]?.at(-1)).toBe('A3');
    expect(calls.some((call) => call.url.includes(':clear') || call.method === 'PUT')).toBe(false);
  });

  it('clears a deleted row in place and leaves the other row where it was', async () => {
    const calls: { url: string; method: string; body?: string }[] = [];
    const fetchImpl: typeof fetch = async (input, init) => {
      const url = String(input);
      calls.push({ url, method: init?.method ?? 'GET', body: typeof init?.body === 'string' ? init.body : undefined });
      if (url.includes('fields=sheets')) {
        return jsonResponse(200, { sheets: [{ properties: { title: 'Ingredients', sheetId: 1 } }] });
      }
      if (url.includes('values:batchGet')) {
        return jsonResponse(200, {
          valueRanges: [
            {
              values: [
                ['id', 'name'],
                ['ing_1', 'Salt'],
                ['ing_2', 'Pepper'],
              ],
            },
          ],
        });
      }
      if (url.includes('values:batchUpdate')) return jsonResponse(200, {});
      return jsonResponse(404, { error: { message: `unexpected ${url}` } });
    };

    const store = createSheetsStore({
      spreadsheetId: 'sheet123',
      getToken: () => 'token',
      fetchImpl,
    });
    await store.writeTable('Ingredients', [
      ['id', 'name'],
      ['ing_2', 'Pepper'],
    ]);
    const batch = calls.find((call) => call.url.includes('values:batchUpdate'));
    const body = JSON.parse(batch?.body ?? '{}') as { data?: { range?: string; values?: string[][] }[] };
    expect(body.data).toHaveLength(1);
    expect(body.data?.[0]?.range).toContain('A2:');
    expect(body.data?.[0]?.values?.[0]).toEqual(['', '']);
    const cached = await store.readTable('Ingredients');
    expect(cached[1]).toEqual(['', '']);
    expect(cached[2]).toEqual(['ing_2', 'Pepper']);
  });

  it('turns a 403 into a sharing message and a network failure into a Wi-Fi message', async () => {
    const denied: typeof fetch = async () => jsonResponse(403, { error: { message: 'The caller does not have permission' } });
    const store = createSheetsStore({ spreadsheetId: 'sheet123', getToken: () => 'token', fetchImpl: denied });
    await expect(store.listTables()).rejects.toBeInstanceOf(SheetsError);
    resetSheetsCache();
    await expect(store.listTables()).rejects.toThrow(/share the sheet/i);

    const offline: typeof fetch = async () => {
      throw new Error('failed to fetch');
    };
    const offlineStore = createSheetsStore({ spreadsheetId: 'sheet123', getToken: () => 'token', fetchImpl: offline });
    await expect(offlineStore.listTables()).rejects.toThrow(/Wi-Fi/i);
  });

  it('loads the whole book with one values read and at most one metadata call', async () => {
    const calls: { url: string; method: string }[] = [];
    const fetchImpl: typeof fetch = async (input, init) => {
      const url = String(input);
      calls.push({ url, method: init?.method ?? 'GET' });
      if (url.includes('fields=sheets')) {
        return jsonResponse(200, {
          sheets: TABLE_NAMES.map((title, index) => ({ properties: { title, sheetId: index + 1 } })),
        });
      }
      if (url.includes('values:batchGet')) {
        return jsonResponse(200, {
          valueRanges: TABLE_NAMES.map((name) => ({
            values: [TABLE_HEADERS[name]],
          })),
        });
      }
      return jsonResponse(404, { error: { message: `unexpected ${url}` } });
    };

    const store = createSheetsStore({
      spreadsheetId: 'sheet123',
      getToken: () => 'token',
      fetchImpl,
    });
    const repo = new KitchenRepository(store);

    // Opening the app checks the tabs, then reads the book. Both must share one load.
    await repo.ensureSchema();
    const [first, second] = await Promise.all([repo.load(), repo.load()]);
    expect(first.missingTables).toEqual([]);
    expect(second.ingredients).toEqual([]);

    const metadata = calls.filter((call) => call.url.includes('fields=sheets'));
    const values = calls.filter((call) => call.url.includes('/values'));
    const perTab = calls.filter((call) => call.url.includes('/values/') && !call.url.includes('batchGet'));
    expect(metadata.length).toBeLessThanOrEqual(1);
    expect(values).toHaveLength(1);
    expect(values[0]?.url).toContain('values:batchGet');
    expect(values[0]?.url).not.toContain('5000');
    expect(decodeURIComponent(values[0]?.url ?? '')).toContain('A:ZZ');
    expect(perTab).toHaveLength(0);

    await store.readTable('Ingredients');
    await store.listTables();
    expect(calls.filter((call) => call.url.includes('/values'))).toHaveLength(1);
    expect(calls.filter((call) => call.url.includes('fields=sheets')).length).toBeLessThanOrEqual(1);
  });
});

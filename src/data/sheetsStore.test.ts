import { beforeEach, describe, expect, it } from 'vitest';
import { TABLE_HEADERS, TABLE_NAMES } from './schema';
import { KitchenRepository } from './repository';
import { createSheetsStore, explainSheetsStatus, resetSheetsCache, sheetRange, SheetsError } from './sheetsStore';

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('sheets wording', () => {
  it('quotes tab names and explains the errors Scott is likely to see', () => {
    expect(sheetRange("Cook's list", 'A1')).toBe("'Cook''s list'!A1");
    expect(explainSheetsStatus(403, 'forbidden')).toMatch(/share the sheet/i);
    expect(explainSheetsStatus(404, 'missing')).toMatch(/No spreadsheet/i);
    expect(explainSheetsStatus(401, 'expired')).toMatch(/Sign in again/i);
  });
});

describe('sheets store', () => {
  beforeEach(() => {
    resetSheetsCache();
  });

  it('lists tabs and clears a tab before writing so deleted rows do not linger', async () => {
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
      if (url.includes(':clear')) return jsonResponse(200, {});
      if (init?.method === 'PUT') return jsonResponse(200, {});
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

    const clear = calls.find((call) => call.url.includes(':clear'));
    const write = calls.find((call) => call.method === 'PUT');
    expect(clear?.method).toBe('POST');
    expect(write?.url).toContain('valueInputOption=RAW');
    expect(write?.body).toContain('Salt');
    expect(calls.map((call) => call.url).findIndex((url) => url.includes(':clear'))).toBeLessThan(
      calls.map((call) => call.url).findIndex((url) => url.includes('valueInputOption')),
    );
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

import { describe, expect, it } from 'vitest';
import { createSheetsStore, explainSheetsStatus, sheetRange, SheetsError } from './sheetsStore';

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
  it('lists tabs and clears a tab before writing so deleted rows do not linger', async () => {
    const calls: { url: string; method: string; body?: string }[] = [];
    const fetchImpl: typeof fetch = async (input, init) => {
      const url = String(input);
      calls.push({ url, method: init?.method ?? 'GET', body: typeof init?.body === 'string' ? init.body : undefined });
      if (url.includes('fields=sheets')) {
        return jsonResponse(200, { sheets: [{ properties: { title: 'Ingredients', sheetId: 1 } }] });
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
    await expect(store.listTables()).rejects.toThrow(/share the sheet/i);

    const offline: typeof fetch = async () => {
      throw new Error('failed to fetch');
    };
    const offlineStore = createSheetsStore({ spreadsheetId: 'sheet123', getToken: () => 'token', fetchImpl: offline });
    await expect(offlineStore.listTables()).rejects.toThrow(/Wi-Fi/i);
  });
});

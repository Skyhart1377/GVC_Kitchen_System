/**
 * Turns spreadsheet rows into plain objects and back.
 * Columns are matched by header name, not by position, so Scott can
 * reorder columns in the sheet and the links still hold.
 */

export type Row = Record<string, string>;

export function cell(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value);
}

/** Keep the sheet's column order, then add any headers this version of the app expects. */
export function mergeHeaders(existing: readonly string[], expected: readonly string[]): string[] {
  const headers: string[] = [];
  const seen = new Set<string>();
  for (const header of existing) {
    const name = header.trim();
    if (!name || seen.has(name)) continue;
    seen.add(name);
    headers.push(name);
  }
  for (const header of expected) {
    if (seen.has(header)) continue;
    seen.add(header);
    headers.push(header);
  }
  return headers;
}

export function gridToRows(grid: string[][], expected: readonly string[]): { headers: string[]; rows: Row[] } {
  const first = grid[0] ?? [];
  const blank = first.every((cellValue) => cellValue.trim() === '');
  if (grid.length === 0 || blank) {
    return { headers: [...expected], rows: [] };
  }
  const headers = mergeHeaders(first, expected);
  const sheetHeaders = first.map((header) => header.trim());
  const rows = grid
    .slice(1)
    .filter((line) => line.some((cellValue) => cellValue.trim() !== ''))
    .map((line) => {
      const row: Row = {};
      sheetHeaders.forEach((header, index) => {
        if (!header) return;
        row[header] = cell(line[index]);
      });
      for (const header of expected) {
        if (!(header in row)) row[header] = '';
      }
      return row;
    });
  return { headers, rows };
}

export function rowsToGrid(headers: readonly string[], rows: readonly Row[]): string[][] {
  return [headers.map((header) => header), ...rows.map((row) => headers.map((header) => cell(row[header])))];
}

export function text(row: Row, key: string): string {
  return (row[key] ?? '').trim();
}

/** Read the first filled cell among names that mean the same thing. */
export function firstText(row: Row, keys: readonly string[]): string {
  for (const key of keys) {
    const value = text(row, key);
    if (value) return value;
  }
  return '';
}

export function count(row: Row, key: string): number {
  const raw = (row[key] ?? '').trim();
  if (!raw) return 0;
  const value = Number(raw);
  if (!Number.isFinite(value) || value < 0) return 0;
  return value;
}

export function amount(row: Row, key: string): number {
  const raw = (row[key] ?? '').trim();
  if (!raw) return 0;
  const value = Number(raw);
  return Number.isFinite(value) ? value : 0;
}

export function fromCount(value: number): string {
  if (!Number.isFinite(value) || value < 0) return '0';
  return String(Math.round(value));
}

/**
 * Keep about 6 significant figures. Rounding to 4 decimal places used to turn
 * a teaspoon of spice per serving into zero. The screens still show a shorter number.
 */
export function fromAmount(value: number): string {
  if (!Number.isFinite(value)) return '';
  if (value === 0) return '0';
  const text = value.toPrecision(6);
  if (/e/i.test(text)) return text;
  return text.replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '');
}

export function fromOrder(value: number): string {
  if (!Number.isFinite(value)) return '0';
  return String(Math.round(value));
}

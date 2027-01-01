/**
 * The only thing the rest of the app needs from a database.
 * Google Sheets is one implementation. The practice notebook is another.
 * Tests use an in-memory one. Screens never call the Sheets HTTP API themselves.
 */

export interface TableStore {
  listTables(): Promise<string[]>;
  /** Includes the header row. An empty array means the tab is blank. */
  readTable(name: string): Promise<string[][]>;
  /**
   * Saves a tab. The first row is the header.
   * The Google Sheet store writes only changed rows. The practice notebook
   * can still replace its in-memory copy.
   */
  writeTable(name: string, rows: string[][]): Promise<void>;
  addTable(name: string): Promise<void>;
  /** Optional. Used to remove the blank Sheet1 Google adds to a new file. */
  deleteTable?(name: string): Promise<void>;
  /** Optional. Drop the in-memory sheet copy so the next read hits Google again. */
  invalidateReads?(): Promise<void>;
}

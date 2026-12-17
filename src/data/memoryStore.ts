/**
 * A spreadsheet that lives in memory (tests) or in this browser (practice notebook).
 * Same rules as the Google Sheet: tabs of text rows, first row is the header.
 */

import type { TableStore } from './store';

export class MemoryTableStore implements TableStore {
  private tables = new Map<string, string[][]>();

  constructor(snapshot?: Record<string, string[][]>) {
    if (snapshot) this.loadSnapshot(snapshot);
  }

  snapshot(): Record<string, string[][]> {
    const data: Record<string, string[][]> = {};
    for (const [name, rows] of this.tables) {
      data[name] = rows.map((row) => [...row]);
    }
    return data;
  }

  loadSnapshot(snapshot: Record<string, string[][]>): void {
    this.tables.clear();
    for (const [name, rows] of Object.entries(snapshot)) {
      this.tables.set(
        name,
        rows.map((row) => row.map((cell) => String(cell ?? ''))),
      );
    }
  }

  async listTables(): Promise<string[]> {
    return [...this.tables.keys()];
  }

  async readTable(name: string): Promise<string[][]> {
    return (this.tables.get(name) ?? []).map((row) => [...row]);
  }

  async writeTable(name: string, rows: string[][]): Promise<void> {
    this.tables.set(
      name,
      rows.map((row) => [...row]),
    );
  }

  async addTable(name: string): Promise<void> {
    if (!this.tables.has(name)) this.tables.set(name, []);
  }

  async deleteTable(name: string): Promise<void> {
    this.tables.delete(name);
  }
}

const PRACTICE_KEY = 'gvc.practice.v1';

/** Practice data stays in localStorage on this browser. It never touches Google. */
export function createPracticeStore(storage: Storage = localStorage): TableStore {
  const memory = new MemoryTableStore();
  try {
    const raw = storage.getItem(PRACTICE_KEY);
    if (raw) memory.loadSnapshot(JSON.parse(raw) as Record<string, string[][]>);
  } catch {
    // A damaged practice notebook starts empty rather than blocking the app.
  }

  const persist = () => {
    storage.setItem(PRACTICE_KEY, JSON.stringify(memory.snapshot()));
  };

  return {
    listTables: () => memory.listTables(),
    readTable: (name) => memory.readTable(name),
    writeTable: async (name, rows) => {
      await memory.writeTable(name, rows);
      persist();
    },
    addTable: async (name) => {
      await memory.addTable(name);
      persist();
    },
    deleteTable: async (name) => {
      await memory.deleteTable(name);
      persist();
    },
  };
}

export function clearPracticeStore(storage: Storage = localStorage): void {
  storage.removeItem(PRACTICE_KEY);
}

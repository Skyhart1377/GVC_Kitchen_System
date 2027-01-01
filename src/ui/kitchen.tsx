/**
 * Holds the open kitchen book for every screen.
 * A save goes to the repository (Google Sheet or the practice notebook),
 * then the book is re-read so the screens stay in step with the tabs.
 */

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { GoogleSession } from '../auth/google';
import { roleForEmail, type AccessRole } from '../auth/access';
import type { Connection } from '../config';
import { readCache, writeCache } from '../data/cache';
import { createPracticeStore } from '../data/memoryStore';
import { KitchenRepository, type SchemaReport } from '../data/repository';
import { writeSamplePractice } from '../data/samplePractice';
import { createSheetsStore, SheetsError } from '../data/sheetsStore';
import { planArchive } from '../domain/archive';
import { normalizeKitchen } from '../domain/drafts';
import type {
  GroupProfile,
  Ingredient,
  KitchenData,
  KitchenOrder,
  MealTemplate,
  MealTemplateItem,
  OrderLine,
  Recipe,
  RecipeIngredient,
  RecipeSwap,
  Retreat,
  RetreatMeal,
  RetreatMealItem,
} from '../domain/models';
import { emptyKitchen } from '../domain/models';

export interface KitchenApi {
  connection: Connection;
  role: AccessRole;
  email: string;
  name: string;
  canEdit: boolean;
  practice: boolean;
  data: KitchenData;
  loading: boolean;
  error: string | null;
  offline: boolean;
  cachedAt: string | null;
  refresh: () => Promise<void>;
  ensureSchema: () => Promise<SchemaReport>;
  saveIngredient: (item: Ingredient) => Promise<void>;
  deleteIngredient: (id: string) => Promise<void>;
  saveRecipe: (recipe: Recipe, lines: RecipeIngredient[], swaps: RecipeSwap[]) => Promise<void>;
  archiveRetreat: (retreat: Retreat) => Promise<void>;
  cloneRetreat: (plan: { retreat: Retreat; meals: RetreatMeal[]; items: RetreatMealItem[] }) => Promise<void>;
  saveRecipeNote: (note: { id: string; recipeId: string; note: string; createdAt: string }) => Promise<void>;
  saveMealTasks: (mealId: string, tasks: { id: string; retreatMealId: string; task: string; sortOrder: number }[]) => Promise<void>;
  savePantryItem: (item: { id: string; ingredientId: string; storageLocation: string; quantity: number; unit: string; notes: string; updatedAt: string; quantityKnown?: boolean }) => Promise<void>;
  deletePantryItem: (id: string) => Promise<void>;
  saveOrder: (order: KitchenOrder, lines: OrderLine[]) => Promise<void>;
  deleteRecipe: (id: string) => Promise<void>;
  saveTemplate: (template: MealTemplate, items: MealTemplateItem[]) => Promise<void>;
  deleteTemplate: (id: string) => Promise<void>;
  saveRetreat: (retreat: Retreat) => Promise<void>;
  deleteRetreat: (id: string) => Promise<void>;
  saveGroupProfile: (profile: GroupProfile) => Promise<void>;
  deleteGroupProfile: (id: string) => Promise<void>;
  saveMeal: (meal: RetreatMeal, items: RetreatMealItem[]) => Promise<void>;
  deleteMeal: (id: string) => Promise<void>;
  loadSamplePractice: () => Promise<void>;
}

const KitchenContext = createContext<KitchenApi | null>(null);

export function useKitchen(): KitchenApi {
  const api = useContext(KitchenContext);
  if (!api) throw new Error('The kitchen book is not open yet.');
  return api;
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : 'Could not open the kitchen book.';
}

export function KitchenProvider({
  connection,
  session,
  onSessionExpired,
  children,
}: {
  connection: Connection;
  session: GoogleSession | null;
  onSessionExpired: () => void;
  children: ReactNode;
}) {
  const tokenRef = useRef(session?.token ?? '');
  tokenRef.current = session?.token ?? '';
  const expiredRef = useRef(onSessionExpired);
  expiredRef.current = onSessionExpired;

  const repo = useMemo(() => {
    if (connection.mode === 'practice') return new KitchenRepository(createPracticeStore());
    return new KitchenRepository(
      createSheetsStore({
        spreadsheetId: connection.spreadsheetId,
        getToken: () => {
          if (!tokenRef.current) throw new SheetsError('Google sign-in expired. Sign in again, then retry.', 401);
          return tokenRef.current;
        },
      }),
    );
  }, [connection]);

  const [data, setData] = useState<KitchenData>(emptyKitchen);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);
  const [cachedAt, setCachedAt] = useState<string | null>(null);
  const dataRef = useRef(data);
  dataRef.current = data;

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      // A save already updated the in-memory sheet copy. Only a fresh open
      // or an explicit reload should drop that copy and read Google again.
      const next = normalizeKitchen(await repo.load());
      setData(next);
      setError(null);
      setOffline(false);
      setCachedAt(null);
      if (connection.mode === 'sheet' && next.missingTables.length === 0) {
        writeCache({ savedAt: new Date().toISOString(), spreadsheetId: connection.spreadsheetId, data: next });
      }
    } catch (caught) {
      if (caught instanceof SheetsError && caught.status === 401) expiredRef.current();
      if (connection.mode === 'sheet' && caught instanceof SheetsError && caught.status === 0) {
        const cached = readCache(connection.spreadsheetId);
        if (cached) {
          setData(normalizeKitchen(cached.data));
          setOffline(true);
          setCachedAt(cached.savedAt);
          setError(null);
          return;
        }
      }
      setError(message(caught));
    } finally {
      setLoading(false);
    }
  }, [connection, repo]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const writer =
        connection.mode === 'practice' ||
        (connection.mode === 'sheet' && roleForEmail(session?.email ?? '', connection.ownerEmail) === 'owner');
      // Adds any new tabs or columns. Existing cells stay where they are.
      if (writer) await repo.ensureSchema();
      if (!cancelled) await refresh();
    })().catch((caught: unknown) => {
      if (!cancelled) {
        setError(message(caught));
        setLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [connection, refresh, repo, session?.email]);

  async function mutate(work: () => Promise<void>): Promise<void> {
    const roleNow = connection.mode === 'practice' ? 'owner' : roleForEmail(session?.email ?? '', connection.ownerEmail);
    if (roleNow !== 'owner') throw new Error('This account can look, but not change the kitchen book.');
    if (dataRef.current.missingTables.length > 0) {
      await repo.ensureSchema();
    }
    try {
      await work();
    } catch (caught) {
      if (caught instanceof SheetsError && caught.status === 401) expiredRef.current();
      throw caught;
    }
    await refresh();
  }

  const role: AccessRole = connection.mode === 'practice' ? 'owner' : roleForEmail(session?.email ?? '', connection.ownerEmail);

  const api: KitchenApi = {
    connection,
    role,
    email: session?.email ?? '',
    name: connection.mode === 'practice' ? 'Practice' : session?.name || session?.email || '',
    canEdit: role === 'owner',
    practice: connection.mode === 'practice',
    data,
    loading,
    error,
    offline,
    cachedAt,
    refresh,
    ensureSchema: async () => {
      const report = await repo.ensureSchema();
      await refresh();
      return report;
    },
    saveIngredient: (item) => mutate(() => repo.saveIngredient(item)),
    deleteIngredient: (id) => mutate(() => repo.deleteIngredient(id)),
    saveRecipe: (recipe, lines, swaps) => mutate(() => repo.saveRecipe(recipe, lines, swaps)),
    archiveRetreat: (retreat) =>
      mutate(async () => {
        const current = await repo.load();
        await repo.commitArchive({ ...retreat, archivedAt: new Date().toISOString() }, planArchive(current, retreat.id));
      }),
    cloneRetreat: (plan) => mutate(() => repo.commitClone(plan)),
    saveRecipeNote: (note) => mutate(() => repo.saveRecipeNote(note)),
    saveMealTasks: (mealId, tasks) => mutate(() => repo.saveMealTasks(mealId, tasks)),
    savePantryItem: (item) => mutate(() => repo.savePantryItem(item)),
    deletePantryItem: (id) => mutate(() => repo.deletePantryItem(id)),
    saveOrder: (order, lines) => mutate(() => repo.saveOrder(order, lines)),
    deleteRecipe: (id) => mutate(() => repo.deleteRecipe(id)),
    saveTemplate: (template, items) => mutate(() => repo.saveTemplate(template, items)),
    deleteTemplate: (id) => mutate(() => repo.deleteTemplate(id)),
    saveRetreat: (retreat) => mutate(() => repo.saveRetreat(retreat)),
    deleteRetreat: (id) => mutate(() => repo.deleteRetreat(id)),
    saveGroupProfile: (profile) => mutate(() => repo.saveGroupProfile(profile)),
    deleteGroupProfile: (id) => mutate(() => repo.deleteGroupProfile(id)),
    saveMeal: (meal, items) => mutate(() => repo.saveMeal(meal, items)),
    deleteMeal: (id) => mutate(() => repo.deleteMeal(id)),
    loadSamplePractice: () =>
      mutate(async () => {
        if (connection.mode !== 'practice') {
          throw new Error('Sample content can only be loaded in the practice notebook.');
        }
        await writeSamplePractice(repo);
      }),
  };

  return <KitchenContext.Provider value={api}>{children}</KitchenContext.Provider>;
}

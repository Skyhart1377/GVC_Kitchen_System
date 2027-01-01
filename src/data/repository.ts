/**
 * The kitchen book. Screens ask this object to load and save.
 * It does not know about Google, buttons, or headcount math.
 *
 * A save reads the tab, changes the rows with that id, and writes the tab back.
 * Extra columns Scott typed by hand are copied onto the new row and kept.
 */

import type { ArchivePlan } from '../domain/archive';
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
import { gridToRows, rowsToGrid, type Row } from './codec';
import {
  fromIngredient,
  fromMealTemplate,
  fromMealTemplateItem,
  fromRecipe,
  fromRecipeIngredient,
  fromRetreat,
  fromRetreatMeal,
  fromRetreatMealItem,
  fromRecipeSwap,
  fromSnapshotRecipe,
  fromSnapshotRecipeIngredient,
  fromSnapshotSwap,
  toIngredient,
  toMealTemplate,
  toMealTemplateItem,
  toRecipe,
  toRecipeIngredient,
  toRetreat,
  toRetreatMeal,
  toRecipeSwap,
  toRetreatMealItem,
  toSnapshotRecipe,
  toSnapshotRecipeIngredient,
  toSnapshotSwap,
  fromGroupProfile,
  fromMealTask,
  fromPantryItem,
  fromRecipeNote,
  fromKitchenOrder,
  fromOrderLine,
  toGroupProfile,
  toMealTask,
  toPantryItem,
  toRecipeNote,
  toKitchenOrder,
  toOrderLine,
  toRecipeStep,
  toMealTemplatePrepStep,
} from './mappers';
import { TABLE_HEADERS, TABLE_NAMES, type TableName } from './schema';
import type { TableStore } from './store';

export interface SchemaReport {
  created: string[];
  headersAdded: string[];
  removedDefaultSheet: boolean;
}

function stamp(existing: Row | undefined, row: Row, now: string): Row {
  return {
    ...row,
    createdAt: existing?.createdAt || row.createdAt || now,
    updatedAt: now,
  };
}

export class KitchenRepository {
  constructor(private readonly store: TableStore) {}

  async load(): Promise<KitchenData> {
    const names = await this.store.listTables();
    const missingTables = TABLE_NAMES.filter((name) => !names.includes(name));
    const readIf = async <T extends { id: string }>(table: TableName, parse: (row: Row) => T): Promise<T[]> => {
      if (!names.includes(table)) return [];
      return this.read(table, parse);
    };
    const [
      ingredients,
      recipes,
      recipeIngredients,
      mealTemplates,
      mealTemplateItems,
      retreats,
      retreatMeals,
      retreatMealItems,
      recipeSwaps,
      snapshotRecipes,
      snapshotRecipeIngredients,
      snapshotSwaps,
      recipeNotes,
      groupProfiles,
      mealTasks,
      pantry,
      orders,
      orderLines,
      recipeSteps,
      mealTemplatePrepSteps,
    ] = await Promise.all([
      readIf('Ingredients', toIngredient),
      readIf('Recipes', toRecipe),
      readIf('RecipeIngredients', toRecipeIngredient),
      readIf('MealTemplates', toMealTemplate),
      readIf('MealTemplateItems', toMealTemplateItem),
      readIf('Retreats', toRetreat),
      readIf('RetreatMeals', toRetreatMeal),
      readIf('RetreatMealItems', toRetreatMealItem),
      readIf('RecipeSwaps', toRecipeSwap),
      readIf('SnapshotRecipes', toSnapshotRecipe),
      readIf('SnapshotRecipeIngredients', toSnapshotRecipeIngredient),
      readIf('SnapshotSwaps', toSnapshotSwap),
      readIf('RecipeNotes', toRecipeNote),
      readIf('GroupProfiles', toGroupProfile),
      readIf('MealTasks', toMealTask),
      readIf('Pantry', toPantryItem),
      readIf('Orders', toKitchenOrder),
      readIf('OrderLines', toOrderLine),
      readIf('RecipeSteps', toRecipeStep),
      readIf('MealTemplatePrepSteps', toMealTemplatePrepStep),
    ]);

    return {
      ingredients,
      recipes,
      recipeIngredients,
      mealTemplates,
      mealTemplateItems,
      retreats,
      retreatMeals,
      retreatMealItems,
      recipeSwaps,
      snapshotRecipes,
      snapshotRecipeIngredients,
      snapshotSwaps,
      recipeNotes,
      groupProfiles,
      mealTasks,
      pantry,
      orders,
      orderLines,
      recipeSteps,
      mealTemplatePrepSteps,
      missingTables: [...missingTables],
    };
  }

  /**
   * Creates any missing tabs and writes header rows.
   * Safe to run more than once. It will not wipe rows that are already there.
   */
  async ensureSchema(): Promise<SchemaReport> {
    const created: string[] = [];
    const headersAdded: string[] = [];
    const existing = await this.store.listTables();

    for (const name of TABLE_NAMES) {
      if (!existing.includes(name)) {
        await this.store.addTable(name);
        created.push(name);
      }
      const grid = await this.store.readTable(name);
      const expected = TABLE_HEADERS[name];
      const { headers, rows } = gridToRows(grid, expected);
      const hadHeader = grid.length > 0 && (grid[0] ?? []).some((cell) => cell.trim() !== '');
      const added = expected.filter((header) => !(grid[0] ?? []).map((cell) => cell.trim()).includes(header));
      if (!hadHeader || added.length > 0) {
        await this.store.writeTable(name, rowsToGrid(headers, rows));
        if (hadHeader) headersAdded.push(...added.map((header) => `${name}.${header}`));
      }
    }

    let removedDefaultSheet = false;
    const names = await this.store.listTables();
    if (names.includes('Sheet1') && TABLE_NAMES.every((name) => names.includes(name)) && this.store.deleteTable) {
      const grid = await this.store.readTable('Sheet1');
      const hasData = grid.some((row) => row.some((cell) => cell.trim() !== ''));
      if (!hasData) {
        await this.store.deleteTable('Sheet1');
        removedDefaultSheet = true;
      }
    }

    return { created, headersAdded, removedDefaultSheet };
  }

  async saveIngredient(item: Ingredient, now = new Date().toISOString()): Promise<void> {
    await this.upsert('Ingredients', item.id, fromIngredient(item), now);
  }

  async deleteIngredient(id: string): Promise<void> {
    await this.removeById('Ingredients', id);
  }

  async saveRecipe(recipe: Recipe, lines: RecipeIngredient[], swaps: RecipeSwap[] = [], now = new Date().toISOString()): Promise<void> {
    await this.upsert('Recipes', recipe.id, fromRecipe(recipe), now);
    const kept = lines.map((line, index) => fromRecipeIngredient({ ...line, recipeId: recipe.id, sortOrder: (index + 1) * 10 }));
    await this.replaceChildren('RecipeIngredients', 'recipeId', recipe.id, kept);
    const swapRows = swaps
      .filter((swap) => swap.swapRecipeId)
      .map((swap) => fromRecipeSwap({ ...swap, recipeId: recipe.id }));
    await this.replaceChildren('RecipeSwaps', 'recipeId', recipe.id, swapRows);
  }

  async deleteRecipe(id: string): Promise<void> {
    await this.removeById('Recipes', id);
    await this.replaceChildren('RecipeIngredients', 'recipeId', id, []);
    await this.replaceChildren('RecipeSwaps', 'recipeId', id, []);
  }

  async saveTemplate(template: MealTemplate, items: MealTemplateItem[], now = new Date().toISOString()): Promise<void> {
    await this.upsert('MealTemplates', template.id, fromMealTemplate(template), now);
    const kept = items.map((item, index) =>
      fromMealTemplateItem({ ...item, templateId: template.id, sortOrder: (index + 1) * 10 }),
    );
    await this.replaceChildren('MealTemplateItems', 'templateId', template.id, kept);
  }

  async deleteTemplate(id: string): Promise<void> {
    await this.removeById('MealTemplates', id);
    await this.replaceChildren('MealTemplateItems', 'templateId', id, []);
  }

  async saveRetreat(retreat: Retreat, now = new Date().toISOString()): Promise<void> {
    await this.upsert('Retreats', retreat.id, fromRetreat(retreat), now);
  }

  async saveGroupProfile(profile: GroupProfile, now = new Date().toISOString()): Promise<void> {
    await this.upsert('GroupProfiles', profile.id, fromGroupProfile(profile), now);
  }

  async deleteGroupProfile(id: string): Promise<void> {
    await this.removeById('GroupProfiles', id);
  }

  /** Removes the retreat, its meals, and any frozen snapshot. Recipes and templates stay. */
  async deleteRetreat(id: string): Promise<void> {
    const meals = await this.readRows('RetreatMeals');
    const mealIds = new Set(meals.filter((row) => row.retreatId === id).map((row) => row.id));
    const snapshots = await this.readRows('SnapshotRecipes');
    const snapshotIds = new Set(snapshots.filter((row) => row.retreatId === id).map((row) => row.id));
    await this.removeById('Retreats', id);
    await this.replaceChildren('RetreatMeals', 'retreatId', id, []);
    await this.replaceChildren('SnapshotRecipes', 'retreatId', id, []);
    await this.replaceChildren('SnapshotSwaps', 'retreatId', id, []);
    const orders = await this.readRows('Orders');
    const orderIds = new Set(orders.filter((row) => row.retreatId === id).map((row) => row.id));
    await this.replaceChildren('Orders', 'retreatId', id, []);
    if (orderIds.size > 0) {
      const { headers, rows } = await this.readBundle('OrderLines');
      const kept = rows.filter((row) => !orderIds.has(row.orderId ?? ''));
      await this.store.writeTable('OrderLines', rowsToGrid(headers, kept));
    }
    if (snapshotIds.size > 0) {
      const { headers, rows } = await this.readBundle('SnapshotRecipeIngredients');
      const kept = rows.filter((row) => !snapshotIds.has(row.snapshotRecipeId ?? ''));
      await this.store.writeTable('SnapshotRecipeIngredients', rowsToGrid(headers, kept));
    }
    if (mealIds.size === 0) return;
    const { headers, rows } = await this.readBundle('RetreatMealItems');
    const kept = rows.filter((row) => !mealIds.has(row.retreatMealId ?? ''));
    await this.store.writeTable('RetreatMealItems', rowsToGrid(headers, kept));
  }

  /**
   * Writes the frozen recipe copy first, then marks the retreat archived.
   * A later edit to a live recipe does not rewrite these rows.
   */
  async commitArchive(retreat: Retreat, plan: ArchivePlan, now = new Date().toISOString()): Promise<void> {
    const previous = await this.readRows('SnapshotRecipes');
    const oldIds = new Set(previous.filter((row) => row.retreatId === retreat.id).map((row) => row.id));
    await this.replaceChildren('SnapshotRecipes', 'retreatId', retreat.id, plan.recipes.map(fromSnapshotRecipe));
    const { headers, rows } = await this.readBundle('SnapshotRecipeIngredients');
    const kept = rows.filter((row) => !oldIds.has(row.snapshotRecipeId ?? ''));
    await this.store.writeTable('SnapshotRecipeIngredients', rowsToGrid(headers, [...kept, ...plan.lines.map(fromSnapshotRecipeIngredient)]));
    await this.replaceChildren('SnapshotSwaps', 'retreatId', retreat.id, plan.swaps.map(fromSnapshotSwap));
    await this.upsert('Retreats', retreat.id, fromRetreat({ ...retreat, archivedAt: retreat.archivedAt || now }), now);
  }

  /** Saves a cloned retreat and its meals. The copy is live, not archived. */
  async commitClone(plan: { retreat: Retreat; meals: RetreatMeal[]; items: RetreatMealItem[] }): Promise<void> {
    await this.saveRetreat({ ...plan.retreat, archivedAt: '' });
    for (const meal of plan.meals) {
      const items = plan.items.filter((item) => item.retreatMealId === meal.id);
      await this.saveMeal(meal, items);
    }
  }

  async saveMeal(meal: RetreatMeal, items: RetreatMealItem[]): Promise<void> {
    await this.upsertPlain('RetreatMeals', meal.id, fromRetreatMeal(meal));
    const kept = items.map((item, index) =>
      fromRetreatMealItem({ ...item, retreatMealId: meal.id, sortOrder: (index + 1) * 10 }),
    );
    await this.replaceChildren('RetreatMealItems', 'retreatMealId', meal.id, kept);
  }

  async saveRecipeNote(note: { id: string; recipeId: string; note: string; createdAt: string }, now = new Date().toISOString()): Promise<void> {
    await this.upsertPlain('RecipeNotes', note.id, fromRecipeNote({ ...note, createdAt: note.createdAt || now }));
  }

  async saveMealTasks(mealId: string, tasks: { id: string; retreatMealId: string; task: string; sortOrder: number }[]): Promise<void> {
    await this.replaceChildren('MealTasks', 'retreatMealId', mealId, tasks.map(fromMealTask));
  }

  async savePantryItem(item: { id: string; ingredientId: string; storageLocation: string; quantity: number; unit: string; notes: string; updatedAt: string; quantityKnown?: boolean }, now = new Date().toISOString()): Promise<void> {
    await this.upsertPlain('Pantry', item.id, fromPantryItem({ ...item, quantityKnown: item.quantityKnown !== false, updatedAt: now }));
  }

  /** Saves one order header and replaces that order's lines. Older orders stay. */
  async saveOrder(order: KitchenOrder, lines: OrderLine[], now = new Date().toISOString()): Promise<void> {
    await this.upsert('Orders', order.id, fromKitchenOrder(order), now);
    const kept = lines.map((line) => fromOrderLine({ ...line, orderId: order.id }));
    await this.replaceChildren('OrderLines', 'orderId', order.id, kept);
  }

  async deletePantryItem(id: string): Promise<void> {
    await this.removeById('Pantry', id);
  }

  async deleteMeal(id: string): Promise<void> {
    await this.removeById('RetreatMeals', id);
    await this.replaceChildren('RetreatMealItems', 'retreatMealId', id, []);
  }

  private async read<T extends { id: string }>(table: TableName, parse: (row: Row) => T): Promise<T[]> {
    const rows = await this.readRows(table);
    return rows.map(parse).filter((item) => item.id);
  }

  private async readRows(table: TableName): Promise<Row[]> {
    const { rows } = await this.readBundle(table);
    return rows.filter((row) => (row.id ?? '').trim());
  }

  private async readBundle(table: TableName): Promise<{ headers: string[]; rows: Row[] }> {
    const grid = await this.store.readTable(table);
    return gridToRows(grid, TABLE_HEADERS[table]);
  }

  private async upsert(table: TableName, id: string, row: Row, now: string): Promise<void> {
    const { headers, rows } = await this.readBundle(table);
    const index = rows.findIndex((existing) => existing.id === id);
    const next = stamp(index === -1 ? undefined : rows[index], row, now);
    // Keep columns this save does not write, including the unused chafer note.
    const updated = index === -1 ? [...rows, next] : rows.map((existing, rowIndex) => (rowIndex === index ? { ...existing, ...next } : existing));
    await this.store.writeTable(table, rowsToGrid(headers, updated));
  }

  /** Meals have no createdAt column, so they are saved without a timestamp stamp. */
  private async upsertPlain(table: TableName, id: string, row: Row): Promise<void> {
    const { headers, rows } = await this.readBundle(table);
    const index = rows.findIndex((existing) => existing.id === id);
    const updated =
      index === -1 ? [...rows, row] : rows.map((existing, rowIndex) => (rowIndex === index ? { ...existing, ...row } : existing));
    await this.store.writeTable(table, rowsToGrid(headers, updated));
  }

  private async removeById(table: TableName, id: string): Promise<void> {
    const { headers, rows } = await this.readBundle(table);
    await this.store.writeTable(
      table,
      rowsToGrid(
        headers,
        rows.filter((row) => row.id !== id),
      ),
    );
  }

  /** Replaces every child row for one parent, leaving other parents alone. */
  private async replaceChildren(table: TableName, foreignKey: string, parentId: string, children: Row[]): Promise<void> {
    const { headers, rows } = await this.readBundle(table);
    const others = rows.filter((row) => row[foreignKey] !== parentId);
    await this.store.writeTable(table, rowsToGrid(headers, [...others, ...children]));
  }
}

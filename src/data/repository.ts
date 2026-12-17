/**
 * The kitchen book. Screens ask this object to load and save.
 * It does not know about Google, buttons, or headcount math.
 *
 * A save reads the tab, changes the rows with that id, and writes the tab back.
 * Extra columns Scott typed by hand are copied onto the new row and kept.
 */

import type {
  Ingredient,
  KitchenData,
  MealTemplate,
  MealTemplateItem,
  Recipe,
  RecipeIngredient,
  Retreat,
  RetreatMeal,
  RetreatMealItem,
} from '../domain/models';
import { emptyKitchen } from '../domain/models';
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
  toIngredient,
  toMealTemplate,
  toMealTemplateItem,
  toRecipe,
  toRecipeIngredient,
  toRetreat,
  toRetreatMeal,
  toRetreatMealItem,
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
    const data = emptyKitchen();
    data.missingTables = [...missingTables];
    if (missingTables.length > 0) return data;

    const [ingredients, recipes, recipeIngredients, mealTemplates, mealTemplateItems, retreats, retreatMeals, retreatMealItems] =
      await Promise.all([
        this.read('Ingredients', toIngredient),
        this.read('Recipes', toRecipe),
        this.read('RecipeIngredients', toRecipeIngredient),
        this.read('MealTemplates', toMealTemplate),
        this.read('MealTemplateItems', toMealTemplateItem),
        this.read('Retreats', toRetreat),
        this.read('RetreatMeals', toRetreatMeal),
        this.read('RetreatMealItems', toRetreatMealItem),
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
      missingTables: [],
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

  async saveRecipe(recipe: Recipe, lines: RecipeIngredient[], now = new Date().toISOString()): Promise<void> {
    await this.upsert('Recipes', recipe.id, fromRecipe(recipe), now);
    const kept = lines.map((line, index) => fromRecipeIngredient({ ...line, recipeId: recipe.id, sortOrder: (index + 1) * 10 }));
    await this.replaceChildren('RecipeIngredients', 'recipeId', recipe.id, kept);
  }

  async deleteRecipe(id: string): Promise<void> {
    await this.removeById('Recipes', id);
    await this.replaceChildren('RecipeIngredients', 'recipeId', id, []);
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

  /** Removes the retreat and the meals that belong to it. Templates and recipes stay. */
  async deleteRetreat(id: string): Promise<void> {
    const meals = await this.readRows('RetreatMeals');
    const mealIds = new Set(meals.filter((row) => row.retreatId === id).map((row) => row.id));
    await this.removeById('Retreats', id);
    await this.replaceChildren('RetreatMeals', 'retreatId', id, []);
    if (mealIds.size === 0) return;
    const { headers, rows } = await this.readBundle('RetreatMealItems');
    const kept = rows.filter((row) => !mealIds.has(row.retreatMealId ?? ''));
    await this.store.writeTable('RetreatMealItems', rowsToGrid(headers, kept));
  }

  async saveMeal(meal: RetreatMeal, items: RetreatMealItem[]): Promise<void> {
    await this.upsertPlain('RetreatMeals', meal.id, fromRetreatMeal(meal));
    const kept = items.map((item, index) =>
      fromRetreatMealItem({ ...item, retreatMealId: meal.id, sortOrder: (index + 1) * 10 }),
    );
    await this.replaceChildren('RetreatMealItems', 'retreatMealId', meal.id, kept);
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

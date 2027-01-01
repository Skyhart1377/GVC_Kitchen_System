import { describe, expect, it } from 'vitest';
import { planArchive } from '../domain/archive';
import { blankRecipe, blankRetreat, blankTemplate } from '../domain/drafts';
import { mealFromTemplate, swapMealItem } from '../domain/menu';
import { TABLE_HEADERS } from './schema';
import { MemoryTableStore } from './memoryStore';
import { KitchenRepository } from './repository';

describe('kitchen repository', () => {
  it('creates header rows once and keeps a hand-typed column across edits', async () => {
    const store = new MemoryTableStore();
    const repo = new KitchenRepository(store);
    const first = await repo.ensureSchema();
    expect(first.created).toContain('Ingredients');
    const second = await repo.ensureSchema();
    expect(second.created).toEqual([]);

    const headers = [...TABLE_HEADERS.Ingredients, 'Bin'];
    const row = headers.map((header) => {
      if (header === 'id') return 'ing_salt';
      if (header === 'name') return 'Salt';
      if (header === 'category') return 'Spice';
      if (header === 'defaultUnit') return 'lb';
      if (header === 'notes') return 'kosher';
      if (header === 'createdAt' || header === 'updatedAt') return 't0';
      if (header === 'Bin') return 'A3';
      return '';
    });
    await store.writeTable('Ingredients', [headers, row]);

    await repo.saveIngredient({
      id: 'ing_salt',
      name: 'Kosher salt',
      category: 'Spice',
      defaultUnit: 'lb',
      allergens: '',
      notes: 'kosher',
      createdAt: 't0',
      updatedAt: '',
      altitudeRole: '',
      itemNumber: '',
      packSize: '',
      packUnit: '',
      casePrice: '',
      vendor: '',
      storageLocation: '',
      foodRole: '',
    });

    const grid = await store.readTable('Ingredients');
    expect(grid[0]).toEqual([...TABLE_HEADERS.Ingredients, 'Bin']);
    expect(grid[1]?.[1]).toBe('Kosher salt');
    expect(grid[1]?.at(-1)).toBe('A3');
    expect(grid[1]?.[6]).toBe('t0');
  });

  it('stores a side swap on the retreat without changing the template', async () => {
    const repo = new KitchenRepository(new MemoryTableStore());
    await repo.ensureSchema();

    const burger = { ...blankRecipe(), id: 'rec_burger', name: 'Burgers', servings: 1 };
    const slaw = { ...blankRecipe(), id: 'rec_slaw', name: 'Slaw', servings: 1 };
    const fries = { ...blankRecipe(), id: 'rec_fries', name: 'Fries', servings: 1 };
    await repo.saveRecipe(burger, []);
    await repo.saveRecipe(slaw, []);
    await repo.saveRecipe(fries, []);

    const template = { ...blankTemplate(), id: 'tpl_burger', name: 'Burger Bar' };
    await repo.saveTemplate(template, [
      { id: 'tli_1', templateId: template.id, recipeId: burger.id, role: 'main', sortOrder: 10, notes: '', dietaryTag: '' },
      { id: 'tli_2', templateId: template.id, recipeId: slaw.id, role: 'side', sortOrder: 20, notes: '', dietaryTag: '' },
    ]);

    const retreat = {
      ...blankRetreat(),
      id: 'ret_1',
      name: 'Spring group',
      startDate: '2027-03-14',
      endDate: '2027-03-14',
      season: 'Spring',
      year: '2027',
      guestCount: 40,
      staffCount: 4,
    };
    await repo.saveRetreat(retreat);

    const placed = mealFromTemplate({
      retreatId: retreat.id,
      date: '2027-03-14',
      mealSlot: 'lunch',
      template,
      templateItems: [
        { id: 'tli_1', templateId: template.id, recipeId: burger.id, role: 'main', sortOrder: 10, notes: '', dietaryTag: '' },
        { id: 'tli_2', templateId: template.id, recipeId: slaw.id, role: 'side', sortOrder: 20, notes: '', dietaryTag: '' },
      ],
      newId: (() => {
        let n = 0;
        return (prefix: string) => `${prefix}_placed${++n}`;
      })(),
    });
    const side = placed.items[1];
    if (!side) throw new Error('expected a side');
    const swappedItems = placed.items.map((item) => (item.id === side.id ? swapMealItem(item, fries.id) : item));
    await repo.saveMeal(placed.meal, swappedItems);

    const book = await repo.load();
    expect(book.mealTemplateItems.find((item) => item.id === 'tli_2')?.recipeId).toBe(slaw.id);
    const retreatSide = book.retreatMealItems.find((item) => item.role === 'side');
    expect(retreatSide?.recipeId).toBe(fries.id);
    expect(retreatSide?.swappedFromRecipeId).toBe(slaw.id);

    await repo.deleteRetreat(retreat.id);
    const after = await repo.load();
    expect(after.retreats).toHaveLength(0);
    expect(after.retreatMeals).toHaveLength(0);
    expect(after.retreatMealItems).toHaveLength(0);
    expect(after.recipes.map((recipe) => recipe.name).sort()).toEqual(['Burgers', 'Fries', 'Slaw']);
  });

  it('keeps an archived snapshot after the live recipe changes', async () => {
    const repo = new KitchenRepository(new MemoryTableStore());
    await repo.ensureSchema();
    const recipe = { ...blankRecipe(), id: 'rec_cake', name: 'Cake', servings: 1 };
    await repo.saveRecipe(recipe, []);
    const retreat = { ...blankRetreat(), id: 'ret_1', name: 'Spring group', startDate: '2027-03-14', endDate: '2027-03-14', season: 'Spring', year: '2027' };
    await repo.saveRetreat(retreat);
    await repo.saveMeal(
      {
        id: 'rml_1',
        retreatId: retreat.id,
        date: '2027-03-14',
        mealSlot: 'dinner',
        templateId: '',
        name: 'Cake',
        guestOverride: '',
        staffOverride: '',
        notes: '',
        serveTime: '',
        drinks: '',
        sortOrder: 10,
      },
      [
        {
          id: 'rmi_1',
          retreatMealId: 'rml_1',
          recipeId: recipe.id,
          role: 'dessert',
          sortOrder: 10,
          sourceTemplateId: '',
          sourceTemplateItemId: '',
          swappedFromRecipeId: '',
          notes: '',
          dietaryTag: '',
          isCustom: '',
          customLabel: '',
        },
      ],
    );
    const book = await repo.load();
    await repo.commitArchive({ ...retreat, archivedAt: '2027-03-20T00:00:00.000Z' }, planArchive(book, retreat.id, (prefix) => `${prefix}_snap`));
    await repo.saveRecipe({ ...recipe, name: 'New cake' }, []);
    const after = await repo.load();
    expect(after.recipes[0]?.name).toBe('New cake');
    expect(after.snapshotRecipes[0]?.name).toBe('Cake');
    expect(after.retreats[0]?.archivedAt).toBe('2027-03-20T00:00:00.000Z');
  });

  it('loads an old template item that has no serving-line columns', async () => {
    const store = new MemoryTableStore();
    const repo = new KitchenRepository(store);
    await repo.ensureSchema();
    await store.writeTable('MealTemplateItems', [
      ['id', 'templateId', 'recipeId', 'role', 'sortOrder', 'notes', 'dietaryTag'],
      ['tli_old', 'tpl_old', 'rec_old', 'main', '10', '', ''],
    ]);
    const book = await repo.load();
    expect(book.mealTemplateItems[0]).toMatchObject({
      id: 'tli_old',
      recipeId: 'rec_old',
      servedIn: '',
      temp: '',
      utensil: '',
      utensilQty: '',
      panSize: '',
      chafer: '',
    });
  });

  it('loads an old recipe swap that has no guestLabel column', async () => {
    const store = new MemoryTableStore();
    const repo = new KitchenRepository(store);
    await repo.ensureSchema();
    await store.writeTable('RecipeSwaps', [
      ['id', 'recipeId', 'dietaryTag', 'swapRecipeId'],
      ['swp_old', 'rec_bun', 'gf', 'rec_gf'],
    ]);
    const book = await repo.load();
    expect(book.recipeSwaps[0]).toEqual({
      id: 'swp_old',
      recipeId: 'rec_bun',
      dietaryTag: 'gf',
      swapRecipeId: 'rec_gf',
      guestLabel: '',
    });
  });

  it('leaves the unused chafer note on the sheet when a meal block is saved', async () => {
    const store = new MemoryTableStore();
    const repo = new KitchenRepository(store);
    await repo.ensureSchema();
    const headers = [...TABLE_HEADERS.MealTemplates];
    const row = headers.map((header) => {
      if (header === 'id') return 'tpl_note';
      if (header === 'name') return 'Burger Bar';
      if (header === 'chaferCount') return 'keep me';
      if (header === 'createdAt' || header === 'updatedAt') return 't0';
      return '';
    });
    await store.writeTable('MealTemplates', [headers, row]);
    await repo.saveTemplate({ ...blankTemplate(), id: 'tpl_note', name: 'Burger Bar', createdAt: 't0' }, []);
    const grid = await store.readTable('MealTemplates');
    const chaferIndex = (grid[0] ?? []).indexOf('chaferCount');
    expect(chaferIndex).toBeGreaterThan(-1);
    expect(grid[1]?.[chaferIndex]).toBe('keep me');
    const book = await repo.load();
    expect(book.mealTemplates[0]).not.toHaveProperty('chaferCount');
  });

  it('reports missing tabs and still reads the tabs that exist', async () => {
    const repo = new KitchenRepository(new MemoryTableStore());
    const book = await repo.load();
    expect(book.missingTables).toContain('Retreats');
    expect(book.recipes).toEqual([]);
  });
});

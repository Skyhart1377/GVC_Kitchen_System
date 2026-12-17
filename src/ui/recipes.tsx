/**
 * A recipe is stored once: yield, instructions, and how much of each
 * ingredient one person gets. Retreats scale those per-serving amounts.
 */

import { useState } from 'react';
import { COMMON_UNITS, DIETARY_TAGS, RECIPE_CATEGORIES, splitTags } from '../domain/catalog';
import { blankRecipe } from '../domain/drafts';
import { createId } from '../data/ids';
import { recipeUsage, usageBlocksDelete } from '../domain/links';
import type { Recipe, RecipeIngredient } from '../domain/models';
import { formatQuantity } from '../domain/units';
import { validateRecipe } from '../domain/validate';
import { href, useRoute } from './router';
import { useKitchen } from './kitchen';
import { byName, ConfirmButton, Empty, errorText, Field, Notice, onSubmit, Page, PageHead, SearchField, TagChecks } from './widgets';

export function RecipesScreen() {
  const route = useRoute();
  if (route.name === 'recipe') return <RecipeEditor id={route.id} />;
  return <RecipeList />;
}

function RecipeList() {
  const { data, canEdit } = useKitchen();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const needle = query.trim().toLowerCase();
  const items = byName(data.recipes).filter((recipe) => {
    if (category !== 'All' && recipe.category !== category) return false;
    return !needle || recipe.name.toLowerCase().includes(needle);
  });

  return (
    <Page>
      <PageHead title="Recipes" lede="Write the amount for one person. A retreat multiplies that by guests plus staff.">
        {canEdit ? (
          <a className="btn primary" href={href('/recipes/new')}>
            Add recipe
          </a>
        ) : null}
      </PageHead>
      <div className="toolbar">
        <SearchField value={query} onChange={setQuery} placeholder="Search recipes" />
        <select aria-label="Category" value={category} onChange={(event) => setCategory(event.target.value)}>
          <option>All</option>
          {RECIPE_CATEGORIES.map((item) => (
            <option key={item}>{item}</option>
          ))}
        </select>
      </div>
      {items.length === 0 ? (
        <Empty>
          <p>{data.recipes.length === 0 ? 'No recipes yet.' : 'Nothing matches that search.'}</p>
        </Empty>
      ) : (
        <ul className="card-list">
          {items.map((recipe) => (
            <li key={recipe.id}>
              <a className="card" href={href(`/recipes/${recipe.id}`)}>
                <strong>{recipe.name}</strong>
                <span>
                  {recipe.category || 'Recipe'} · serves {recipe.servings || '—'}
                  {recipe.dietaryTags ? ` · ${splitTags(recipe.dietaryTags).join(', ')}` : ''}
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </Page>
  );
}

function RecipeEditor({ id }: { id: string }) {
  const kitchen = useKitchen();
  const existing = kitchen.data.recipes.find((recipe) => recipe.id === id);
  if (id !== 'new' && !existing) {
    return (
      <Page narrow>
        <PageHead title="Recipe not found" />
        <a href={href('/recipes')}>Back to recipes</a>
      </Page>
    );
  }
  const lines = existing
    ? kitchen.data.recipeIngredients.filter((line) => line.recipeId === existing.id).sort((a, b) => a.sortOrder - b.sortOrder)
    : [];
  return <RecipeForm key={id} initial={existing ?? blankRecipe()} initialLines={lines} isNew={id === 'new'} />;
}

function RecipeForm({ initial, initialLines, isNew }: { initial: Recipe; initialLines: RecipeIngredient[]; isNew: boolean }) {
  const kitchen = useKitchen();
  const [recipe, setRecipe] = useState(initial);
  const [lines, setLines] = useState<RecipeIngredient[]>(initialLines);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const usage = isNew ? { templates: [], retreats: [], recipes: [] } : recipeUsage(recipe.id, kitchen.data);
  const ingredients = byName(kitchen.data.ingredients);

  function updateLine(id: string, patch: Partial<RecipeIngredient>) {
    setLines((current) => current.map((line) => (line.id === id ? { ...line, ...patch } : line)));
  }

  async function save() {
    const problem = validateRecipe(recipe, lines);
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await kitchen.saveRecipe(recipe, lines);
      window.location.hash = '/recipes';
    } catch (caught) {
      setError(errorText(caught));
      setBusy(false);
    }
  }

  async function remove() {
    if (usageBlocksDelete(usage)) {
      setError(`Still used by ${[...usage.templates, ...usage.retreats].join(', ')}. Remove it there first.`);
      return;
    }
    setBusy(true);
    try {
      await kitchen.deleteRecipe(recipe.id);
      window.location.hash = '/recipes';
    } catch (caught) {
      setError(errorText(caught));
      setBusy(false);
    }
  }

  return (
    <Page>
      <PageHead
        title={isNew ? 'New recipe' : recipe.name || 'Recipe'}
        lede="Amounts are per person. The written yield is only the number of people you tested it for."
      />
      <form className="stack" onSubmit={onSubmit(save)}>
        {error ? <Notice tone="bad">{error}</Notice> : null}
        <div className="form-grid">
          <Field label="Name">
            <input className="wide-input" value={recipe.name} onChange={(event) => setRecipe({ ...recipe, name: event.target.value })} required />
          </Field>
          <Field label="Category">
            <select value={recipe.category} onChange={(event) => setRecipe({ ...recipe, category: event.target.value })}>
              {RECIPE_CATEGORIES.map((category) => (
                <option key={category}>{category}</option>
              ))}
            </select>
          </Field>
          <Field label="Tested servings" hint="How many people this written recipe feeds before a retreat scales it.">
            <input
              type="number"
              min={1}
              step={1}
              value={recipe.servings || ''}
              onChange={(event) => setRecipe({ ...recipe, servings: Number(event.target.value) })}
            />
          </Field>
        </div>
        <TagChecks legend="Works as" options={DIETARY_TAGS} value={recipe.dietaryTags} onChange={(dietaryTags) => setRecipe({ ...recipe, dietaryTags })} />

        <section className="stack">
          <div className="section-head">
            <h2>Ingredients per person</h2>
            {kitchen.canEdit ? (
              <button
                type="button"
                className="btn small"
                onClick={() =>
                  setLines((current) => [
                    ...current,
                    {
                      id: createId('rli'),
                      recipeId: recipe.id,
                      ingredientId: '',
                      amountPerServing: 0,
                      unit: '',
                      prepNote: '',
                      sortOrder: (current.length + 1) * 10,
                    },
                  ])
                }
              >
                Add ingredient
              </button>
            ) : null}
          </div>
          {ingredients.length === 0 ? <p className="hint">Add an ingredient first, then come back and attach it here.</p> : null}
          {lines.length === 0 ? <p className="hint">No ingredient lines yet.</p> : null}
          <ul className="line-list">
            {lines.map((line) => {
              const batch = line.amountPerServing * (recipe.servings || 0);
              return (
                <li key={line.id} className="line">
                  <select
                    aria-label="Ingredient"
                    value={line.ingredientId}
                    onChange={(event) => {
                      const ingredient = ingredients.find((item) => item.id === event.target.value);
                      updateLine(line.id, {
                        ingredientId: event.target.value,
                        unit: line.unit || ingredient?.defaultUnit || '',
                      });
                    }}
                  >
                    <option value="">Choose ingredient…</option>
                    {ingredients.map((ingredient) => (
                      <option key={ingredient.id} value={ingredient.id}>
                        {ingredient.name}
                      </option>
                    ))}
                  </select>
                  <input
                    aria-label="Amount per person"
                    type="number"
                    min={0}
                    step="0.01"
                    value={line.amountPerServing || ''}
                    onChange={(event) => updateLine(line.id, { amountPerServing: Number(event.target.value) })}
                  />
                  <input
                    aria-label="Unit"
                    list="unit-suggestions"
                    value={line.unit}
                    onChange={(event) => updateLine(line.id, { unit: event.target.value })}
                  />
                  <input
                    aria-label="Prep note"
                    placeholder="Prep note"
                    value={line.prepNote}
                    onChange={(event) => updateLine(line.id, { prepNote: event.target.value })}
                  />
                  {kitchen.canEdit ? (
                    <button type="button" className="btn quiet small" onClick={() => setLines((current) => current.filter((item) => item.id !== line.id))}>
                      Remove
                    </button>
                  ) : null}
                  <span className="hint">{line.unit ? `${formatQuantity(batch, line.unit)} for the tested batch` : ''}</span>
                </li>
              );
            })}
          </ul>
          <UnitList />
        </section>

        <Field label="Instructions">
          <textarea value={recipe.instructions} rows={8} onChange={(event) => setRecipe({ ...recipe, instructions: event.target.value })} />
        </Field>
        <Field label="Notes">
          <textarea value={recipe.notes} rows={3} onChange={(event) => setRecipe({ ...recipe, notes: event.target.value })} />
        </Field>
        <div className="row-actions">
          {kitchen.canEdit ? (
            <button className="btn primary" type="submit" disabled={busy}>
              {busy ? 'Saving…' : 'Save recipe'}
            </button>
          ) : null}
          <a className="btn quiet" href={href('/recipes')}>
            Back
          </a>
          {kitchen.canEdit && !isNew ? <ConfirmButton label="Delete" question="Delete this recipe?" onConfirm={remove} disabled={busy} /> : null}
        </div>
        {usage.templates.length > 0 ? <p className="hint">In templates: {usage.templates.join(', ')}.</p> : null}
        {usage.retreats.length > 0 ? <p className="hint">On retreats: {usage.retreats.join(', ')}.</p> : null}
      </form>
    </Page>
  );
}

export function UnitList() {
  return (
    <datalist id="unit-suggestions">
      {COMMON_UNITS.map((unit) => (
        <option key={unit} value={unit} />
      ))}
    </datalist>
  );
}

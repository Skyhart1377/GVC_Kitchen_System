/**
 * A recipe is stored once: yield, instructions, and how much of each
 * ingredient one person gets. Retreats scale those per-serving amounts.
 */

import { useState } from 'react';
import { COMMON_UNITS, DIETARY_TAGS, LEGACY_RECIPE_CATEGORIES, RECIPE_CATEGORIES, splitTags } from '../domain/catalog';
import { isEstimated } from '../domain/diet';
import { OVEN_TYPE_OPTIONS } from '../domain/ovens';
import { PAN_LABELS, PAN_TYPES } from '../domain/ovens';
import { blankRecipe } from '../domain/drafts';
import { createId } from '../data/ids';
import { recipeUsage, usageBlocksDelete } from '../domain/links';
import type { Recipe, RecipeIngredient, RecipeSwap } from '../domain/models';
import { formatQuantity } from '../domain/units';
import { validateRecipe } from '../domain/validate';
import { recipeAmountsReady } from '../domain/ordering';
import { displaySteps, isPlaceholderRecipe, stepsForRecipe } from '../domain/steps';
import { href, useRoute } from './router';
import { useKitchen } from './kitchen';
import { usePageQuery } from './search';
import { dietTone, QuickDrawer, SmallTile, TileGrid } from './tiles';
import { byName, ConfirmButton, Empty, errorText, Field, Notice, onSubmit, Page, PageHead, TagChecks } from './widgets';

export function RecipesScreen() {
  const route = useRoute();
  if (route.name === 'recipe') return <RecipeEditor id={route.id} />;
  return <RecipeList />;
}

function RecipeList() {
  const { data, canEdit } = useKitchen();
  const query = usePageQuery();
  const [category, setCategory] = useState('All');
  const [detailsId, setDetailsId] = useState<string | null>(null);
  const [planBOnly, setPlanBOnly] = useState(false);
  const needle = query.trim().toLowerCase();
  const items = byName(data.recipes).filter((recipe) => {
    if (category !== 'All' && recipe.category !== category) return false;
    if (planBOnly && !recipe.isPlanB) return false;
    return !needle || recipe.name.toLowerCase().includes(needle);
  });
  const details = data.recipes.find((recipe) => recipe.id === detailsId) ?? null;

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
        <select aria-label="Category" value={category} onChange={(event) => setCategory(event.target.value)}>
          <option>All</option>
          {RECIPE_CATEGORIES.map((item) => (
            <option key={item}>{item}</option>
          ))}
        </select>
        <label className="check">
          <input type="checkbox" checked={planBOnly} onChange={(event) => setPlanBOnly(event.target.checked)} />
          <span>Plan B only</span>
        </label>
      </div>
      {items.length === 0 ? (
        <Empty>
          <p>{data.recipes.length === 0 ? 'No recipes yet.' : 'Nothing matches that search.'}</p>
        </Empty>
      ) : (
        <TileGrid>
          {items.map((recipe) => {
            const ready = recipeAmountsReady(recipe.id, data.recipeIngredients);
            const diet = dietTag(recipe.dietaryTags);
            return (
              <SmallTile
                key={recipe.id}
                href={href(`/recipes/${recipe.id}`)}
                name={recipe.name}
                attention={!ready || isEstimated(recipe.notes)}
                tags={[
                  { text: recipe.isPlanB ? 'Plan B' : recipe.category || 'Recipe' },
                  diet ?? (ready ? { text: 'Ready', tone: 'tag-ready' } : { text: 'Needs amounts', tone: 'tag-attention' }),
                  ...(isPlaceholderRecipe(recipe) ? [{ text: 'placeholder', tone: 'tag-attention' }] : []),
                ]}
                onDetails={() => setDetailsId(recipe.id)}
              />
            );
          })}
        </TileGrid>
      )}
      {details ? (
        <QuickDrawer title={details.name} onClose={() => setDetailsId(null)}>
          <p>
            {details.category || 'Recipe'} · serves {details.servings || '—'}
            {details.leadHours > 0 ? ` · start ${details.leadHours} hours ahead` : ''}
          </p>
          {details.leadNote ? <p>{details.leadNote}</p> : null}
          <p className="chips">
            {splitTags(details.dietaryTags).map((tag) => (
              <span key={tag} className={`tag ${dietTone(tagLabel(tag))}`}>
                {tagLabel(tag)}
              </span>
            ))}
            {details.isPlanB ? <span className="tag tag-attention">Plan B</span> : null}
            {isPlaceholderRecipe(details) ? <span className="tag tag-attention">placeholder</span> : null}
            {recipeAmountsReady(details.id, data.recipeIngredients) ? <span className="tag tag-ready">Ready</span> : <span className="tag tag-attention">Needs amounts</span>}
          </p>
          {details.notes ? <p>{details.notes}</p> : <p className="hint">No notes.</p>}
          <a className="btn primary" href={href(`/recipes/${details.id}`)}>
            Open recipe
          </a>
        </QuickDrawer>
      ) : null}
    </Page>
  );
}

function dietTag(value: string): { text: string; tone: string } | null {
  const tags = splitTags(value);
  if (tags.includes('gf') && tags.includes('df')) return { text: 'Gluten + Dairy Free', tone: 'tag-both' };
  if (tags.includes('gf')) return { text: 'Gluten Free', tone: 'tag-gf' };
  if (tags.includes('df')) return { text: 'Dairy Free', tone: 'tag-df' };
  return null;
}

function tagLabel(tag: string): string {
  if (tag === 'gf') return 'Gluten Free';
  if (tag === 'df') return 'Dairy Free';
  return tag;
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
  const swaps = existing ? kitchen.data.recipeSwaps.filter((swap) => swap.recipeId === existing.id) : [];
  return <RecipeForm key={id} initial={existing ?? blankRecipe()} initialLines={lines} initialSwaps={swaps} isNew={id === 'new'} />;
}

function RecipeForm({
  initial,
  initialLines,
  initialSwaps,
  isNew,
}: {
  initial: Recipe;
  initialLines: RecipeIngredient[];
  initialSwaps: RecipeSwap[];
  isNew: boolean;
}) {
  const kitchen = useKitchen();
  const [recipe, setRecipe] = useState(initial);
  const [lines, setLines] = useState<RecipeIngredient[]>(initialLines);
  const [swaps, setSwaps] = useState<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    for (const swap of initialSwaps) map[swap.dietaryTag] = swap.swapRecipeId;
    return map;
  });
  const [guestLabels, setGuestLabels] = useState<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    for (const swap of initialSwaps) map[swap.dietaryTag] = swap.guestLabel ?? '';
    return map;
  });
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
      const swapRows = DIETARY_TAGS.flatMap(([tag]) => {
        const swapRecipeId = swaps[tag] ?? '';
        if (!swapRecipeId) return [];
        const existing = initialSwaps.find((swap) => swap.dietaryTag === tag);
        return [{ id: existing?.id ?? createId('swp'), recipeId: recipe.id, dietaryTag: tag, swapRecipeId, guestLabel: guestLabels[tag] ?? '' }];
      });
      await kitchen.saveRecipe(recipe, lines, swapRows);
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
      >
        {isPlaceholderRecipe(recipe) ? <span className="tag tag-attention">placeholder</span> : null}
      </PageHead>
      <form className="stack" onSubmit={onSubmit(save)}>
        {error ? <Notice tone="bad">{error}</Notice> : null}
        <div className="form-grid">
          <Field label="Name">
            <input className="wide-input" value={recipe.name} onChange={(event) => setRecipe({ ...recipe, name: event.target.value })} required />
          </Field>
          <Field label="Category">
            <select value={recipe.category} onChange={(event) => setRecipe({ ...recipe, category: event.target.value })}>
              {[...RECIPE_CATEGORIES, ...LEGACY_RECIPE_CATEGORIES, recipe.category]
                .filter((category, index, all) => category && all.indexOf(category) === index)
                .map((category) => (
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
        <label className="check">
          <input type="checkbox" checked={recipe.bakedGood} onChange={(event) => setRecipe({ ...recipe, bakedGood: event.target.checked })} />
          <span>Baked good. Show 8,300 ft suggestions. Amounts stay at the full scale.</span>
        </label>
        <div className="form-grid">
          <Field label="Pan" hint="Leave blank if this dish does not go in the oven.">
            <select value={recipe.panType} onChange={(event) => setRecipe({ ...recipe, panType: event.target.value })}>
              <option value="">None</option>
              {PAN_TYPES.map((pan) => (
                <option key={pan} value={pan}>
                  {PAN_LABELS[pan]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Pans for the tested batch" hint="How many of those pans the written yield uses.">
            <input type="number" min={0} step={1} value={recipe.pansPerBatch || ''} onChange={(event) => setRecipe({ ...recipe, pansPerBatch: Number(event.target.value) || 0 })} />
          </Field>
          <Field label="Oven temperature" hint="Degrees F.">
            <input type="number" min={0} step={5} value={recipe.ovenTemp || ''} onChange={(event) => setRecipe({ ...recipe, ovenTemp: Number(event.target.value) || 0 })} />
          </Field>
          <Field label="Oven" hint="Griddle, combi, Alto-Shaam, and none stay out of the Blodgett and Montague check.">
            <select value={recipe.ovenType} onChange={(event) => setRecipe({ ...recipe, ovenType: event.target.value })}>
              {OVEN_TYPE_OPTIONS.map(([value, label]) => (
                <option key={value || 'unset'} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Fan">
            <select value={recipe.ovenFan} onChange={(event) => setRecipe({ ...recipe, ovenFan: event.target.value })}>
              <option value="">Not set</option>
              <option value="high">High fan</option>
              <option value="low">Low fan, warm hold</option>
              <option value="proof">Proof</option>
            </select>
          </Field>
          <Field label="Cook minutes">
            <input type="number" min={0} step={1} value={recipe.cookMinutes || ''} onChange={(event) => setRecipe({ ...recipe, cookMinutes: Number(event.target.value) || 0 })} />
          </Field>
          <Field label="Lead time, hours" hint="Home reminds you this many hours before the meal. 48 is two days.">
            <input type="number" min={0} step={1} value={recipe.leadHours || ''} onChange={(event) => setRecipe({ ...recipe, leadHours: Number(event.target.value) || 0 })} />
          </Field>
          <Field label="Lead note" hint="Thaw, soak, marinate, and so on.">
            <input value={recipe.leadNote} onChange={(event) => setRecipe({ ...recipe, leadNote: event.target.value })} />
          </Field>
        </div>
        <label className="check">
          <input type="checkbox" checked={recipe.isPlanB} onChange={(event) => setRecipe({ ...recipe, isPlanB: event.target.checked })} />
          <span>Plan B. Keep this ready when the first plan will not work.</span>
        </label>
        <fieldset className="stack">
          <legend>Dietary substitutes</legend>
          <p className="hint">The main recipe still feeds everyone. A substitute is cooked extra, for the retreat’s count of that diet.</p>
          {DIETARY_TAGS.map(([tag, label]) => (
            <div key={tag} className="stack">
              <Field label={`${label} substitute`}>
                <select value={swaps[tag] ?? ''} onChange={(event) => setSwaps({ ...swaps, [tag]: event.target.value })}>
                  <option value="">None</option>
                  {byName(kitchen.data.recipes)
                    .filter((item) => item.id !== recipe.id)
                    .map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                </select>
              </Field>
              {swaps[tag] ? (
                <Field label={`${label} guest label`} hint="Short text on the guest menu, such as GF Noodles. Blank uses the substitute recipe name.">
                  <input value={guestLabels[tag] ?? ''} onChange={(event) => setGuestLabels({ ...guestLabels, [tag]: event.target.value })} />
                </Field>
              ) : null}
            </div>
          ))}
        </fieldset>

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
                      yieldPercent: 100,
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
                  <input
                    aria-label="Usable percent"
                    type="number"
                    min={1}
                    max={100}
                    step={1}
                    title="Percent left after peel or trim. 100 means no loss."
                    value={line.yieldPercent || 100}
                    onChange={(event) => updateLine(line.id, { yieldPercent: Number(event.target.value) || 100 })}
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

        <RecipeStepsView recipeId={recipe.id} instructions={recipe.instructions} placeholder={isPlaceholderRecipe(recipe)} />
        <Field label="Instructions" hint="Used when this recipe has no numbered steps on the RecipeSteps tab.">
          <textarea value={recipe.instructions} rows={8} onChange={(event) => setRecipe({ ...recipe, instructions: event.target.value })} />
        </Field>
        <Field label="Notes">
          <textarea value={recipe.notes} rows={3} onChange={(event) => setRecipe({ ...recipe, notes: event.target.value })} />
        </Field>
        {!isNew ? <TweakLog recipeId={recipe.id} /> : null}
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

function RecipeStepsView({
  recipeId,
  instructions,
  placeholder,
}: {
  recipeId: string;
  instructions: string;
  placeholder: boolean;
}) {
  const kitchen = useKitchen();
  const structured = stepsForRecipe(kitchen.data, recipeId);
  const steps = displaySteps(kitchen.data, recipeId, instructions);
  return (
    <section className="stack">
      <h2>Steps</h2>
      {placeholder ? <p><span className="tag tag-attention">placeholder</span></p> : null}
      {steps.length === 0 ? (
        <p>No steps yet</p>
      ) : (
        <ol>
          {steps.map((step, index) => (
            <li key={`${recipeId}:${index}`}>
              {structured[index]?.label && structured[index]?.text && structured[index]?.label !== structured[index]?.text ? (
                <>
                  <strong>{structured[index]?.label}.</strong> {step}
                </>
              ) : (
                step
              )}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function TweakLog({ recipeId }: { recipeId: string }) {
  const kitchen = useKitchen();
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const notes = kitchen.data.recipeNotes.filter((item) => item.recipeId === recipeId).sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  async function add() {
    const text = note.trim();
    if (!text) return;
    setError(null);
    try {
      await kitchen.saveRecipeNote({ id: createId('note'), recipeId, note: text, createdAt: new Date().toISOString() });
      setNote('');
    } catch (caught) {
      setError(errorText(caught));
    }
  }

  return (
    <section className="stack">
      <h2>Tweak log</h2>
      <p className="hint">What changed, and why. Older notes stay.</p>
      {error ? <Notice tone="bad">{error}</Notice> : null}
      {notes.length === 0 ? <p className="hint">No tweaks written down yet.</p> : null}
      <ul className="plain-list">
        {notes.map((item) => (
          <li key={item.id}>
            <strong>{item.note}</strong>
            <span>{item.createdAt.slice(0, 10)}</span>
          </li>
        ))}
      </ul>
      {kitchen.canEdit ? (
        <div className="row-actions">
          <input aria-label="Tweak note" value={note} onChange={(event) => setNote(event.target.value)} placeholder="What changed" />
          <button type="button" className="btn small" onClick={() => void add()}>
            Add note
          </button>
        </div>
      ) : null}
    </section>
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

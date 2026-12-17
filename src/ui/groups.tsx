/**
 * Group profiles: who they are, how they eat, and what we learned last time.
 * Past retreats link by groupProfileId. Clone copies that menu onto new dates.
 */

import { useState } from 'react';
import { planLastYearClone } from '../domain/archive';
import { formatDateRange } from '../domain/dates';
import { blankGroup } from '../domain/drafts';
import {
  AGE_MIXES,
  DRINK_HABITS,
  GENDER_MIXES,
  lastYearsRetreat,
  parseFactor,
  retreatMenuNames,
  retreatsForGroup,
  SERVICE_STYLES,
  SPICE_LEVELS,
  factorField,
  yesNoStored,
  yesNoValue,
} from '../domain/groups';
import type { GroupProfile, Retreat } from '../domain/models';
import { retreatHeadcount } from '../domain/scaling';
import { validateGroup } from '../domain/validate';
import { href, useRoute } from './router';
import { useKitchen } from './kitchen';
import { usePageQuery } from './search';
import { SmallTile, TileGrid } from './tiles';
import { byName, ConfirmButton, Empty, errorText, Field, Notice, onSubmit, Page, PageHead } from './widgets';

export function GroupsScreen() {
  const route = useRoute();
  if (route.name === 'group') return <GroupEditor id={route.id} />;
  return <GroupList />;
}

function GroupList() {
  const { data, canEdit } = useKitchen();
  const query = usePageQuery().trim().toLowerCase();
  const items = byName(data.groupProfiles).filter((profile) => {
    if (!query) return true;
    return [profile.name, profile.ageMix, profile.eventType, profile.notes].join(' ').toLowerCase().includes(query);
  });

  return (
    <Page>
      <PageHead title="Group profiles" lede="Who is coming back, how they eat, and what to change next time. A new retreat can start from last year's menu.">
        {canEdit ? (
          <a className="btn primary" href={href('/groups/new')}>
            Add group
          </a>
        ) : null}
      </PageHead>
      {items.length === 0 ? (
        <Empty>
          <p>{data.groupProfiles.length === 0 ? 'No group profiles yet.' : 'Nothing matches that search.'}</p>
        </Empty>
      ) : (
        <TileGrid>
          {items.map((profile) => (
            <SmallTile
              key={profile.id}
              href={href(`/groups/${profile.id}`)}
              name={profile.name}
              tags={[
                { text: profile.ageMix || 'Group' },
                { text: profile.eventType || profile.serviceStyle || 'No event type' },
              ]}
            />
          ))}
        </TileGrid>
      )}
    </Page>
  );
}

function GroupEditor({ id }: { id: string }) {
  const kitchen = useKitchen();
  const existing = kitchen.data.groupProfiles.find((profile) => profile.id === id);
  if (id !== 'new' && !existing) {
    return (
      <Page narrow>
        <PageHead title="Group not found" />
        <a href={href('/groups')}>Back to groups</a>
      </Page>
    );
  }
  return <GroupForm key={id} initial={existing ?? blankGroup()} isNew={id === 'new'} />;
}

function GroupForm({ initial, isNew }: { initial: GroupProfile; isNew: boolean }) {
  const kitchen = useKitchen();
  const [draft, setDraft] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const history = retreatsForGroup(kitchen.data.retreats, isNew ? '' : draft.id);

  async function save() {
    const problem = validateGroup(draft);
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await kitchen.saveGroupProfile(draft);
      window.location.hash = `/groups/${draft.id}`;
    } catch (caught) {
      setError(errorText(caught));
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    try {
      await kitchen.deleteGroupProfile(draft.id);
      window.location.hash = '/groups';
    } catch (caught) {
      setError(errorText(caught));
      setBusy(false);
    }
  }

  function factor(key: 'proteinFactor' | 'starchFactor' | 'vegFactor' | 'breadFactor' | 'dessertFactor' | 'drinksFactor', raw: string) {
    setDraft({ ...draft, [key]: parseFactor(raw) });
  }

  return (
    <Page narrow>
      <PageHead
        title={isNew ? 'New group' : draft.name || 'Group'}
        lede="Blank portion factors mean 1.0. They multiply a recipe line when the ingredient's food role matches."
      />
      <form className="stack" onSubmit={onSubmit(save)}>
        {error ? <Notice tone="bad">{error}</Notice> : null}
        <Field label="Name">
          <input value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} required />
        </Field>

        <fieldset className="diet-grid">
          <legend>Who they are</legend>
          <Choice label="Age mix" value={draft.ageMix} options={AGE_MIXES} onChange={(ageMix) => setDraft({ ...draft, ageMix })} />
          <Choice label="Gender mix" value={draft.genderMix} options={GENDER_MIXES} onChange={(genderMix) => setDraft({ ...draft, genderMix })} />
          <Field label="Event type">
            <input value={draft.eventType} list="event-type-suggestions" onChange={(event) => setDraft({ ...draft, eventType: event.target.value })} />
          </Field>
          <Field label="Notes">
            <input value={draft.notes} onChange={(event) => setDraft({ ...draft, notes: event.target.value })} />
          </Field>
        </fieldset>

        <fieldset className="diet-grid">
          <legend>Portion factors</legend>
          <p className="hint">Blank means 1.0. Protein uses the factor this group already had. The others follow the ingredient's food role.</p>
          <Factor label="Protein" value={draft.proteinFactor} onChange={(raw) => factor('proteinFactor', raw)} />
          <Factor label="Starch" value={draft.starchFactor} onChange={(raw) => factor('starchFactor', raw)} />
          <Factor label="Vegetable" value={draft.vegFactor} onChange={(raw) => factor('vegFactor', raw)} />
          <Factor label="Bread" value={draft.breadFactor} onChange={(raw) => factor('breadFactor', raw)} />
          <Factor label="Dessert" value={draft.dessertFactor} onChange={(raw) => factor('dessertFactor', raw)} />
          <Factor label="Drinks" value={draft.drinksFactor} onChange={(raw) => factor('drinksFactor', raw)} />
        </fieldset>

        <fieldset className="diet-grid">
          <legend>Drinks and taste</legend>
          <Choice label="Drink habits" value={draft.drinkHabits} options={DRINK_HABITS} onChange={(drinkHabits) => setDraft({ ...draft, drinkHabits })} />
          <Choice
            label="All-day drinks"
            value={yesNoValue(draft.allDayDrinks)}
            options={['Yes', 'No']}
            onChange={(label) => setDraft({ ...draft, allDayDrinks: yesNoStored(label) })}
          />
          <Choice label="Spice" value={draft.spiceTolerance} options={SPICE_LEVELS} onChange={(spiceTolerance) => setDraft({ ...draft, spiceTolerance })} />
          <Choice
            label="Kid-friendly"
            value={yesNoValue(draft.kidFriendly)}
            options={['Yes', 'No']}
            onChange={(label) => setDraft({ ...draft, kidFriendly: yesNoStored(label) })}
          />
          <Field label="Favorite meals">
            <textarea rows={2} value={draft.favoriteMeals} onChange={(event) => setDraft({ ...draft, favoriteMeals: event.target.value })} />
          </Field>
          <Field label="Things to avoid">
            <textarea rows={2} value={draft.thingsToAvoid} onChange={(event) => setDraft({ ...draft, thingsToAvoid: event.target.value })} />
          </Field>
        </fieldset>

        <fieldset className="diet-grid">
          <legend>Service defaults</legend>
          <Choice label="Service style" value={draft.serviceStyle} options={SERVICE_STYLES} onChange={(serviceStyle) => setDraft({ ...draft, serviceStyle })} />
          <TimeField label="Breakfast" value={draft.breakfastTime} placeholder="8:00 AM" onChange={(breakfastTime) => setDraft({ ...draft, breakfastTime })} />
          <TimeField label="Lunch" value={draft.lunchTime} placeholder="12:00 PM" onChange={(lunchTime) => setDraft({ ...draft, lunchTime })} />
          <TimeField label="Dinner" value={draft.dinnerTime} placeholder="6:00 PM" onChange={(dinnerTime) => setDraft({ ...draft, dinnerTime })} />
          <TimeField label="Snack" value={draft.snackTime} placeholder="3:00 PM" onChange={(snackTime) => setDraft({ ...draft, snackTime })} />
        </fieldset>

        <fieldset className="stack">
          <legend>Debrief</legend>
          <Field label="Leftovers and what came back">
            <textarea rows={3} value={draft.leftoverNotes} onChange={(event) => setDraft({ ...draft, leftoverNotes: event.target.value })} />
          </Field>
          <Field label="Suggested portion adjustments">
            <textarea rows={3} value={draft.portionAdjustments} onChange={(event) => setDraft({ ...draft, portionAdjustments: event.target.value })} />
          </Field>
        </fieldset>

        <div className="row-actions">
          {kitchen.canEdit ? (
            <button className="btn primary" type="submit" disabled={busy}>
              {busy ? 'Saving…' : 'Save group'}
            </button>
          ) : null}
          <a className="btn quiet" href={href('/groups')}>
            Back
          </a>
          {kitchen.canEdit && !isNew ? <ConfirmButton label="Delete" question="Delete this group profile? Retreats stay." onConfirm={remove} disabled={busy} /> : null}
        </div>
      </form>

      {!isNew ? (
        <section className="stack">
          <div className="section-head">
            <h2>Past retreats</h2>
            <CloneLastYearButton profileId={draft.id} />
          </div>
          {draft.portionAdjustments ? <p className="hint">Next time: {draft.portionAdjustments}</p> : null}
          {history.length === 0 ? (
            <p className="hint">No retreats use this profile yet. Pick it on a retreat to start the history.</p>
          ) : (
            <ul className="plain-list">
              {history.map((retreat) => {
                const names = retreatMenuNames(retreat.id, kitchen.data.retreatMeals, kitchen.data.retreatMealItems, kitchen.data.recipes);
                return (
                  <li key={retreat.id}>
                    <a href={href(`/retreats/${retreat.id}`)}>
                      <strong>{retreat.name}</strong>
                      <span>
                        {formatDateRange(retreat.startDate, retreat.endDate)} · {retreatHeadcount(retreat)} to feed
                        {names.length > 0 ? ` · ${names.slice(0, 4).join(', ')}` : ''}
                      </span>
                    </a>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      ) : null}
      <datalist id="event-type-suggestions">
        <option value="Retreat" />
        <option value="Camp" />
        <option value="Youth camp" />
        <option value="Conference" />
        <option value="Family" />
      </datalist>
    </Page>
  );
}

function Choice({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: readonly string[];
  onChange: (next: string) => void;
}) {
  const extra = value && !options.includes(value) ? [value] : [];
  return (
    <Field label={label}>
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">Not set</option>
        {extra.map((item) => (
          <option key={item}>{item}</option>
        ))}
        {options.map((item) => (
          <option key={item}>{item}</option>
        ))}
      </select>
    </Field>
  );
}

function Factor({ label, value, onChange }: { label: string; value: number; onChange: (raw: string) => void }) {
  return (
    <Field label={label}>
      <input inputMode="decimal" placeholder="1.0" value={factorField(value)} onChange={(event) => onChange(event.target.value)} />
    </Field>
  );
}

function TimeField({
  label,
  value,
  placeholder,
  onChange,
}: {
  label: string;
  value: string;
  placeholder: string;
  onChange: (next: string) => void;
}) {
  return (
    <Field label={label}>
      <input value={value} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} />
    </Field>
  );
}

export function CloneLastYearButton({
  profileId,
  draft,
  label = "Clone last year's menu",
}: {
  profileId: string;
  draft?: Retreat;
  label?: string;
}) {
  const kitchen = useKitchen();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const past = lastYearsRetreat(kitchen.data.retreats, profileId, draft?.id ?? '');
  if (!kitchen.canEdit || !profileId || !past) return null;

  async function clone() {
    if (!past) return;
    setBusy(true);
    setError(null);
    try {
      const plan = planLastYearClone({
        source: past,
        meals: kitchen.data.retreatMeals,
        items: kitchen.data.retreatMealItems,
        profileId,
        name: draft?.name,
        startDate: draft?.startDate,
        endDate: draft?.endDate,
        season: draft?.season,
        year: draft?.year,
        guestCount: draft?.guestCount,
        staffCount: draft?.staffCount,
        id: draft?.id,
      });
      const already = kitchen.data.retreatMeals.some((meal) => meal.retreatId === plan.retreat.id);
      if (already) {
        setError('This retreat already has meals. Open it and edit those, or clone from the group page.');
        setBusy(false);
        return;
      }
      await kitchen.cloneRetreat(plan);
      window.location.hash = `/retreats/${plan.retreat.id}`;
    } catch (caught) {
      setError(errorText(caught));
      setBusy(false);
    }
  }

  return (
    <span className="clone-last">
      <button type="button" className="btn small" disabled={busy} onClick={() => void clone()}>
        {busy ? 'Cloning…' : label}
      </button>
      {error ? <Notice tone="bad">{error}</Notice> : null}
    </span>
  );
}

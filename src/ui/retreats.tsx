/** Retreat list, filters, and the form for a new retreat. The menu grid lives on the retreat page. */

import { useState } from 'react';
import { SEASONS } from '../domain/catalog';
import { formatDateRange, suggestSeasonYear } from '../domain/dates';
import { compareRetreats, isArchived } from '../domain/archive';
import { blankRetreat } from '../domain/drafts';
import { menuLabel } from '../domain/home';
import type { Retreat } from '../domain/models';
import { retreatHeadcount } from '../domain/scaling';
import { validateRetreat } from '../domain/validate';
import { href } from './router';
import { useKitchen } from './kitchen';
import { Drawer, MountainCard } from './drawer';
import { createId } from '../data/ids';
import { Empty, errorText, Field, Notice, onSubmit, Page, PageHead, SearchField } from './widgets';

export function RetreatList() {
  const { data, canEdit } = useKitchen();
  const [query, setQuery] = useState('');
  const [season, setSeason] = useState('All');
  const [year, setYear] = useState('All');
  const [openId, setOpenId] = useState<string | null>(null);
  const years = [...new Set(data.retreats.map((retreat) => retreat.year).filter(Boolean))].sort();
  const needle = query.trim().toLowerCase();
  const items = [...data.retreats]
    .filter((retreat) => (season === 'All' ? true : retreat.season === season))
    .filter((retreat) => (year === 'All' ? true : retreat.year === year))
    .filter((retreat) => !needle || retreat.name.toLowerCase().includes(needle))
    .sort(compareRetreats);
  const groups: { label: string; items: typeof items }[] = [];
  for (const retreat of items) {
    const label = retreat.year || retreat.season ? `${retreat.season || 'Season'} ${retreat.year}`.trim() : 'Dates not set';
    const last = groups.at(-1);
    if (last?.label === label) last.items.push(retreat);
    else groups.push({ label, items: [retreat] });
  }

  return (
    <Page>
      <PageHead title="Retreats" lede="Guest count and staff count stay separate. Dietary counts are part of the guest total, not a deduction.">
        {canEdit ? (
          <a className="btn primary" href={href('/retreats/new')}>
            New retreat
          </a>
        ) : null}
      </PageHead>
      <div className="browse">
        <aside className="filters card pad">
          <SearchField value={query} onChange={setQuery} placeholder="Search retreats" />
          <Field label="Season">
            <select aria-label="Season" value={season} onChange={(event) => setSeason(event.target.value)}>
              <option>All</option>
              {SEASONS.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </Field>
          <Field label="Year">
            <select aria-label="Year" value={year} onChange={(event) => setYear(event.target.value)}>
              <option>All</option>
              {years.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </Field>
        </aside>
        {items.length === 0 ? (
          <Empty>
            <p>{data.retreats.length === 0 ? 'No retreats yet.' : 'Nothing matches that filter.'}</p>
          </Empty>
        ) : (
          <div className="stack">
            {groups.map((group) => (
              <section key={group.label} className="stack">
                <h2>{group.label}</h2>
                <div className="card-grid">
                  {group.items.map((retreat, index) => (
                    <MountainCard
                      key={retreat.id}
                      name={retreat.name}
                      tone={index}
                      meta={`${formatDateRange(retreat.startDate, retreat.endDate)} · ${retreatHeadcount(retreat)} to feed`}
                      tags={[...(isArchived(retreat) ? ['Archived'] : []), menuLabel(retreat.id, data.retreatMeals)]}
                      onOpen={() => setOpenId(retreat.id)}
                    />
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>
      {openId ? (
        <RetreatDrawer id={openId} onClose={() => setOpenId(null)} />
      ) : null}
    </Page>
  );
}

function RetreatDrawer({ id, onClose }: { id: string; onClose: () => void }) {
  const { data } = useKitchen();
  const retreat = data.retreats.find((item) => item.id === id);
  if (!retreat) return null;
  return (
    <Drawer title={retreat.name} onClose={onClose}>
      <p>{formatDateRange(retreat.startDate, retreat.endDate)}</p>
      <p>
        {retreatHeadcount(retreat)} to feed · {menuLabel(retreat.id, data.retreatMeals)}
      </p>
      <div className="row-actions">
        <a className="btn primary" href={href(`/retreats/${retreat.id}`)}>
          Open retreat
        </a>
        <a className="btn" href={href(`/retreats/${retreat.id}/calendar`)}>
          Calendar
        </a>
      </div>
    </Drawer>
  );
}

export function NewRetreat() {
  const kitchen = useKitchen();
  const [draft, setDraft] = useState(blankRetreat);
  const [seasonTouched, setSeasonTouched] = useState(false);
  const [yearTouched, setYearTouched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function setStart(startDate: string) {
    const suggestion = suggestSeasonYear(startDate);
    setDraft({
      ...draft,
      startDate,
      season: suggestion && !seasonTouched ? suggestion.season : draft.season,
      year: suggestion && !yearTouched ? suggestion.year : draft.year,
    });
  }

  async function save() {
    const problem = validateRetreat(draft);
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await kitchen.saveRetreat(draft);
      window.location.hash = `/retreats/${draft.id}/edit`;
    } catch (caught) {
      setError(errorText(caught));
      setBusy(false);
    }
  }

  return (
    <Page narrow>
      <PageHead title="New retreat" lede="After this is saved you can place meals on the day-by-day grid." />
      <form className="stack" onSubmit={onSubmit(save)}>
        {error ? <Notice tone="bad">{error}</Notice> : null}
        <RetreatFields
          value={draft}
          onChange={setDraft}
          onStartDate={setStart}
          onSeason={() => setSeasonTouched(true)}
          onYear={() => setYearTouched(true)}
        />
        <div className="row-actions">
          {kitchen.canEdit ? (
            <button className="btn primary" type="submit" disabled={busy}>
              {busy ? 'Saving…' : 'Save and build the menu'}
            </button>
          ) : null}
          <a className="btn quiet" href={href('/retreats')}>
            Back
          </a>
        </div>
      </form>
    </Page>
  );
}

export function RetreatFields({
  value,
  onChange,
  onStartDate,
  onSeason,
  onYear,
}: {
  value: Retreat;
  onChange: (next: Retreat) => void;
  onStartDate?: (startDate: string) => void;
  onSeason?: () => void;
  onYear?: () => void;
}) {
  function count(
    key: 'guestCount' | 'staffCount' | 'gfCount' | 'dfCount' | 'nutFreeCount' | 'vegetarianCount' | 'veganCount' | 'otherDietaryCount' | 'gfDfCount',
    raw: string,
  ) {
    const parsed = raw === '' ? 0 : Number(raw);
    const safe = Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed) : 0;
    onChange({ ...value, [key]: safe });
  }

  return (
    <>
      <Field label="Name">
        <input value={value.name} onChange={(event) => onChange({ ...value, name: event.target.value })} required />
      </Field>
      <div className="form-grid">
        <Field label="Starts">
          <input type="date" value={value.startDate} onChange={(event) => (onStartDate ? onStartDate(event.target.value) : onChange({ ...value, startDate: event.target.value }))} required />
        </Field>
        <Field label="Ends">
          <input type="date" value={value.endDate} onChange={(event) => onChange({ ...value, endDate: event.target.value })} required />
        </Field>
        <Field label="Season">
          <select
            value={value.season}
            onChange={(event) => {
              onSeason?.();
              onChange({ ...value, season: event.target.value });
            }}
          >
            {SEASONS.map((season) => (
              <option key={season}>{season}</option>
            ))}
          </select>
        </Field>
        <Field label="Year" hint="Tied to the season, such as Spring 2027.">
          <input
            inputMode="numeric"
            value={value.year}
            onChange={(event) => {
              onYear?.();
              onChange({ ...value, year: event.target.value });
            }}
          />
        </Field>
        <Field label="Guests">
          <input type="number" min={0} step={1} value={value.guestCount} onChange={(event) => count('guestCount', event.target.value)} />
        </Field>
        <Field label="Staff">
          <input type="number" min={0} step={1} value={value.staffCount} onChange={(event) => count('staffCount', event.target.value)} />
        </Field>
      </div>
      <fieldset className="diet-grid">
        <legend>Dietary counts</legend>
        <p className="hint">These guests are already included in the guest count. Cook the full meal. Do not subtract them.</p>
        <Field label="Both gluten-free and dairy-free" hint="Already in the guest total. Counted on the gluten-free line and the dairy-free line, once each.">
          <input type="number" min={0} step={1} value={value.gfDfCount} onChange={(event) => count('gfDfCount', event.target.value)} />
        </Field>
        <Field label="Gluten-free" hint="Not including people who are also dairy-free.">
          <input type="number" min={0} step={1} value={value.gfCount} onChange={(event) => count('gfCount', event.target.value)} />
        </Field>
        <Field label="Dairy-free">
          <input type="number" min={0} step={1} value={value.dfCount} onChange={(event) => count('dfCount', event.target.value)} />
        </Field>
        <Field label="Nut-free">
          <input type="number" min={0} step={1} value={value.nutFreeCount} onChange={(event) => count('nutFreeCount', event.target.value)} />
        </Field>
        <Field label="Vegetarian">
          <input type="number" min={0} step={1} value={value.vegetarianCount} onChange={(event) => count('vegetarianCount', event.target.value)} />
        </Field>
        <Field label="Vegan">
          <input type="number" min={0} step={1} value={value.veganCount} onChange={(event) => count('veganCount', event.target.value)} />
        </Field>
        <Field label="Other count">
          <input type="number" min={0} step={1} value={value.otherDietaryCount} onChange={(event) => count('otherDietaryCount', event.target.value)} />
        </Field>
        <Field label="Other label">
          <input value={value.otherDietaryLabel} onChange={(event) => onChange({ ...value, otherDietaryLabel: event.target.value })} />
        </Field>
      </fieldset>
      <GroupPicker value={value} onChange={onChange} />
      <Field label="Notes">
        <textarea rows={3} value={value.notes} onChange={(event) => onChange({ ...value, notes: event.target.value })} />
      </Field>
    </>
  );
}

function GroupPicker({ value, onChange }: { value: Retreat; onChange: (next: Retreat) => void }) {
  const kitchen = useKitchen();
  const [name, setName] = useState('');
  const [factor, setFactor] = useState('1');
  const [error, setError] = useState<string | null>(null);
  const profile = kitchen.data.groupProfiles.find((item) => item.id === value.groupProfileId);

  async function saveProfile() {
    const proteinFactor = Number(factor);
    if (!name.trim() || !Number.isFinite(proteinFactor) || proteinFactor <= 0) {
      setError('Name the group and give a protein factor above zero. 1.25 means 25 percent more protein.');
      return;
    }
    const id = createId('grp');
    setError(null);
    try {
      await kitchen.saveGroupProfile({ id, name: name.trim(), proteinFactor, notes: '' });
      onChange({ ...value, groupProfileId: id });
      setName('');
    } catch (caught) {
      setError(errorText(caught));
    }
  }

  return (
    <fieldset className="stack">
      <legend>Group profile</legend>
      <p className="hint">Protein dishes for this group are scaled by the factor. 1 leaves them unchanged. 1.25 cooks 25 percent more protein.</p>
      {error ? <Notice tone="bad">{error}</Notice> : null}
      <Field label="Saved group">
        <select value={value.groupProfileId} onChange={(event) => onChange({ ...value, groupProfileId: event.target.value })}>
          <option value="">No extra protein</option>
          {kitchen.data.groupProfiles.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name} · {item.proteinFactor}× protein
            </option>
          ))}
        </select>
      </Field>
      {profile ? <p className="hint">{profile.notes || `${profile.name} uses ${profile.proteinFactor}× protein.`}</p> : null}
      {kitchen.canEdit ? (
        <div className="form-grid">
          <Field label="New group name">
            <input value={name} onChange={(event) => setName(event.target.value)} />
          </Field>
          <Field label="Protein factor">
            <input inputMode="decimal" value={factor} onChange={(event) => setFactor(event.target.value)} />
          </Field>
          <button type="button" className="btn small" onClick={() => void saveProfile()}>
            Save group
          </button>
        </div>
      ) : null}
    </fieldset>
  );
}

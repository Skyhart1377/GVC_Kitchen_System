/** Retreat list, filters, and the form for a new retreat. The menu grid lives on the retreat page. */

import { useState } from 'react';
import { LEGACY_SEASONS, SEASONS } from '../domain/catalog';
import { formatDateRange, yearChoices } from '../domain/dates';
import { compareRetreats, isArchived } from '../domain/archive';
import { blankRetreat } from '../domain/drafts';
import { menuLabel } from '../domain/home';
import type { Retreat } from '../domain/models';
import { dietaryChips, retreatHeadcount } from '../domain/scaling';
import { validateRetreat } from '../domain/validate';
import { yesNoStored, yesNoValue } from '../domain/groups';
import { allDayDrinksLabel } from '../domain/calendar';
import { href } from './router';
import { useKitchen } from './kitchen';
import { usePageQuery } from './search';
import { dietTone, QuickDrawer, SmallTile, TileGrid } from './tiles';
import { CloneLastYearButton } from './groups';
import { byName, Empty, errorText, Field, Notice, onSubmit, Page, PageHead } from './widgets';

export function RetreatList() {
  const { data, canEdit } = useKitchen();
  const query = usePageQuery();
  const [season, setSeason] = useState('All');
  const [year, setYear] = useState('All');
  const [detailsId, setDetailsId] = useState<string | null>(null);
  const years = [...new Set(data.retreats.map((retreat) => retreat.year).filter(Boolean))].sort();
  const needle = query.trim().toLowerCase();
  const items = [...data.retreats]
    .filter((retreat) => (season === 'All' ? true : retreat.season === season))
    .filter((retreat) => (year === 'All' ? true : retreat.year === year))
    .filter((retreat) => !needle || retreat.name.toLowerCase().includes(needle))
    .sort(compareRetreats);
  const details = data.retreats.find((retreat) => retreat.id === detailsId) ?? null;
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
      <div className="toolbar">
        <select aria-label="Season" value={season} onChange={(event) => setSeason(event.target.value)}>
          <option>All</option>
          {SEASONS.map((item) => (
            <option key={item}>{item}</option>
          ))}
          {data.retreats.some((retreat) => retreat.season === 'Winter') ? <option>Winter</option> : null}
        </select>
        <select aria-label="Year" value={year} onChange={(event) => setYear(event.target.value)}>
          <option>All</option>
          {years.map((item) => (
            <option key={item}>{item}</option>
          ))}
        </select>
      </div>
      {items.length === 0 ? (
        <Empty>
          <p>{data.retreats.length === 0 ? 'No retreats yet.' : 'Nothing matches that filter.'}</p>
        </Empty>
      ) : (
        <>
        {groups.map((group) => (
          <section key={group.label} className="stack">
            <h2>{group.label}</h2>
            <TileGrid>
              {group.items.map((retreat) => (
                <SmallTile
                  key={retreat.id}
                  href={href(`/retreats/${retreat.id}`)}
                  name={isArchived(retreat) ? `${retreat.name} · Archived` : retreat.name}
                  tags={[
                    { text: formatDateRange(retreat.startDate, retreat.endDate) },
                    { text: `${retreatHeadcount(retreat)} to feed` },
                  ]}
                  onDetails={() => setDetailsId(retreat.id)}
                />
              ))}
            </TileGrid>
          </section>
        ))}
        </>
      )}
      {details ? (
        <QuickDrawer title={details.name} onClose={() => setDetailsId(null)}>
          <p>{formatDateRange(details.startDate, details.endDate)}</p>
          <p>
            {details.season} {details.year}
            {details.eventType ? ` · ${details.eventType}` : ''}
          </p>
          <p>
            {retreatHeadcount(details)} to feed · {menuLabel(details.id, data.retreatMeals)}
          </p>
          <p>All-day drinks: {allDayDrinksLabel(details.allDayDrinks)}</p>
          {dietaryChips(details).length > 0 ? (
            <p className="chips">
              {dietaryChips(details).map((chip) => (
                <span key={chip.label} className={`chip ${dietTone(chip.label)}`}>
                  {chip.count} {chip.label}
                </span>
              ))}
            </p>
          ) : (
            <p className="hint">No dietary needs</p>
          )}
          <a className="btn primary" href={href(`/retreats/${details.id}`)}>
            Open retreat
          </a>
        </QuickDrawer>
      ) : null}
    </Page>
  );
}

export function NewRetreat() {
  const kitchen = useKitchen();
  const [draft, setDraft] = useState(blankRetreat);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function setStart(startDate: string) {
    // Season and year stay manual. Changing the start date does not guess them.
    setDraft({ ...draft, startDate });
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
        <RetreatFields value={draft} onChange={setDraft} onStartDate={setStart} />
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
  function count(key: CountKey, raw: string) {
    const parsed = raw === '' ? 0 : Number(raw);
    const safe = Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed) : 0;
    onChange({ ...value, [key]: safe });
  }

  const { data } = useKitchen();

  function chooseProfile(profileId: string) {
    const profile = data.groupProfiles.find((item) => item.id === profileId);
    if (!profile) {
      onChange({ ...value, groupProfileId: '' });
      return;
    }
    onChange({
      ...value,
      groupProfileId: profileId,
      eventType: value.eventType || profile.eventType,
      allDayDrinks: value.allDayDrinks || profile.allDayDrinks,
      breakfastTime: value.breakfastTime || profile.breakfastTime,
      lunchTime: value.lunchTime || profile.lunchTime,
      dinnerTime: value.dinnerTime || profile.dinnerTime,
      snackTime: value.snackTime || profile.snackTime,
    });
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
            <option value="">Choose…</option>
            {SEASONS.map((season) => (
              <option key={season}>{season}</option>
            ))}
            {(LEGACY_SEASONS as readonly string[]).includes(value.season) ? <option>{value.season}</option> : null}
          </select>
        </Field>
        <Field label="Year">
          <select
            value={value.year}
            onChange={(event) => {
              onYear?.();
              onChange({ ...value, year: event.target.value });
            }}
          >
            <option value="">Choose…</option>
            {yearChoices(new Date(), value.year ? [value.year] : []).map((year) => (
              <option key={year}>{year}</option>
            ))}
          </select>
        </Field>
        <Field label="Guests">
          <input type="number" min={0} step={1} value={value.guestCount} onChange={(event) => count('guestCount', event.target.value)} />
        </Field>
        <Field label="Staff">
          <input type="number" min={0} step={1} value={value.staffCount} onChange={(event) => count('staffCount', event.target.value)} />
        </Field>
        <Field label="Adults">
          <input type="number" min={0} step={1} value={value.adultCount || ''} placeholder={String(value.guestCount || 0)} onChange={(event) => count('adultCount', event.target.value)} />
        </Field>
        <Field label="Youth">
          <input type="number" min={0} step={1} value={value.youthCount || ''} onChange={(event) => count('youthCount', event.target.value)} />
        </Field>
      </div>
      <fieldset className="diet-grid">
        <legend>Dietary counts</legend>
        <p className="hint">These guests are already included in the guest count. Cook the full meal. Do not subtract them.</p>
        <Field label="Gluten + Dairy Free">
          <input type="number" min={0} step={1} value={value.gfDfCount} onChange={(event) => count('gfDfCount', event.target.value)} />
        </Field>
        <Field label="Gluten Free">
          <input type="number" min={0} step={1} value={value.gfCount} onChange={(event) => count('gfCount', event.target.value)} />
        </Field>
        <Field label="Dairy Free">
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
        <Field label="Other note">
          <input value={value.otherDietaryLabel} placeholder="Peanut allergy" onChange={(event) => onChange({ ...value, otherDietaryLabel: event.target.value })} />
        </Field>
      </fieldset>
      <fieldset className="diet-grid">
        <legend>Service and staff</legend>
        <Field label="Group profile">
          <select value={value.groupProfileId} onChange={(event) => chooseProfile(event.target.value)}>
            <option value="">None</option>
            {byName(data.groupProfiles).map((profile) => (
              <option key={profile.id} value={profile.id}>
                {profile.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Event type">
          <input value={value.eventType} list="event-type-suggestions" onChange={(event) => onChange({ ...value, eventType: event.target.value })} />
        </Field>
        <Field label="All-day drinks">
          <select value={yesNoValue(value.allDayDrinks)} onChange={(event) => onChange({ ...value, allDayDrinks: yesNoStored(event.target.value) })}>
            <option value="">Not set</option>
            <option>Yes</option>
            <option>No</option>
          </select>
        </Field>
        <Field label="Breakfast time">
          <input value={value.breakfastTime} placeholder="8:00 AM" onChange={(event) => onChange({ ...value, breakfastTime: event.target.value })} />
        </Field>
        <Field label="Lunch time">
          <input value={value.lunchTime} placeholder="12:00 PM" onChange={(event) => onChange({ ...value, lunchTime: event.target.value })} />
        </Field>
        <Field label="Dinner time">
          <input value={value.dinnerTime} placeholder="6:00 PM" onChange={(event) => onChange({ ...value, dinnerTime: event.target.value })} />
        </Field>
        <Field label="Snack time">
          <input value={value.snackTime} placeholder="3:00 PM" onChange={(event) => onChange({ ...value, snackTime: event.target.value })} />
        </Field>
        <Field label="Volunteers">
          <input type="number" min={0} step={1} value={value.volunteerCount || ''} onChange={(event) => count('volunteerCount', event.target.value)} />
        </Field>
        <Field label="Bridge students">
          <input type="number" min={0} step={1} value={value.bridgeStudentCount || ''} onChange={(event) => count('bridgeStudentCount', event.target.value)} />
        </Field>
        <Field label="Summer staff">
          <input type="number" min={0} step={1} value={value.summerStaffCount || ''} onChange={(event) => count('summerStaffCount', event.target.value)} />
        </Field>
        <Field label="Full-time staff">
          <input type="number" min={0} step={1} value={value.fullTimeStaffCount || ''} onChange={(event) => count('fullTimeStaffCount', event.target.value)} />
        </Field>
        <Field label="Full-timer kids">
          <input type="number" min={0} step={1} value={value.fullTimerKidsCount || ''} onChange={(event) => count('fullTimerKidsCount', event.target.value)} />
        </Field>
      </fieldset>
      {value.groupProfileId ? <CloneLastYearButton profileId={value.groupProfileId} draft={value} /> : null}
      <Field label="Notes">
        <textarea rows={3} value={value.notes} onChange={(event) => onChange({ ...value, notes: event.target.value })} />
      </Field>
      <datalist id="event-type-suggestions">
        <option value="Retreat" />
        <option value="Camp" />
        <option value="Youth camp" />
        <option value="Conference" />
      </datalist>
    </>
  );
}

type CountKey =
  | 'guestCount'
  | 'staffCount'
  | 'gfCount'
  | 'dfCount'
  | 'nutFreeCount'
  | 'vegetarianCount'
  | 'veganCount'
  | 'otherDietaryCount'
  | 'gfDfCount'
  | 'adultCount'
  | 'youthCount'
  | 'volunteerCount'
  | 'bridgeStudentCount'
  | 'summerStaffCount'
  | 'fullTimeStaffCount'
  | 'fullTimerKidsCount';

/**
 * Oven fit for one meal.
 *
 * The kitchen has two double-stack convection ovens, four cavities.
 * Blodgett is for cooking. Montague is for proofing, overflow, and a second temperature.
 * Each rack is 4 slots wide. A rack is as tall as its tallest pan.
 * A cavity holds 60 height units: 5 sheet racks, 4 of the 2" racks, 3 of the 4" racks, or 2 of the 6" racks.
 */

export const PAN_TYPES = [
  'full-sheet',
  'half-sheet',
  'long-2',
  'short-2',
  'long-4',
  'short-4',
  'long-6',
] as const;

export type PanType = (typeof PAN_TYPES)[number];

export const PAN_LABELS: Record<PanType, string> = {
  'full-sheet': 'Full sheet',
  'half-sheet': 'Half sheet',
  'long-2': 'Long hotel 2"',
  'short-2': 'Short hotel 2"',
  'long-4': 'Long hotel 4"',
  'short-4': 'Short hotel 4"',
  'long-6': 'Long hotel 6"',
};

const PAN_SPEC: Record<PanType, { slots: number; units: number }> = {
  'full-sheet': { slots: 4, units: 12 },
  'half-sheet': { slots: 2, units: 12 },
  'long-2': { slots: 2, units: 15 },
  'short-2': { slots: 1, units: 15 },
  'long-4': { slots: 2, units: 20 },
  'short-4': { slots: 1, units: 20 },
  'long-6': { slots: 2, units: 30 },
};

export const CAVITY_UNITS = 60;
export const RACK_SLOTS = 4;

export const CAVITIES = [
  { id: 'blodgett-top', oven: 'Blodgett', label: 'Blodgett top' },
  { id: 'blodgett-bottom', oven: 'Blodgett', label: 'Blodgett bottom' },
  { id: 'montague-top', oven: 'Montague', label: 'Montague top' },
  { id: 'montague-bottom', oven: 'Montague', label: 'Montague bottom' },
] as const;

export function isPanType(value: string): value is PanType {
  return (PAN_TYPES as readonly string[]).includes(value);
}

/** Pans needed when the tested batch is scaled to this headcount. Rounded up. */
export function pansNeeded(input: { pansPerBatch: number; servings: number; headcount: number }): number {
  if (input.pansPerBatch <= 0 || input.servings <= 0 || input.headcount <= 0) return 0;
  return Math.ceil((input.pansPerBatch * input.headcount) / input.servings);
}

export interface OvenDish {
  name: string;
  panType: string;
  pansPerBatch: number;
  servings: number;
  /** People this dish is cooked for. The main meal uses the full headcount. A dietary swap uses that count. */
  people: number;
  ovenTemp: number;
  ovenFan: string;
  /** Blank or Blodgett stays in the cavity planner. Other methods are noted and skipped. */
  ovenType?: string;
}

interface FlatPan {
  name: string;
  units: number;
  slots: number;
}

interface Rack {
  slotsUsed: number;
  units: number;
  labels: string[];
}

export interface CavityPlan {
  id: string;
  label: string;
  oven: string;
  setting: string;
  summary: string;
}

export interface OvenPlan {
  fits: boolean;
  usesMontague: boolean;
  warnings: string[];
  cavities: CavityPlan[];
}

interface HeatGroup {
  setting: string;
  proof: boolean;
  preferMontague: boolean;
  pans: FlatPan[];
}

/** These are real cooking methods, but they are not one of the four convection cavities. */
const SKIP_CAVITY = new Set(['none', 'griddle', 'griddle/stovetop', 'stovetop', 'combi', 'alto-shaam', 'alto shaam']);

export function normalOvenType(value: string): string {
  return value.trim().toLowerCase();
}

export const OVEN_TYPE_OPTIONS = [
  ['', 'Not set'],
  ['Blodgett', 'Blodgett'],
  ['Montague', 'Montague'],
  ['combi', 'Combi'],
  ['Alto-Shaam', 'Alto-Shaam'],
  ['griddle/stovetop', 'Griddle / stovetop'],
  ['none', 'None'],
] as const;

export function usesCavityOven(ovenType: string): boolean {
  const normal = normalOvenType(ovenType);
  return normal === '' || !SKIP_CAVITY.has(normal);
}

function settingOf(temp: number, fan: string): { setting: string; proof: boolean } {
  const proof = fan === 'proof';
  const fanLabel = fan === 'high' ? 'high fan' : fan === 'low' ? 'low fan' : fan === 'proof' ? 'proof' : 'fan not set';
  const tempLabel = temp > 0 ? `${temp}°F` : 'temperature not set';
  return { setting: proof ? 'Proof' : `${tempLabel}, ${fanLabel}`, proof };
}

function expand(dishes: readonly OvenDish[]): HeatGroup[] {
  const groups = new Map<string, HeatGroup>();
  for (const dish of dishes) {
    if (!isPanType(dish.panType) || !usesCavityOven(dish.ovenType ?? '')) continue;
    const count = pansNeeded({ pansPerBatch: dish.pansPerBatch, servings: dish.servings, headcount: dish.people });
    if (count <= 0) continue;
    const spec = PAN_SPEC[dish.panType];
    const { setting, proof } = settingOf(dish.ovenTemp, dish.ovenFan);
    const preferMontague = proof || normalOvenType(dish.ovenType ?? '') === 'montague';
    const key = `${preferMontague ? 'montague' : 'heat'}|${setting}`;
    const group = groups.get(key) ?? { setting, proof, preferMontague, pans: [] };
    for (let index = 0; index < count; index += 1) {
      group.pans.push({ name: `${dish.name} (${PAN_LABELS[dish.panType]})`, units: spec.units, slots: spec.slots });
    }
    groups.set(key, group);
  }
  return [...groups.values()];
}

function packOneCavity(pans: readonly FlatPan[]): { racks: Rack[]; leftover: FlatPan[] } {
  const racks: Rack[] = [];
  const leftover: FlatPan[] = [];
  const sorted = [...pans].sort((a, b) => b.units - a.units || b.slots - a.slots || a.name.localeCompare(b.name));
  for (const pan of sorted) {
    let placed = false;
    for (const rack of racks) {
      if (rack.slotsUsed + pan.slots > RACK_SLOTS) continue;
      const nextUnits = Math.max(rack.units, pan.units);
      const others = racks.reduce((sum, item) => sum + (item === rack ? 0 : item.units), 0);
      if (others + nextUnits > CAVITY_UNITS) continue;
      rack.slotsUsed += pan.slots;
      rack.units = nextUnits;
      rack.labels.push(pan.name);
      placed = true;
      break;
    }
    if (placed) continue;
    const used = racks.reduce((sum, rack) => sum + rack.units, 0);
    if (pan.slots <= RACK_SLOTS && used + pan.units <= CAVITY_UNITS) {
      racks.push({ slotsUsed: pan.slots, units: pan.units, labels: [pan.name] });
    } else {
      leftover.push(pan);
    }
  }
  return { racks, leftover };
}

function packAll(pans: readonly FlatPan[], cavityLimit: number): { packed: Rack[][]; leftover: FlatPan[] } {
  let remaining = [...pans];
  const packed: Rack[][] = [];
  while (remaining.length > 0 && packed.length < cavityLimit) {
    const result = packOneCavity(remaining);
    if (result.racks.length === 0) break;
    packed.push(result.racks);
    remaining = result.leftover;
  }
  return { packed, leftover: remaining };
}

function summarize(racks: readonly Rack[]): string {
  const counts = new Map<string, number>();
  for (const rack of racks) {
    for (const label of rack.labels) counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  return [...counts.entries()].map(([label, count]) => `${count} × ${label}`).join('; ');
}

/**
 * Pack one meal. Different temperatures never share a cavity.
 * Proofing prefers the Montague. Cooking fills the Blodgett first.
 */
export function planOvens(dishes: readonly OvenDish[]): OvenPlan {
  const groups = expand(dishes);
  if (groups.length === 0) {
    return { fits: true, usesMontague: false, warnings: [], cavities: [] };
  }
  const heat = groups.filter((group) => !group.preferMontague).sort((a, b) => b.pans.length - a.pans.length);
  const proof = groups.filter((group) => group.preferMontague);
  const remaining = [...CAVITIES];
  const cavities: CavityPlan[] = [];
  let leftoverPans = 0;
  let proofOnBlodgett = false;
  let heatOnMontague = false;

  const take = (preferMontague: boolean) => {
    if (preferMontague) {
      const index = remaining.findIndex((cavity) => cavity.oven === 'Montague');
      if (index >= 0) return remaining.splice(index, 1)[0];
    }
    return remaining.shift();
  };

  const assign = (group: HeatGroup, preferMontague: boolean) => {
    const { packed, leftover } = packAll(group.pans, remaining.length);
    leftoverPans += leftover.length;
    for (const racks of packed) {
      const cavity = take(preferMontague);
      if (!cavity) {
        leftoverPans += racks.reduce((sum, rack) => sum + rack.labels.length, 0);
        continue;
      }
      if (group.proof && cavity.oven === 'Blodgett') proofOnBlodgett = true;
      if (!group.preferMontague && cavity.oven === 'Montague') heatOnMontague = true;
      cavities.push({
        id: cavity.id,
        label: cavity.label,
        oven: cavity.oven,
        setting: group.setting,
        summary: summarize(racks),
      });
    }
  };

  for (const group of heat) assign(group, false);
  for (const group of proof) assign(group, true);

  const warnings: string[] = [];
  if (heat.length > 1) {
    warnings.push(`This meal uses ${heat.length} oven settings. Each setting needs its own cavity.`);
  }
  if (heatOnMontague) warnings.push('The Blodgett is full, so part of the cooking moves to the Montague.');
  if (proof.some((group) => group.proof) && !proofOnBlodgett) warnings.push('Proofing is planned on the Montague.');
  if (proofOnBlodgett) warnings.push('The Montague is full, so proofing is on the Blodgett.');
  if (leftoverPans > 0) {
    warnings.push(`This meal does not fit in the four cavities. ${leftoverPans} pan${leftoverPans === 1 ? '' : 's'} still need a home.`);
  }
  return {
    fits: leftoverPans === 0,
    usesMontague: cavities.some((cavity) => cavity.oven === 'Montague'),
    warnings,
    cavities,
  };
}

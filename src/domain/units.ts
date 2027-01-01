/**
 * Turns scaled amounts into kitchen-sized units.
 * 48 tbsp becomes 3 cups. This file is also the place for later
 * high-altitude baking adjustments (8,300 ft) and trim/yield loss —
 * every screen should call formatQuantity instead of doing its own math.
 *
 * Only units in a known family are converted. "each", "clove", and "can"
 * stay as they are. Pints are skipped on purpose: the kitchen reads
 * tablespoons, cups, quarts, and gallons.
 */

interface Family {
  aliases: Record<string, string>;
  /** Smallest unit first. inBase = how many of the smallest unit this one holds. */
  units: { unit: string; inBase: number }[];
}

const FAMILIES: Family[] = [
  {
    aliases: {
      tsp: 'tsp',
      teaspoon: 'tsp',
      teaspoons: 'tsp',
      tbsp: 'tbsp',
      tablespoon: 'tbsp',
      tablespoons: 'tbsp',
      cup: 'cup',
      cups: 'cup',
      quart: 'qt',
      quarts: 'qt',
      qt: 'qt',
      gallon: 'gal',
      gallons: 'gal',
      gal: 'gal',
    },
    units: [
      { unit: 'tsp', inBase: 1 },
      { unit: 'tbsp', inBase: 3 },
      { unit: 'cup', inBase: 48 },
      { unit: 'qt', inBase: 192 },
      { unit: 'gal', inBase: 768 },
    ],
  },
  {
    aliases: {
      oz: 'oz',
      ounce: 'oz',
      ounces: 'oz',
      lb: 'lb',
      lbs: 'lb',
      pound: 'lb',
      pounds: 'lb',
    },
    units: [
      { unit: 'oz', inBase: 1 },
      { unit: 'lb', inBase: 16 },
    ],
  },
  {
    aliases: {
      g: 'g',
      gram: 'g',
      grams: 'g',
      kg: 'kg',
      kilogram: 'kg',
      kilograms: 'kg',
    },
    units: [
      { unit: 'g', inBase: 1 },
      { unit: 'kg', inBase: 1000 },
    ],
  },
];

export interface Quantity {
  amount: number;
  unit: string;
}

/** Turn one amount into another unit of the same family. Null means the units do not convert. */
export function convertAmount(amount: number, fromUnit: string, toUnit: string): number | null {
  if (!Number.isFinite(amount)) return null;
  const fromKey = fromUnit.trim().toLowerCase();
  const toKey = toUnit.trim().toLowerCase();
  if (!fromKey || !toKey) return fromKey === toKey ? amount : null;
  if (fromKey === toKey) return amount;
  const each = new Set(['each', 'ea', 'ea.', 'count']);
  if (each.has(fromKey) && each.has(toKey)) return amount;
  const from = findFamily(fromUnit);
  const to = findFamily(toUnit);
  if (!from || !to || from.family !== to.family) return null;
  const fromSpec = from.family.units.find((item) => item.unit === from.canonical);
  const toSpec = to.family.units.find((item) => item.unit === to.canonical);
  if (!fromSpec || !toSpec) return null;
  return (amount * fromSpec.inBase) / toSpec.inBase;
}

const PLAIN_UNITS = new Set([
  'each',
  'ea',
  'ea.',
  'count',
  'can',
  'cans',
  'clove',
  'cloves',
  'bunch',
  'bunches',
  'slice',
  'slices',
  'bag',
  'bags',
  'box',
  'boxes',
  'case',
  'cases',
  'dozen',
  'pinch',
  'dash',
  'package',
  'pkg',
  'loaf',
  'loaves',
  'head',
  'heads',
  'jar',
  'jars',
  'bottle',
  'bottles',
  'pan',
  'pans',
]);

/** True when the unit is a known kitchen word or a convertible family. */
export function isKnownKitchenUnit(unit: string): boolean {
  const key = unit.trim().toLowerCase();
  if (!key) return false;
  if (PLAIN_UNITS.has(key)) return true;
  return findFamily(unit) !== null;
}

function findFamily(unit: string): { family: Family; canonical: string } | null {
  const key = unit.trim().toLowerCase();
  for (const family of FAMILIES) {
    const canonical = family.aliases[key];
    if (canonical) return { family, canonical };
  }
  return null;
}

/**
 * Pick the largest unit that still comes out to at least 1.
 * 0.5 lb stays 8 oz. 48 tbsp (exactly 3 cups, and less than a quart) stays cups.
 */
export function tidyQuantity(amount: number, unit: string): Quantity {
  if (!Number.isFinite(amount)) return { amount, unit: unit.trim() };
  const found = findFamily(unit);
  if (!found) return { amount, unit: unit.trim() };

  const spec = found.family.units.find((item) => item.unit === found.canonical);
  if (!spec) return { amount, unit: found.canonical };

  const inBase = amount * spec.inBase;
  let chosen = found.family.units[0];
  if (!chosen) return { amount, unit: found.canonical };
  for (const candidate of found.family.units) {
    if (Math.abs(inBase) + 1e-9 >= candidate.inBase) chosen = candidate;
  }
  return { amount: inBase / chosen.inBase, unit: chosen.unit };
}

/**
 * A friendly display number. Everyday amounts stay at two decimals.
 * A very small amount keeps three significant figures so it does not show as 0.
 */
export function formatNumber(amount: number): string {
  if (!Number.isFinite(amount)) return '—';
  const abs = Math.abs(amount);
  if (abs < 1e-12) return '0';
  if (abs < 0.01) {
    const text = amount.toPrecision(3);
    if (/e/i.test(text)) return text;
    return text.replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '');
  }
  const rounded = Math.round(amount * 100) / 100;
  if (Object.is(rounded, -0) || Math.abs(rounded) < 1e-9) return '0';
  if (Math.abs(rounded - Math.round(rounded)) < 1e-9) return String(Math.round(rounded));
  return String(rounded);
}

/** "3 cups" reads better on a prep sheet than "3 cup". Abbreviations stay as they are. */
function displayUnit(amount: number, unit: string): string {
  if (unit === 'cup' && Math.abs(amount) > 1) return 'cups';
  return unit;
}

export function formatQuantity(amount: number, unit: string): string {
  if (!Number.isFinite(amount)) return '—';
  const tidy = tidyQuantity(amount, unit);
  const number = formatNumber(tidy.amount);
  if (!tidy.unit) return number;
  return `${number} ${displayUnit(tidy.amount, tidy.unit)}`;
}

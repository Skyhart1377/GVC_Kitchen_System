/**
 * Stable ids, generated in the browser. They are not row numbers, so sorting
 * or inserting a row in the sheet does not break recipe links.
 * Example: rec_m5k2p8ab12cd
 */

export function createId(prefix: string, now = Date.now(), random = Math.random()): string {
  const time = Math.max(0, Math.floor(now)).toString(36);
  const noise = Math.floor(random * 0x1000000)
    .toString(36)
    .padStart(4, '0');
  return `${prefix}_${time}${noise}`;
}

// What a city has to remember for the badges and the codex. `since` is the
// day it began to: an old save cannot know what happened before.
export const startingRecord = (day = 1) => ({ since: day, sold: 0, hungry: null });
export const isRecord = (record) => Number.isInteger(record?.since) && record.since >= 1
  && Number.isFinite(record.sold) && record.sold >= 0 && (record.hungry === null || Number.isInteger(record.hungry))
  && (record.gone === undefined || isCounts(record.gone));
const isCounts = (counts) => typeof counts === 'object' && counts !== null && !Array.isArray(counts)
  && Object.values(counts).every((count) => Number.isInteger(count) && count >= 0);

// `city.built` goes down when something is taken down: goals and "only one"
// count what stands. The codex counts what was ever built (#108), so what
// goes is written down here, in `gone`: order -> how many. A city that took
// nothing down, and any older save, has no `gone`.
export function takeOffBuilt(city, kind) {
  if (!(city.built[kind] > 0)) return; // never below nothing
  city.built[kind] -= 1;
  city.record.gone = { ...city.record.gone, [kind]: (city.record.gone?.[kind] ?? 0) + 1 };
}
// An undone demolition never happened (#129).
export function putBackBuilt(city, kind, count) {
  city.built[kind] += count;
  const { [kind]: gone = 0, ...others } = city.record.gone ?? {};
  const left = gone > count ? { ...others, [kind]: gone - count } : others;
  if (Object.keys(left).length) city.record.gone = left;
  else delete city.record.gone;
}
export const everBuilt = (city, kind) => (city.built[kind] ?? 0) + (city.record.gone?.[kind] ?? 0);

// Call once a day.
export function advanceRecord(city) {
  if (city.foodStock <= 0 && city.population > 0) city.record.hungry = city.gameDay;
}
// Days in a row without something, as far as anyone knows.
export const daysWithout = (city, last) => city.gameDay - Math.max(city.record.since, last ?? 0);

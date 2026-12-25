// What a city has to remember for the badges. `since` is the day it began
// to: an old save cannot know what happened before.
export const startingRecord = (day = 1) => ({ since: day, sold: 0, hungry: null });
export const isRecord = (record) => Number.isInteger(record?.since) && record.since >= 1
  && Number.isFinite(record.sold) && record.sold >= 0 && (record.hungry === null || Number.isInteger(record.hungry));

// Call once a day.
export function advanceRecord(city) {
  if (city.foodStock <= 0 && city.population > 0) city.record.hungry = city.gameDay;
}
// Days in a row without something, as far as anyone knows.
export const daysWithout = (city, last) => city.gameDay - Math.max(city.record.since, last ?? 0);

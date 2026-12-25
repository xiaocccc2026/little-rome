// Good harvests and droughts (#115). From the second year on the two harvest
// settlements of autumn may bring much more or much less than usual, and the
// signs are there a month ahead: time to fill the granary or buy wheat.
// Pure rules; the granary itself is settled in src/game-state.js.
import { roll } from './events.js';
import { dateOf } from './season.js';

export const SIGNS = 145; // the day of the year anyone can tell
export const HARVEST = [180, 240]; // and the days it comes in, two settlements
export const YIELD = Object.freeze({ dry: 0.3, good: 1.6 });
const FIRST_YEAR = 2;
const CHANCE = { dry: 0.35, good: 0.35 }; // the other years are like any other

export const startingHarvest = () => ({
  seed: null, // dice of its own
  kind: null, // 'dry' or 'good', from the first signs until the harvest is in
  day: null, // when it begins
  last: null, // the kind of the year before: never two droughts running
  report: null // for the next paper
});

const inWindow = (gameDay) => {
  const { yearDay } = dateOf(gameDay);
  return yearDay > HARVEST[0] && yearDay <= HARVEST[1];
};
// What the farms bring in now, 1 being the usual.
export const harvestFactor = ({ gameDay, stories: { harvest } }) => (harvest.kind && inWindow(gameDay) ? YIELD[harvest.kind] : 1);

// { kind, days }: how long until it begins, 0 while it lasts. null in a usual year.
export const harvestAhead = ({ events: { day }, stories: { harvest } }) =>
  harvest.kind && { kind: harvest.kind, days: Math.max(0, harvest.day - day) };

export function harvestDay(city) {
  const { events: { day, seed }, stories: { harvest } } = city;
  const { year, yearDay } = dateOf(day);
  if (yearDay === SIGNS && year >= FIRST_YEAR) {
    harvest.seed ??= seed ^ 0x1B873593;
    const luck = roll(harvest);
    const kind = luck < CHANCE.dry ? 'dry' : luck < CHANCE.dry + CHANCE.good ? 'good' : null;
    harvest.kind = kind === 'dry' && harvest.last === 'dry' ? 'good' : kind;
    harvest.last = harvest.kind;
    if (!harvest.kind) return [];
    harvest.day = day + HARVEST[0] - SIGNS;
    harvest.report = { key: `harvest_${harvest.kind}Soon` };
    return [{ type: 'story', what: `harvest_${harvest.kind}Soon`, days: HARVEST[0] - SIGNS }];
  }
  if (!harvest.kind) return [];
  if (yearDay === HARVEST[0]) return [{ type: 'story', what: `harvest_${harvest.kind}` }];
  // A day after the last settlement, whichever clock settles it.
  if (yearDay !== HARVEST[1] + 1) return [];
  const { kind } = harvest;
  Object.assign(harvest, { kind: null, day: null, report: { key: `harvest_${kind}Over` } });
  return [{ type: 'story', what: `harvest_${kind}Over` }];
}

const isKind = (kind) => kind === null || Object.hasOwn(YIELD, kind);
export const isHarvest = (harvest) => Boolean(harvest) && [harvest.seed, harvest.day].every((value) => value === null || Number.isInteger(value))
  && isKind(harvest.kind) && isKind(harvest.last) && (harvest.kind === null) === (harvest.day === null)
  && (harvest.report === null || typeof harvest.report?.key === 'string');

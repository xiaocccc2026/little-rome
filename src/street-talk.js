// What people in the streets say (#115): always something that is true right
// now, their own news first. Two neighbours talk of different things; the
// same person says the same for ten days. Pure; words `say_<topic>_<0|1>`.
import { childrenOf } from './families.js';
import { festivalOn, hasFirewood, isSmoking } from './events.js';
import { foodPerMonth, unemploymentRate } from './game-state.js';
import { GUESTS } from './guests.js';
import { harvestAhead } from './harvests.js';
import { TALKED_ABOUT, raidAhead } from './river-raids.js';
import { dateOf } from './season.js';
import { visitorsHere } from './visitors.js';

export const WAYS = 2;
const LATELY = 45;
const SAME_FOR = 10;
const SHORT = 2; // months of food that make people count

const OWN = {
  wedding: ({ stories: { families } }, index, day) => families.couples.some(({ a, b, day: wed }) => [a, b].includes(index) && day - wed < LATELY),
  baby: (city, index, day) => childrenOf(city, index).some(({ born }) => day - born < LATELY),
  job: (city, index, day, person) => person?.job.is === 'looking'
};
// The most pressing first.
const EVERYBODY = {
  fire: (city) => [...city.residences, ...city.buildings].some((item) => isSmoking(city, item)),
  hungry: (city) => city.foodStock <= 0,
  raidSoon: (city) => raidAhead(city) !== null,
  raidHeld: ({ stories: { river: { last } } }, day) => Boolean(last?.held) && day - last.day < TALKED_ABOUT,
  raidTook: ({ stories: { river: { last } } }, day) => last?.held === false && day - last.day < TALKED_ABOUT,
  drySoon: (city) => harvestAhead(city)?.kind === 'dry' && harvestAhead(city).days > 0,
  dry: (city) => harvestAhead(city)?.kind === 'dry' && harvestAhead(city).days === 0,
  goodSoon: (city) => harvestAhead(city)?.kind === 'good' && harvestAhead(city).days > 0,
  good: (city) => harvestAhead(city)?.kind === 'good' && harvestAhead(city).days === 0,
  food(city) {
    const { produced, eaten } = foodPerMonth(city);
    return city.foodStock > 0 && eaten > produced && city.foodStock < (eaten - produced) * SHORT;
  },
  festival: (city) => festivalOn(city) !== null,
  festivalSoon: ({ events: { card } }) => card?.type === 'festival',
  jobless: (city) => unemploymentRate(city) > 0.1,
  cold: (city) => dateOf(city.gameDay).season === 'winter' && !hasFirewood(city),
  warm: (city) => dateOf(city.gameDay).season === 'winter' && hasFirewood(city),
  guest: (city) => visitorsHere(city).some((id) => GUESTS.includes(id)),
  arch: ({ built }) => built.arch > 0,
  building: ({ projects }) => projects.some(({ kind }) => kind !== 'road')
};
const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
export const TOPICS = [...Object.keys(OWN), ...Object.keys(EVERYBODY), ...SEASONS];

// The key of what this person says today.
export function sayingOf(city, index, person) {
  const { day } = city.events;
  const spell = Math.floor(day / SAME_FOR);
  const way = (index + spell) % WAYS;
  const own = Object.keys(OWN).find((topic) => OWN[topic](city, index, day, person));
  if (own) return `say_${own}_${way}`;
  const topics = Object.keys(EVERYBODY).filter((topic) => EVERYBODY[topic](city, day));
  const all = [...topics, dateOf(city.gameDay).season];
  // One in three speaks of the most pressing thing.
  return `say_${all[index % 3 === 0 ? 0 : (index + spell) % all.length]}_${way}`;
}

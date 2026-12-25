// River bandits (#115). Once the city is worth it they come up the river, at
// most once a year, and the fishermen see them a month ahead. What stands
// in their way is counted with the rules of src/combat.js: walls, the guards
// at the gate, fire stations, the veteran, hired spears. They take a part of
// the money and the goods, never more than TAKES, and hurt nobody. Pure.
import { buildStructure, createCombat, launchInvasion, recruitLegion, resolveInvasion } from './combat.js';
import { roll } from './events.js';
import { hasWall } from './scenarios.js';
import { dateOf } from './season.js';
import { isServing } from './services.js';

export const SEEN = 71; // the day of the year the fishermen tell of them
export const ASKS = 101; // the card: between the feast of Vesta and the summer fires
export const CARD_DAYS = 11;
const FIRST_YEAR = 2;
const WORTH = 400; // people; before that there is nothing to take
const CHANCE = 0.6; // of a year, after the first time
export const TAKES = Object.freeze({ money: 0.12, most: 400, goods: 0.25 });
export const TALKED_ABOUT = 20; // days
const HIRED = 12;
const MOST_STATIONS = 3;
const LOOK = [-2, 16]; // where their boats stop
const SECONDS = 2; // a day, as in src/game-state.js

export const startingRiver = () => ({
  seed: null, // dice of its own
  day: null, // when they arrive
  seen: 0, // how often they came
  last: null, // { day, held } of the last time, for the talk in the streets
  report: null, // for the next paper
  news: null // and for the message of tomorrow
});

const strengthOf = ({ population }) => Math.min(220, 60 + Math.round(population / 12));
const stationsOf = (city) => city.buildings.filter((building) => building.kind === 'prefecture' && isServing(building)).length;
const infantryFor = (strength) => Math.ceil(strength / 3);

// How much of the bandits the city can stop, 0 to 1.
export function heldBack(city, hired = false) {
  const combat = createCombat({ funds: 1e6 });
  const fort = buildStructure(combat, 'fort');
  buildStructure(combat, 'barracks');
  if (hasWall(city)) ['gate', 'tower', 'tower', 'wall', 'wall', 'wall'].forEach((type) => buildStructure(combat, type));
  const infantry = (hasWall(city) ? 4 : 0) + Math.min(MOST_STATIONS, stationsOf(city)) * 6 + (hired ? HIRED : 0);
  const cavalry = city.visitors.met.veteran === undefined ? 0 : 1; // worth more than the others
  if (infantry + cavalry) recruitLegion(combat, { fortId: fort.id, infantry, cavalry });
  const wave = launchInvasion(combat, { infantry: infantryFor(strengthOf(city)) });
  const { defenseStrength } = resolveInvasion(combat, wave.id);
  return Math.min(1, Math.round(defenseStrength / wave.strength * 100) / 100); // as the card says it
}

// --- For the card in src/events.js

// Nobody is for hire when all of them are stopped anyway.
export const raidCosts = (city) => ({ ...(heldBack(city) < 1 ? { hire: 20 + Math.round(city.population * 0.05) } : {}), none: 0 });
// What the card says: how much is stopped as things stand.
export const raidFacts = (city) => {
  const percent = Math.round(heldBack(city) * 100);
  return { percent, better: Math.round(heldBack(city, true) * 100), words: percent === 100 ? 'raidSafe' : 'raid' };
};

export function answerRaid(city, answer) {
  const { stories: { river }, events: { day } } = city;
  const through = 1 - heldBack(city, answer === 'hire');
  const money = Math.round(Math.min(TAKES.most, Math.max(0, city.denarii) * TAKES.money) * through);
  let goods = 0;
  for (const good of Object.keys(city.stock)) {
    const taken = Math.floor(city.stock[good] * TAKES.goods * through);
    city.stock[good] -= taken;
    goods += taken;
  }
  city.denarii -= money;
  const held = money === 0 && goods === 0;
  const news = { key: held ? 'raid_held' : 'raid_took', money, goods };
  Object.assign(river, { day: null, seen: river.seen + 1, last: { day, held }, report: news, news });
}

// --- Day by day

// Days until they come, or null.
export const raidAhead = ({ events: { day }, stories: { river } }) => (river.day === null ? null : Math.max(0, river.day - day));

export function raidDay(city) {
  const { events, stories: { river } } = city;
  const { day } = events;
  const { year, yearDay } = dateOf(day);
  const news = [];
  if (river.news) { // answered since yesterday, by the player or by the clock
    const { key, ...facts } = river.news;
    river.news = null;
    news.push({ type: 'story', what: key === 'raid_took' && !facts.goods ? 'raid_tookMoney' : key, ...facts });
  }
  if (yearDay === SEEN && year >= FIRST_YEAR && city.population >= WORTH) {
    river.seed ??= events.seed ^ 0x6A09E667;
    if (roll(river) < CHANCE || river.seen === 0) {
      river.day = day + ASKS + CARD_DAYS - SEEN;
      river.report = { key: 'raid_soon' };
      news.push({ type: 'story', what: 'raid_soon', days: ASKS + CARD_DAYS - SEEN });
    }
  }
  if (river.day !== null && yearDay === ASKS) {
    if (events.card) river.day = null; // someone else is speaking: they row past
    else {
      events.card = { type: 'raid', x: LOOK[0], y: LOOK[1], until: day + CARD_DAYS };
      news.push({ type: 'card' });
    }
  }
  return news;
}

// How far down the river their boats are, 1 out of sight and 0 before the
// city; null when there are none. They leave faster than they come.
const LEAVE_DAYS = 5;
export function boatsAt({ gameDay, elapsedGameSeconds, stories: { river } }) {
  const now = Math.max(gameDay, elapsedGameSeconds / SECONDS + 1);
  if (river.day !== null) return river.day - now <= CARD_DAYS ? Math.max(0, (river.day - now) / CARD_DAYS) : null;
  const gone = river.last ? (now - river.last.day) / LEAVE_DAYS : 1;
  return gone < 1 ? Math.max(0, gone) : null;
}

const isDay = Number.isInteger;
export const isRiver = (river) => Boolean(river) && [river.seed, river.day].every((value) => value === null || isDay(value)) && isDay(river.seen)
  && (river.last === null || (isDay(river.last?.day) && typeof river.last.held === 'boolean'))
  && [river.report, river.news].every((news) => news === null || typeof news?.key === 'string');

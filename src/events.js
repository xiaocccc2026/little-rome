// Things that happen to the city (#44): festivals, winter, fire. Each asks
// one question on a card; the game never stops for it, and an unanswered
// card takes the free answer. Pure rules.
//
// The calendar keeps any two events 30 days apart:
//   card 11 days before each festival   days 19, 49, 89, 214, 274 of the year
//   firewood for the winter             day 244
//   a fire may break out                days 119-184 and 304-349, once each
//   someone asks for something          days 119-151, 181-184 and 304-349, once each,
//                                       30 days from any fire (#74, src/petitions.js)
//   bandits on the river                day 101, closed before the first fire (#115, src/river-raids.js)
import { ARRIVALS, CIRCUS } from './balance.js';
import { inLastYear, welcome } from './city-rating.js';
import { FESTIVALS, FESTIVAL_NOTICE_DAYS, dateOf, festivalStart } from './season.js';
import { unemploymentRate } from './game-state.js';
import { answerPetition, isPetitionCard, petitionCosts, petitionDay } from './petitions.js';
import { MOST_GROWING, blessedBy, blessingOf } from './blessings.js';
import { policyOf } from './policies.js';
import { difficultyOf } from './scenarios.js';
import { senateDay } from './senate.js';
import { homesReached, isServing, rangeOf, tilesOfBuilding } from './services.js';
import { helpOf } from './guests.js';
import { answerRaid, raidCosts, raidFacts } from './river-raids.js';
import { storyDay } from './stories.js';
import { arrivalFoodFactor, foodRunsOutSoon } from './food-supply.js';

// The last days of every card run at normal speed: 22 real seconds to read
// it, whatever speed the player chose. A paused game does not count down.
export const READING_DAYS = 11;
export const FESTIVAL_NOTICE = FESTIVAL_NOTICE_DAYS;
const FIREWOOD_DAY = 244;
const WINTER_DAY = 270;
export const FIRE_WINDOWS = [[119, 184], [304, 349]];
const FIRST_FIRE_YEAR = 2;
const FIRE_CARD_DAYS = READING_DAYS;
export const BURNING_DAYS = 4;
export const SMOKING_DAYS = 12;
const REPAIR_DAYS = { fast: 3, slow: 40 };
// How likely a building burns, 1 being a house nobody looks after.
const WITH_WELL = 0.4;
const WITH_PREFECTS = 0.25;
const WORST_CHANCE = 0.85; // of a fire in one window, when nobody is looked after
const BURNABLE = ['market', 'school', 'bathhouse', 'library', 'oil-press', 'winery', 'small-temple', 'clinic', 'arena'];
// A big festival is still talked about for a while.
const AFTERGLOW = { big: 12, small: 0 };

export const startingEvents = () => ({
  seed: 1, // the state of the dice: saved, so opening the game again rolls nothing new
  day: 1, // the last day that was worked through
  card: null, // { type, id?, x?, y?, person?, until }
  festival: null, // { id, size, from, until }
  held: [], // the festivals of the last year, { day, size }, for the city rating (#72)
  fires: [], // and the days something burnt
  firewoodYear: 0, // the last year firewood was bought
  fireDay: null // when the next fire breaks out, once a window has been rolled
});

// mulberry32, one number 0..1 at a time.
// `dice` is whatever keeps the seed.
export function roll(dice) {
  dice.seed = (dice.seed + 0x6D2B79F5) | 0;
  let t = Math.imul(dice.seed ^ (dice.seed >>> 15), 1 | dice.seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

const atRisk = (city) => [
  ...city.residences.filter(({ residents, fire }) => residents > 0 && !fire),
  ...city.buildings.filter(({ kind, complete, fire }) => BURNABLE.includes(kind) && complete !== false && !fire)
];

// Map of every building that could burn -> its risk, 0..1.
export function fireRisks(city) {
  const items = atRisk(city);
  const risks = new Map(items.map((item) => [item, 1]));
  for (const [kind, factor] of [['well', WITH_WELL], ['prefecture', WITH_PREFECTS]]) {
    const safe = new Set(city.buildings.filter((building) => (building.kind === kind || (kind === 'well' && building.kind === 'fountain')) && isServing(building))
      .flatMap((building) => homesReached(items, kind, tilesOfBuilding(building), rangeOf(building))));
    safe.forEach((item) => risks.set(item, risks.get(item) * factor));
  }
  return risks;
}

const sum = (values) => [...values].reduce((total, value) => total + value, 0);

function rollFireDay(city, [from, to], yearDay) {
  const risks = fireRisks(city);
  const chance = risks.size ? WORST_CHANCE * sum(risks.values()) / risks.size : 0;
  const [luck, when] = [roll(city.events), roll(city.events)];
  return luck < chance * difficultyOf(city).fire ? city.events.day - yearDay + from + Math.floor(when * (to - from + 1)) : null;
}

function breakOut(city) {
  const risks = fireRisks(city);
  if (!risks.size) return null;
  let left = roll(city.events) * sum(risks.values());
  const item = [...risks].find(([, risk]) => (left -= risk) < 0)?.[0] ?? [...risks.keys()].at(-1);
  const { day } = city.events;
  city.events.fires = [...inLastYear(city.events.fires, day), day];
  item.fire = { day, until: day + REPAIR_DAYS.slow };
  city.events.card = { type: 'fire', x: item.x, y: item.y, until: day + FIRE_CARD_DAYS };
  return item;
}

const burntAt = (city, { x, y }) => [...city.residences, ...city.buildings]
  .find((item) => item.fire && item.x === x && item.y === y) ?? null;
const isHome = (item) => item.residents !== undefined;

// The open card with its answers, the free one last; null when there is none.
export function cardOf(city) {
  const { card } = city.events;
  // What burnt may have been taken down since.
  if (!card || (card.type === 'fire' && !burntAt(city, card))) return null;
  const people = city.population;
  const costs = {
    festival: () => {
      const { cost } = policyOf(city, 'festivals'); // (#116)
      return { big: Math.round((20 + Math.round(people * 0.15)) * cost), small: Math.round((8 + Math.round(people * 0.05)) * cost), none: 0 };
    },
    firewood: () => ({ buy: 10 + Math.round(people * 0.05), none: 0 }),
    fire: () => {
      const item = burntAt(city, card);
      return { fast: isHome(item) ? 20 + item.level * 15 : 60, slow: 0 };
    },
    petition: () => petitionCosts(city, card),
    raid: () => raidCosts(city)
  }[card.type]();
  if (!costs) return null; // whoever asked has moved away
  return {
    ...card, ...(card.type === 'raid' ? raidFacts(city) : {}), item: card.type === 'fire' ? burntAt(city, card) : null,
    days: card.until - city.events.day,
    options: Object.entries(costs).map(([id, cost]) => ({ id, cost, affordable: cost === 0 || cost <= city.denarii }))
  };
}

// How fast the time runs: the player's speed, but 1x while a card is about
// to close, and likewise while the food is under a month from running out
// (#179), so there is time to act before the granary is empty. Never
// faster than the player chose: a slow 0.25x or 0.5x stays slow.
export function clockSpeed(city) {
  const card = cardOf(city);
  return (card && card.days <= READING_DAYS) || foodRunsOutSoon(city)
    ? Math.min(1, city.speedScale) : city.speedScale;
}

// Answer the card. Pays once: the card is gone afterwards. Returns
// { type, id, cost } or null when that cannot be done.
export function answerCard(city, id) {
  const card = cardOf(city);
  const option = card?.options.find((item) => item.id === id);
  if (!option?.affordable) return null;
  const { events } = city;
  city.denarii -= option.cost;
  events.card = null;
  // The races pay for themselves a little (#174): with the circus
  // standing, a festival brings its takings in at once.
  const income = card.type === 'festival' && id !== 'none' ? festivalIncome(city, id) : 0;
  city.denarii += income;
  if (card.type === 'festival' && id !== 'none') {
    const { duration } = FESTIVALS.find((festival) => festival.id === card.id);
    events.festival = { id: card.id, size: id, from: card.until, until: card.until + Math.ceil(duration * policyOf(city, 'festivals').days) };
    events.held = [...events.held.filter(({ day }) => day > events.day - 360), { day: events.day, size: id }];
  }
  if (card.type === 'firewood' && id === 'buy') events.firewoodYear = dateOf(events.day).year;
  if (card.type === 'fire' && id === 'fast') card.item.fire.until = Math.min(card.item.fire.until, events.day + REPAIR_DAYS.fast);
  if (card.type === 'petition') answerPetition(city, card, id);
  if (card.type === 'raid') answerRaid(city, id);
  return { type: card.type, id, cost: option.cost, income, person: card.person };
}

function workThroughDay(city, news) {
  const { events } = city;
  const { year, yearDay } = dateOf(events.day);
  if (events.card && !cardOf(city)) events.card = null;
  if (events.card && events.day >= events.card.until) answerCard(city, cardOf(city).options.at(-1).id);
  if (events.festival && events.day >= events.festival.until + AFTERGLOW[events.festival.size]) events.festival = null;
  for (const item of [...city.residences, ...city.buildings]) {
    if (!item.fire || events.day < item.fire.until) continue;
    delete item.fire;
    news.push({ type: 'repaired', item });
  }
  const festival = FESTIVALS.find((item) => festivalStart(item) - FESTIVAL_NOTICE === yearDay);
  // The new opening (#164): no festival card before the first petition, so
  // the first minutes are not three questions about spending money. The
  // first festival a new city is asked about is the one after somebody
  // has come asking. An old city (opening null) is asked as always.
  const asked = festival && !(city.opening === 'firstTen' && city.petitions.asked.length === 0);
  if (asked) events.card = { type: 'festival', id: festival.id, until: events.day + FESTIVAL_NOTICE };
  if (yearDay === FIREWOOD_DAY) events.card = { type: 'firewood', until: events.day + WINTER_DAY - FIREWOOD_DAY };
  if (asked || yearDay === FIREWOOD_DAY) news.push({ type: 'card' });
  const window = year >= FIRST_FIRE_YEAR && FIRE_WINDOWS.find(([from]) => from === yearDay);
  if (window) events.fireDay = rollFireDay(city, window, yearDay);
  if (events.fireDay !== null && events.day >= events.fireDay) {
    events.fireDay = null;
    // The god of the hearth (#151) keeps every other fire away.
    const kept = blessedBy(city) === 'vesta' && roll(city.events) >= blessingOf(city, 'fire');
    const item = kept ? null : breakOut(city);
    if (item) news.push({ type: 'fire', item }, { type: 'card' });
  }
  news.push(...petitionDay(city), ...storyDay(city), ...senateDay(city));
}

// Call as time passes; works through every day since the last call.
export function advanceEvents(city) {
  const news = [];
  while (city.events.day < city.gameDay) {
    city.events.day += 1;
    workThroughDay(city, news);
  }
  return news;
}

// A save from before the events: they start from today.
export function eventsFromNow(city) {
  city.events = { ...startingEvents(), seed: city.gameDay * 7919 + city.population + 1, day: city.gameDay };
}

export function isEvents(events) {
  const { card, festival } = events ?? {};
  const isDay = Number.isInteger;
  return Boolean(events) && isDay(events.seed) && isDay(events.day) && isDay(events.firewoodYear)
    && Array.isArray(events.held) && events.held.every((item) => isDay(item?.day) && ['small', 'big'].includes(item.size))
    && Array.isArray(events.fires) && events.fires.every(isDay)
    && (events.fireDay === null || isDay(events.fireDay))
    && (card === null || (['festival', 'firewood', 'fire', 'petition', 'raid'].includes(card?.type) && isDay(card.until)
      && (card.type !== 'petition' || isPetitionCard(card))
      && (card.type !== 'festival' || FESTIVALS.some(({ id }) => id === card.id))))
    && (festival === null || (FESTIVALS.some(({ id }) => id === festival?.id) && Object.hasOwn(AFTERGLOW, festival.size)
      && isDay(festival.from) && isDay(festival.until)));
}

// --- What the events do to the city

// The great circus (#174), once it stands.
export const hasCircus = (city) => city.buildings.some(({ kind }) => kind === 'circus');
export const festivalIncome = (city, size) => (hasCircus(city) ? CIRCUS.festival[size] ?? 0 : 0);

// The festival being held right now: { id, size } or null.
export function festivalOn({ events: { festival }, gameDay }) {
  return festival && gameDay >= festival.from && gameDay < festival.until ? festival : null;
}
const isTalkedAbout = ({ events: { festival }, gameDay }) =>
  Boolean(festival) && gameDay >= festival.from && gameDay < festival.until + AFTERGLOW[festival.size];
// Houses that may grow at each step (src/housing.js), and how much faster people come.
// Small rations let none grow (#116); an empty granary still makes them worse.
export const growSteps = (city) => {
  const { grow } = policyOf(city, 'rations');
  return grow === null ? Number(city.foodStock <= 0) : Math.min(MOST_GROWING, (isTalkedAbout(city) ? 2 : 1) + grow + blessingOf(city, 'grow'));
};
// A second gate, in the north, lets a household in every three days instead of four (#52).
// Word gets round when many have no work: then half as many come (#57).
// It also gets round when the city eats more than it grows and buys: then
// newcomers slow in proportion to the shortfall (#179, food-supply.js),
// instead of arriving at full pace until the granary is nearly empty.
export const arrivalRate = (city) => {
  const days = isTalkedAbout(city) && city.events.festival.size === 'big' ? ARRIVALS.festival
    : city.built['district-north'] > 0 ? ARRIVALS.north : ARRIVALS.usual;
  const grateful = city.petitions.welcomeUntil > city.gameDay ? ARRIVALS.grateful : 1; // (#74)
  const races = isTalkedAbout(city) && hasCircus(city) ? CIRCUS.arrivals : 1; // (#174)
  return helpOf(city, 'poet') * welcome(city) * grateful * races * policyOf(city, 'tax').arrivals
    * arrivalFoodFactor(city) * ARRIVALS.usual / days / (unemploymentRate(city) > ARRIVALS.crowded ? 2 : 1);
};

export const hasFirewood = (city) => city.events.firewoodYear === dateOf(city.gameDay).year;
export const isCold = (city) => dateOf(city.gameDay).season === 'winter' && !hasFirewood(city);
export const isBurning = ({ events }, { fire }) => Boolean(fire) && events.day - fire.day < BURNING_DAYS;
export const isSmoking = ({ events }, { fire }) => Boolean(fire) && events.day - fire.day < SMOKING_DAYS;

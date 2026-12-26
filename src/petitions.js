// What the people ask for (#74): once a season at most, someone from the
// streets (src/townspeople.js) comes with a wish. It uses the card of
// src/events.js, so there is never a second one, and keeps the same 30
// days from everything else. Saying no costs nothing, nor does silence.
// Pure rules; a new wish is one more entry in PETITIONS and its words.
import { roll } from './events.js';
import { populationOf, unemploymentRate, foodPerMonth } from './game-state.js';
import { ORDER_COSTS, lacks, orderChoices } from './orders.js';
import { FESTIVALS, dateOf, festivalStart } from './season.js';
import { homesReached, servicesOf } from './services.js';
import { citizenOf, citizens, isChild } from './townspeople.js';

const YEAR = 360;
export const APART = 30; // days between any two events
export const PETITION_DAYS = 11; // the card stays as long as the others
export const PROMISE_DAYS = 60;
export const WELCOME_DAYS = 30;
export const NEWCOMERS = 12;
export const LOAN = Object.freeze({ lent: 40, back: 50, days: 60 });
export const EXTRA_FESTIVAL_DAYS = 3;
export const NEAR = 6; // tiles, for the roads
export const ROAD_TILES = 2;
const HOUSEHOLD = 4;
const SPARE = 60; // nobody asks a city that could not pay
// Where the calendar of src/events.js leaves 30 days on both sides, by day
// of the year. Spring has a festival every month: nobody comes then.
const WINDOWS = [[119, 151], [181, 184], [304, 349]];
const FIRST_DAY = 180; // nobody comes in the first half year

export const startingPetitions = () => ({
  seed: null, // dice of its own, so that festivals and fires fall as they always did
  next: null, // { day, last }: when someone comes this season
  asked: [], // the last wishes, so that they take turns
  promise: null, // the wish that was granted and has yet to be done
  loan: null, // { person, day, back }
  welcomeUntil: 0, // newcomers come faster until this day
  report: null // for the next paper: { key, person }
});

const distance = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const has = (city, { x, y }, kind, options) => {
  const home = city.residences.find((item) => item.x === x && item.y === y);
  return Boolean(home) && servicesOf(city, options).get(home).has(kind);
};
const canPay = (city, cost) => city.denarii >= cost + SPARE;

// A building near the home of the one who asks.
const building = (kind, thanks) => ({
  days: PROMISE_DAYS, thanks,
  find: (city, { home }) => (!has(city, home, kind, { planned: true }) && canPay(city, ORDER_COSTS[kind]) && !lacks(city, kind)
    && orderChoices(city, kind).some(({ tiles }) => homesReached([home], kind, tiles).length) ? {} : null),
  done: (city, promise) => has(city, promise, kind)
});

// A few tiles of road near the market or the home. `roads` is how many
// there must be in the end.
const roadsNear = (city, spot) => city.roads.filter((road) => distance(road, spot) <= NEAR).length;
const paving = (spotOf, thanks) => ({
  days: PROMISE_DAYS, thanks,
  find(city, { home }) {
    const spot = spotOf(city, home);
    if (!spot || !canPay(city, ORDER_COSTS.road * ROAD_TILES)) return null;
    const room = orderChoices(city, 'road').some(({ tiles }) =>
      tiles.filter(([x, y]) => distance({ x, y }, spot) <= NEAR).length >= ROAD_TILES);
    return room ? { roads: roadsNear(city, spot) + ROAD_TILES } : null;
  },
  done(city, promise) {
    const spot = spotOf(city, promise);
    return Boolean(spot) && roadsNear(city, spot) >= promise.roads;
  }
});
const marketOf = (city) => city.buildings.find(({ kind, complete }) => kind === 'market' && complete !== false) ?? null;

const roomyHomes = (city) => city.residences.filter(({ residents, capacity, fire }) => residents > 0 && !fire && capacity - residents >= HOUSEHOLD);

// find(city, person): what makes the wish true and possible, or null.
// cost(city): paid on saying yes. grant(city, card): done at once.
// days and done(city, promise): a promise, and when it is kept. thanks: denarii.
export const PETITIONS = {
  well: building('well', 15),
  school: building('school', 30),
  market: paving(marketOf, 15),
  path: paving((city, home) => home, 15),
  tax: {
    adult: true,
    cost: (city) => Math.round((city.lastSettlement?.taxRevenue ?? 0) / 2),
    find(city) {
      const cost = this.cost(city);
      return cost >= 5 && canPay(city, cost) ? {} : null;
    },
    grant(city) { city.petitions.welcomeUntil = city.events.day + WELCOME_DAYS; }
  },
  festival: {
    // Kept when the next festival is held at all; then it lasts longer.
    days: (city) => nextFestival(city) - city.events.day + 1,
    find: (city) => (nextFestival(city) - city.events.day <= YEAR / 3 ? { since: city.events.day } : null),
    done: (city, { since }) => Boolean(city.events.festival) && city.events.held.some(({ day }) => day > since),
    keep(city) { city.events.festival.until += EXTRA_FESTIVAL_DAYS; }
  },
  newcomers: {
    adult: true,
    cost: () => 20,
    find(city) {
      const { produced, eaten } = foodPerMonth(city);
      return canPay(city, 20) && roomyHomes(city).length * HOUSEHOLD >= NEWCOMERS && unemploymentRate(city) < 0.1 && city.foodStock > 0
        && produced >= eaten + NEWCOMERS ? {} : null;
    },
    grant(city) {
      roomyHomes(city).slice(0, NEWCOMERS / HOUSEHOLD).forEach((home) => { home.residents += HOUSEHOLD; });
      city.population = populationOf(city);
    }
  },
  loan: {
    adult: true,
    cost: () => LOAN.lent,
    find: (city) => (canPay(city, LOAN.lent) && !city.petitions.loan ? {} : null),
    grant(city, { person }) { city.petitions.loan = { person, day: city.events.day + LOAN.days, back: LOAN.back }; }
  }
};
export const PETITION_IDS = Object.keys(PETITIONS);

function nextFestival({ events: { day } }) {
  const { yearDay } = dateOf(day);
  return day + Math.min(...FESTIVALS.map((festival) => (festivalStart(festival) - yearDay + YEAR) % YEAR || YEAR));
}

// Does the one who asked still live where they did?
const isThere = (city, { person, x, y }) => {
  const home = citizenOf(city, person)?.home;
  return home?.x === x && home.y === y;
};

// --- For the card in src/events.js

// What the answers cost, or null when there is nobody left to answer.
export function petitionCosts(city, card) {
  // The room meant for the newcomers may be gone by now.
  const stands = isThere(city, card) && (card.id !== 'newcomers' || roomyHomes(city).length * HOUSEHOLD >= NEWCOMERS);
  return stands ? { yes: PETITIONS[card.id].cost?.(city) ?? 0, no: 0 } : null;
}
const isPromise = ({ done }) => Boolean(done);
export const paysLater = (id) => isPromise(PETITIONS[id]);

export function answerPetition(city, card, answer) {
  const { petitions, events: { day } } = city;
  const { id, person, x, y } = card;
  const wish = PETITIONS[id];
  if (answer === 'no') {
    petitions.report = { key: 'petitionNo', person };
    return;
  }
  if (isPromise(wish)) {
    const { type, until, item, days, options, ...facts } = card;
    petitions.promise = { ...facts, id, person, x, y, until: day + (typeof wish.days === 'function' ? wish.days(city) : wish.days) };
    return;
  }
  wish.grant(city, card);
  petitions.report = { key: 'petitionKept', person };
}

// --- Day by day

function checkPromise(city, news) {
  const { petitions, events: { day } } = city;
  const { promise } = petitions;
  if (!promise) return;
  if (!isThere(city, promise)) { // moved away: it ends quietly
    petitions.promise = null;
    return;
  }
  const wish = PETITIONS[promise.id];
  const { person } = promise;
  if (wish.done(city, promise)) {
    petitions.promise = null;
    city.denarii += wish.thanks ?? 0;
    wish.keep?.(city);
    petitions.report = { key: 'petitionKept', person };
    news.push({ type: wish.thanks ? 'petitionThanks' : 'petitionLonger', person, count: wish.thanks ?? EXTRA_FESTIVAL_DAYS });
  } else if (day >= promise.until) {
    petitions.promise = null;
    petitions.report = { key: 'petitionLate', person };
    news.push({ type: 'petitionLate', person });
  }
}

function repay(city, news) {
  const { loan } = city.petitions;
  if (!loan || city.events.day < loan.day) return;
  city.petitions.loan = null;
  city.denarii += loan.back;
  news.push({ type: 'petitionRepaid', person: loan.person, count: loan.back });
}

// The card of whoever comes today, or null when no wish would be true.
// The wishes that were not asked for the longest come first.
function someone(city) {
  const { petitions, events: { day } } = city;
  const luck = new Map(PETITION_IDS.map((id) => [id, roll(petitions)]));
  const rolled = Math.floor(roll(petitions) * citizens().length);
  // The new opening (#164): the first person to come asking is, as far as
  // the wish allows, the first named family of the town, so the player
  // meets somebody they have already seen in the streets.
  const start = city.opening === 'firstTen' && petitions.asked.length === 0 ? 0 : rolled;
  const people = citizens().map((_, index, all) => (start + index) % all.length)
    .map((person) => ({ person, home: citizenOf(city, person)?.home })).filter(({ home }) => home && !home.fire);
  const wishes = [...PETITION_IDS].sort((a, b) =>
    petitions.asked.lastIndexOf(a) - petitions.asked.lastIndexOf(b) || luck.get(a) - luck.get(b));
  for (const id of wishes) {
    const { find, adult } = PETITIONS[id];
    const tried = new Set(); // several may live in one home
    for (const { person, home } of people) {
      if ((adult && isChild(citizens()[person].look)) || tried.has(home)) continue;
      tried.add(home);
      const facts = PETITIONS[id].find(city, { person, home });
      if (facts) return { type: 'petition', id, person, x: home.x, y: home.y, until: day + PETITION_DAYS, ...facts };
      if (id !== 'well' && id !== 'school' && id !== 'path') break; // the same for everybody
    }
  }
  return null;
}

// Works through one day, after the festivals and fires of that day.
export function petitionDay(city) {
  const { petitions, events } = city;
  const news = [];
  checkPromise(city, news);
  repay(city, news);
  const { day } = events;
  const { yearDay } = dateOf(day);
  const window = day > FIRST_DAY && WINDOWS.find(([from]) => from === yearDay);
  if (window) {
    petitions.seed ??= events.seed ^ 0x5F3759DF;
    const [from, to] = window;
    petitions.next = { day: day + Math.floor(roll(petitions) * (to - from + 1)), last: day + to - from };
  }
  const { next } = petitions;
  if (!next || day < next.day) return news;
  if (day > next.last || petitions.promise) { // one promise at a time
    petitions.next = null;
    return news;
  }
  // The fire of this season is already known here, though not to the player.
  const tooNear = [...events.fires, ...(events.fireDay === null ? [] : [events.fireDay])].some((fire) => Math.abs(fire - day) < APART);
  if (events.card || tooNear) return news; // tomorrow, if the season allows
  petitions.next = null;
  const card = someone(city);
  if (!card) return news;
  events.card = card;
  petitions.asked = [...petitions.asked, card.id].slice(-PETITION_IDS.length);
  news.push({ type: 'card' });
  return news;
}

// --- For the screen

// { id, person, days } of what was promised, or null.
export function promiseOf({ petitions: { promise }, events: { day } }) {
  return promise && { id: promise.id, person: promise.person, days: Math.max(0, promise.until - day) };
}

// --- Saving

const isDay = Number.isInteger;
const isPerson = (person) => isDay(person) && person >= 0 && person < citizens().length;
export const isPetitionCard = (card) => Object.hasOwn(PETITIONS, card?.id) && isPerson(card.person)
  && [card.x, card.y, card.until].every(isDay) && (card.roads === undefined || isDay(card.roads)) && (card.since === undefined || isDay(card.since));
export function isPetitions(petitions) {
  const { seed, next, asked, promise, loan, welcomeUntil, report } = petitions ?? {};
  return Boolean(petitions) && (seed === null || isDay(seed)) && isDay(welcomeUntil)
    && (next === null || (isDay(next?.day) && isDay(next.last)))
    && Array.isArray(asked) && asked.every((id) => Object.hasOwn(PETITIONS, id))
    && (promise === null || (isPetitionCard(promise) && isPromise(PETITIONS[promise.id])))
    && (loan === null || (isPerson(loan?.person) && isDay(loan.day) && isDay(loan.back)))
    && (report === null || (['petitionNo', 'petitionKept', 'petitionLate'].includes(report?.key) && isPerson(report.person)));
}

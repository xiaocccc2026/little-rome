// Letters from the Senate (#116): now and then Rome asks for something and
// pays for it. A letter waits; it never opens over the game. Saying no
// costs nothing, nor does silence, nor being late. Pure rules; the sheet is
// src/cityhall-sheet.js. A new commission is one more entry in COMMISSIONS
// and its words.
import { SHIP } from './balance.js';
import { roll } from './events.js';
import { foodPerMonth, unemploymentRate } from './game-state.js';
import { ORDER_COSTS, lacks, orderChoices } from './orders.js';
import { FESTIVALS, FESTIVAL_NOTICE_DAYS, dateOf, festivalStart } from './season.js';

const YEAR = 360;
export const FIRST_LETTER = 120; // the day: a new city has other things to do
export const LETTER_DAYS = 45; // it waits this long for an answer
export const TASK_DAYS = 120;
export const PAUSE = 40; // days until the next letter
export const ESTEEM = 3; // every third one pays twice
const KINDS = ['small-temple', 'clinic', 'bathhouse', 'school', 'library', 'prefecture'];
const GOODS = { pottery: 20, oil: 10, wine: 10 };
const SPARE = 60;

export const startingSenate = () => ({
  seed: null, // dice of its own, like the petitions'
  next: FIRST_LETTER, // the day of the next letter
  letter: null, // { id, amount, reward, until, kind?, good? }
  task: null, // the same, once accepted, with { sent, from, since }
  asked: [], // the last ones, so that they take turns
  kept: 0
});

const tidy = (value, step) => Math.round(value / step) * step;
const between = (value, least, most) => Math.max(least, Math.min(most, value));
const pick = (list, luck) => list[Math.floor(luck * list.length)];

const bigSince = ({ events: { held } }, since) => held.filter(({ day, size }) => day >= since && size === 'big').length;

// make(city, luck): what Rome asks for, or null when the city could not do it.
// sends: the player sends it off by hand, a part at a time.
// done(city, task): how much of `amount` there is.
export const COMMISSIONS = {
  grain: {
    sends: true,
    make(city) {
      const { produced, eaten } = foodPerMonth(city);
      const amount = between(tidy(city.population * 0.6, 50), 100, 600);
      return produced >= eaten && city.foodStock + (produced - eaten) * 4 > amount + eaten * 2 ? { amount, reward: tidy(amount * 0.6, 5) } : null;
    },
    // The city keeps two months of food for itself.
    ready: (city) => city.foodStock - foodPerMonth(city).eaten * 2,
    take(city, count) { city.foodStock -= count; }
  },
  goods: {
    sends: true,
    make(city, luck) {
      const good = pick(Object.keys(GOODS).filter((id) => city.stock[id] >= 5), luck);
      return good ? { good, amount: GOODS[good], reward: tidy(GOODS[good] * SHIP[good].price * 2, 5) } : null;
    },
    ready: (city, { good }) => city.stock[good],
    take(city, count, { good }) { city.stock[good] -= count; }
  },
  building: {
    make(city, luck) {
      const kind = pick(KINDS.filter((id) => city.denarii >= ORDER_COSTS[id] + SPARE && !lacks(city, id) && orderChoices(city, id).length), luck);
      return kind ? { kind, amount: 1, reward: tidy(40 + ORDER_COSTS[kind], 5) } : null;
    },
    from: (city, { kind }) => city.built[kind],
    done: (city, { kind, from }) => city.built[kind] - from
  },
  festival: {
    make: (city) => (daysToFestival(city) <= TASK_DAYS - 10 ? { amount: 1, reward: tidy(40 + city.population * 0.12, 5) } : null),
    from: (city) => bigSince(city, city.events.day),
    done: (city, { since, from }) => bigSince(city, since) - from
  },
  people: {
    make(city) {
      const room = city.residences.reduce((sum, { residents, capacity, fire }) => sum + (fire ? 0 : capacity - residents), 0);
      return room >= 60 && unemploymentRate(city) < 0.1 && city.foodStock > 0 ? { amount: 40, reward: 90 } : null;
    },
    from: (city) => city.population,
    done: (city, { from }) => city.population - from
  }
};
export const COMMISSION_IDS = Object.keys(COMMISSIONS);

// Days until the player can say yes to a festival that is still to come.
function daysToFestival({ events: { day } }) {
  const { yearDay } = dateOf(day);
  return Math.min(...FESTIVALS.map((festival) => (festivalStart(festival) - FESTIVAL_NOTICE_DAYS - yearDay + YEAR) % YEAR || YEAR));
}

const twice = ({ kept }) => (kept + 1) % ESTEEM === 0;
export const rewardOf = (city, commission) => commission.reward * (twice(city.senate) ? 2 : 1);

function writeLetter(city) {
  const { senate, events: { day } } = city;
  const order = [...COMMISSION_IDS].map((id) => ({ id, last: senate.asked.lastIndexOf(id), luck: roll(senate) }))
    .sort((a, b) => a.last - b.last || a.luck - b.luck);
  const luck = roll(senate);
  for (const { id } of order) {
    const wish = COMMISSIONS[id].make(city, luck);
    if (wish) return { id, ...wish, until: day + LETTER_DAYS };
  }
  return null;
}

// Yes or no to the letter. Returns the letter, or null when there is none.
export function answerLetter(city, yes) {
  const { senate, events: { day } } = city;
  const { letter } = senate;
  if (!letter) return null;
  senate.letter = null;
  if (!yes) {
    senate.next = day + PAUSE;
    return letter;
  }
  const { from } = COMMISSIONS[letter.id];
  senate.task = { ...letter, until: day + TASK_DAYS, since: day, sent: 0, from: from ? from(city, letter) : 0 };
  return letter;
}

// { now, amount, days, ready } of what was accepted, or null. `ready` is
// what could be sent off at once.
export function progressOf(city) {
  const { task } = city.senate;
  if (!task) return null;
  const { sends, done, ready } = COMMISSIONS[task.id];
  const now = sends ? task.sent : between(done(city, task), 0, task.amount);
  return {
    now, amount: task.amount, days: Math.max(0, task.until - city.events.day), sends: Boolean(sends),
    ready: sends ? Math.max(0, Math.floor(Math.min(task.amount - now, ready(city, task)))) : 0
  };
}

// Is it done? Pays once, and returns { type, count } or null.
export function settleTask(city) {
  const { senate } = city;
  const progress = progressOf(city);
  if (!progress || progress.now < progress.amount) return null;
  const count = rewardOf(city, senate.task);
  city.denarii += count;
  senate.kept += 1;
  senate.task = null;
  senate.next = city.events.day + PAUSE;
  return { type: 'senateKept', count };
}

// Send off what there is. Returns how much went.
export function sendGoods(city) {
  const { task } = city.senate;
  const count = progressOf(city)?.ready ?? 0;
  if (!count) return 0;
  COMMISSIONS[task.id].take(city, count, task);
  task.sent += count;
  return count;
}

// Works through one day, after everything else that happened on it.
export function senateDay(city) {
  const { senate, events: { day, seed } } = city;
  const kept = settleTask(city);
  if (kept) return [kept];
  if (senate.task) {
    if (day < senate.task.until) return [];
    senate.task = null;
    senate.next = day + PAUSE;
    return [{ type: 'senateLate' }];
  }
  if (senate.letter) {
    if (day < senate.letter.until) return [];
    senate.letter = null;
    senate.next = day + PAUSE;
    return [];
  }
  if (day < senate.next) return [];
  senate.seed ??= seed ^ 0x2C1B3C6D;
  senate.letter = writeLetter(city);
  if (!senate.letter) {
    senate.next = day + 10; // nothing the city could do: ask again later
    return [];
  }
  senate.asked = [...senate.asked, senate.letter.id].slice(-COMMISSION_IDS.length);
  return [{ type: 'senateLetter' }];
}

// --- Saving

const isCount = (value) => Number.isInteger(value) && value >= 0;
const isCommission = (item) => Object.hasOwn(COMMISSIONS, item?.id) && [item.amount, item.reward, item.until].every(isCount) && item.amount > 0
  && (item.id !== 'goods' || Object.hasOwn(GOODS, item.good)) && (item.id !== 'building' || KINDS.includes(item.kind));
export function isSenate(senate) {
  const { seed, next, letter, task, asked, kept } = senate ?? {};
  return Boolean(senate) && (seed === null || Number.isInteger(seed)) && isCount(next) && isCount(kept)
    && Array.isArray(asked) && asked.every((id) => Object.hasOwn(COMMISSIONS, id))
    && (letter === null || isCommission(letter)) && (task === null || (isCommission(task) && [task.sent, task.from, task.since].every(isCount)));
}

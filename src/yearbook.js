// The year report (#103): how many people, how much money and how happy
// the city was, month by month, and what happened. Pure rules; the screen is
// src/year-view.js, the words are in src/i18n-year.js.
//
// Months are compared with the month before, so nothing else in the game has
// to tell the yearbook anything.
import { cityMood } from './mood.js';
import { FESTIVALS, dateOf, festivalStart } from './season.js';
import { TITLES, titleOf } from './titles.js';

export const YEARS_KEPT = 10;
export const MOMENTS_SHOWN = 6;
const NOTICE = 11; // a festival is agreed on at most this many days before it (src/events.js)
const MARKS = [200, 300, 400, 500, 750]; // round numbers of people, then every 250
const LANDMARKS = ['arch', 'arena'];
const GROWTH = ['city-wall', 'district-north', 'district-south'];
const EVERYDAY = ['road', 'housing', 'farm']; // ordered all the time, never news

const measure = (city) => ({ population: city.population, money: city.denarii, happiness: cityMood(city) });
const kindsIn = (city) => [
  ...city.buildings.filter(({ complete }) => complete !== false).map(({ kind }) => kind),
  ...Object.keys(city.built).filter((kind) => city.built[kind] > 0 && !EVERYDAY.includes(kind))
];
// What the next month is compared with. `kinds` only grows: a school taken
// down and built again is not the first one.
const snapshot = (city, before = { kinds: [], most: 0 }, hungry = city.foodStock <= 0) => ({
  day: city.gameDay, ...measure(city), kinds: [...new Set([...before.kinds, ...kindsIn(city)])],
  most: Math.max(before.most, city.mostPeople, city.population), title: titleOf(city), hungry
});

// Start the book today: a new city, or one saved before there was a book.
// The first year of that one is simply shorter.
export function startYearbook(city) {
  city.yearbook = {
    from: snapshot(city), start: { day: city.gameDay, ...measure(city) }, months: [], moments: [], years: [], unread: false
  };
}

const markBelow = (people) => (people >= 1000 ? Math.floor(people / 250) * 250 : MARKS.filter((mark) => mark <= people).at(-1) ?? 0);

// Everything worth telling about the days from `from` until today.
function momentsSince(from, now, city) {
  const last = city.gameDay - 1; // what only shows at the end of the month
  const moments = [];
  const tell = (day, key, params = {}) => moments.push({ day, key, params });
  const within = (day) => day >= from.day && day < city.gameDay;

  if (now.title !== from.title) tell(last, 'title', { title: now.title });
  else if (markBelow(now.most) > markBelow(from.most)) tell(last, 'people', { count: markBelow(now.most) });
  const fresh = now.kinds.filter((kind) => !from.kinds.includes(kind));
  fresh.filter((kind) => LANDMARKS.includes(kind)).forEach((kind) => tell(last, 'landmark', { kinds: [kind] }));
  fresh.filter((kind) => GROWTH.includes(kind)).forEach((kind) => tell(last, 'grown', { kinds: [kind] }));
  const usual = fresh.filter((kind) => !LANDMARKS.includes(kind) && !GROWTH.includes(kind));
  if (usual.length) tell(last, 'first', { kinds: usual });
  if (now.hungry && !from.hungry) tell(last, 'hunger');
  for (const { day, size } of city.events.held) {
    const { yearDay } = dateOf(day);
    const festival = FESTIVALS.find((item) => festivalStart(item) >= yearDay && festivalStart(item) - yearDay <= NOTICE);
    const begins = festival && day - yearDay + festivalStart(festival);
    if (festival && within(begins)) tell(begins, size === 'big' ? 'bigFestival' : 'festival', { festival: festival.id });
  }
  city.events.fires.filter(within).forEach((day) => tell(day, 'fire'));
  return moments;
}

// The day the nth month of a year closed: a first year may begin in the middle.
const monthEnd = (start, index) => (Math.floor((start.day - 1) / 30) + index + 1) * 30;

// What only shows when the months are laid side by side.
function comparedMoments({ start, months }) {
  const changes = months.map((month, index) => {
    const before = index ? months[index - 1] : start;
    return { day: monthEnd(start, index), people: month.population - before.population, money: month.money - before.money, happiness: month.happiness };
  });
  const top = (value) => changes.reduce((best, item) => (value(item) > (best ? value(best) : 0) ? item : best), null);
  const came = top(({ people }) => people);
  const spent = top(({ money }) => -money);
  const happy = top(({ happiness }) => happiness - start.happiness);
  return [
    ...(came ? [{ day: came.day, key: 'newcomers', params: { count: came.people } }] : []),
    ...(spent ? [{ day: spent.day, key: 'worstMoney', params: { amount: -spent.money } }] : []),
    ...(happy ? [{ day: happy.day, key: 'happiest', params: { score: happy.happiness } }] : [])
  ];
}

// How much each kind of moment matters, and how many of it one year tells.
const WEIGHTS = {
  title: [100, 2], landmark: [90, 2], grown: [85, 2], hunger: [75, 1], people: [60, 1], first: [55, 2], fire: [50, 1],
  bigFestival: [45, 1], newcomers: [40, 1], worstMoney: [35, 1], festival: [30, 1], happiest: [20, 1]
};
// Of two round numbers the higher one is the news.
const weightOf = ({ key, params }) => WEIGHTS[key][0] + (key === 'people' ? Math.min(9, params.count / 500) : 0);

// The most important ones, in the order they happened.
export function pickMoments(year) {
  const told = {};
  return [...year.moments, ...comparedMoments(year)]
    .sort((a, b) => weightOf(b) - weightOf(a) || a.day - b.day)
    .filter(({ key }) => (told[key] = (told[key] ?? 0) + 1) <= WEIGHTS[key][1])
    .slice(0, MOMENTS_SHOWN)
    .sort((a, b) => a.day - b.day);
}

// Call after each monthly settlement. Returns the finished year when this
// month was its last, else null.
export function recordMonth(city) {
  if (!city.yearbook) {
    startYearbook(city);
    return null;
  }
  const book = city.yearbook;
  const { from, start } = book;
  const hungry = city.population > 0 && (city.foodStock <= 0 || (city.record.hungry ?? 0) >= from.day);
  const now = snapshot(city, from, hungry);
  book.months.push(measure(city));
  book.moments.push(...momentsSince(from, now, city));
  book.from = now;
  const { year } = dateOf(start.day);
  if (dateOf(city.gameDay).year === year) return null;
  const done = { year, start, months: book.months, moments: pickMoments(book) };
  Object.assign(book, {
    years: [...book.years, done].slice(-YEARS_KEPT), start: { day: city.gameDay, ...measure(city) }, months: [], moments: [], unread: true
  });
  return done;
}

// The finished years and the one that is still going on, oldest first.
export const yearsOf = ({ years, start, months, moments }) => [
  ...years, { year: dateOf(start.day).year, start, months, moments: pickMoments({ start, months, moments }), open: true }
];

// The year in one line: what was built or won first, then how it went.
export function headlineOf({ start, months, moments }) {
  const big = ['landmark', 'title', 'grown'].map((wanted) => moments.findLast(({ key }) => key === wanted)).find(Boolean);
  if (big) return big;
  if (!months.length) return { key: 'begun', params: {} };
  const end = months.at(-1);
  const [people, money, happiness] = ['population', 'money', 'happiness'].map((key) => end[key] - start[key]);
  const key = people < 0 ? (money < 0 ? 'hard' : 'fewer')
    : moments.some((moment) => moment.key === 'hunger') ? 'hungry'
    : people > 0 && money > 0 && happiness >= 0 ? 'golden'
    : people > 0 && people >= start.population * 0.2 ? 'boom'
    : money > 0 ? 'rich' : 'calm';
  return { key, params: {} };
}

const number = Number.isFinite;
const isDay = (day) => Number.isInteger(day) && day >= 1;
const isMeasure = (value) => Boolean(value) && ['population', 'money', 'happiness'].every((key) => number(value[key]));
const areKinds = (kinds) => Array.isArray(kinds) && kinds.every((kind) => typeof kind === 'string');
const PARAMS = {
  title: ({ title }) => TITLES.includes(title), people: ({ count }) => number(count), newcomers: ({ count }) => number(count),
  landmark: ({ kinds }) => areKinds(kinds), grown: ({ kinds }) => areKinds(kinds), first: ({ kinds }) => areKinds(kinds),
  bigFestival: ({ festival }) => FESTIVALS.some(({ id }) => id === festival), festival: ({ festival }) => FESTIVALS.some(({ id }) => id === festival),
  worstMoney: ({ amount }) => number(amount), happiest: ({ score }) => number(score), hunger: () => true, fire: () => true
};
const isYear = (value) => Boolean(value) && isDay(value.start?.day) && isMeasure(value.start)
  && Array.isArray(value.months) && value.months.length <= 12 && value.months.every(isMeasure)
  && Array.isArray(value.moments) && value.moments.every((moment) => isDay(moment?.day)
    && Object.hasOwn(PARAMS, moment.key) && Boolean(moment.params) && PARAMS[moment.key](moment.params));

export function isYearbook(value) {
  return value === null || Boolean(isYear(value) && typeof value.unread === 'boolean'
    && isDay(value.from?.day) && isMeasure(value.from) && areKinds(value.from.kinds) && number(value.from.most)
    && TITLES.includes(value.from.title) && typeof value.from.hungry === 'boolean'
    && Array.isArray(value.years) && value.years.length <= YEARS_KEPT
    && value.years.every((year) => isYear(year) && isDay(year.year) && year.moments.length <= MOMENTS_SHOWN));
}

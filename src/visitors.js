// Three people who are not like the others (#56): a poet, a merchant from
// far away, a veteran. They walk in without a word, wait to be noticed and
// give one small thing, once. Whoever is missed comes again next year.
// Pure rules; the walking is in src/main.js.
import { MONTH_DAYS, shipDays } from './harbour.js';
import { artFor, footprint } from './city-art.js';
import { dateOf } from './season.js';
import { GOODS } from './trade.js';
import { GUESTS, GUEST_ROUTES, guestIsComing, guestIsHere } from './guests.js';

export const VISITORS = ['poet', 'trader', 'veteran'];
export const EVERYONE = [...VISITORS, ...GUESTS]; // with those of #114
// Midwinter, four days after the Saturnalia begin (src/season.js).
const MIDWINTER = 289;
const POET_DAYS = 5;
const KINDS_SOLD = 3;
const VETERAN_CITY = 1000;
const AUTUMN_DAYS = [190, 270]; // ten days after the paper spoke of him
const YEAR = 360;

export const startingVisitors = () => ({
  met: {}, // who -> the day the player noticed them
  sold: [], // goods the ships have ever taken away
  came: null, // the month the merchant last came ashore
  bonus: false // the next ship that buys pays the merchant's price for one good
});

const monthOf = ({ gameDay }) => Math.floor((gameDay - 1) / MONTH_DAYS);
const hasLibrary = (city) => city.buildings.some(({ kind, fire }) => kind === 'library' && !fire);
const isMet = (city, id) => city.visitors.met[id] !== undefined;
const soldEnough = (city) => city.visitors.sold.length >= KINDS_SOLD;
// He stays until the ship after his own leaves again.
const comesInMonth = (city, month) => !isMet(city, 'trader') && soldEnough(city)
  && (city.visitors.came === null || month >= city.visitors.came + YEAR / MONTH_DAYS);

const HERE = {
  poet(city) {
    const met = city.visitors.met.poet;
    return Math.abs(dateOf(city.gameDay).yearDay - MIDWINTER) <= POET_DAYS
      && (met === undefined ? hasLibrary(city) : city.gameDay - met <= POET_DAYS * 2);
  },
  trader(city) {
    const { came } = city.visitors;
    if (came === null) return false;
    const day = city.gameDay - 1 - came * MONTH_DAYS;
    const days = shipDays(city);
    return day >= days.docked && day < MONTH_DAYS + days.out;
  },
  architect: (city) => guestIsHere(city, 'architect'),
  engineer: (city) => guestIsHere(city, 'engineer'),
  // Once met he stands guard and no longer walks.
  veteran: (city) => !isMet(city, 'veteran') && city.population >= VETERAN_CITY
    && dateOf(city.gameDay).yearDay >= AUTUMN_DAYS[0] && dateOf(city.gameDay).yearDay < AUTUMN_DAYS[1]
};

// Who walks the streets today.
export const visitorsHere = (city) => EVERYONE.filter((id) => HERE[id](city));

// Call as days pass: the merchant steps off the first ship once the city
// has sold enough, and off one a year later when nobody noticed him.
export function advanceVisitors(city) {
  const month = monthOf(city);
  if ((city.gameDay - 1) % MONTH_DAYS >= shipDays(city).docked && comesInMonth(city, month)) city.visitors.came = month;
}

// The player noticed one. True the first time, when the gift is given.
export function meetVisitor(city, id) {
  if (isMet(city, id) || !visitorsHere(city).includes(id)) return false;
  city.visitors.met[id] = city.gameDay;
  if (id === 'trader') city.visitors.bonus = true;
  return true;
}

// The poet's statue: waits until it is put somewhere, and again after it
// was taken down. Nothing to save, it is there or it is not.
export const statueWaits = (city) => isMet(city, 'poet')
  && ![...city.buildings, ...city.projects].some(({ kind }) => kind === 'statue');

// Where the two who come from outside walk: ground no house can hide. The
// merchant paces the bank between the dock and the south gate, the veteran
// comes up from the bridge and in by the east gate.
export const VISITOR_ROUTES = {
  trader: [[12, 13], [8, 13]],
  veteran: [[19, 14], [19, 6], [16, 6]],
  ...GUEST_ROUTES
};

// Who the paper has heard of for the month that begins today, or null.
export function rumourOf(city) {
  const { yearDay } = dateOf(city.gameDay);
  const within = (day) => day >= yearDay && day < yearDay + MONTH_DAYS;
  if (!isMet(city, 'poet') && hasLibrary(city) && within(MIDWINTER - POET_DAYS)) return 'poet';
  if (comesInMonth(city, monthOf(city))) return 'trader';
  if (!isMet(city, 'veteran') && city.population >= VETERAN_CITY && within(AUTUMN_DAYS[0])) return 'veteran';
  return GUESTS.find((id) => guestIsComing(city, id, MONTH_DAYS)) ?? null;
}

// Where the veteran stands: with the others at the gate, squeezed in
// between them when something was built there first.
const POST = [17, 4];
export function veteranPost(city) {
  if (!isMet(city, 'veteran')) return null;
  const covered = [
    ...city.residences.map(({ x, y }) => [x, y]), ...city.projects.flatMap(({ tiles }) => tiles),
    ...city.buildings.flatMap((building) => footprint(artFor(building), building.x, building.y))
  ].some(([x, y]) => x === POST[0] && y === POST[1]);
  return covered ? [16.5, 4.5] : [...POST];
}

// A save from before the visitors: what the last ship took still counts.
export function visitorsFromNow(city) {
  city.visitors = startingVisitors();
  noteSales(city, city.harbour.last?.amounts ?? {});
}

export function noteSales(city, amounts) {
  for (const [good, { way }] of Object.entries(GOODS)) {
    if (way === 'sell' && amounts[good] > 0 && !city.visitors.sold.includes(good)) city.visitors.sold.push(good);
  }
}

export function isVisitors(visitors) {
  const { met, sold, came, bonus } = visitors ?? {};
  return Boolean(met) && typeof met === 'object' && typeof bonus === 'boolean'
    && Object.entries(met).every(([id, day]) => EVERYONE.includes(id) && Number.isInteger(day))
    && Array.isArray(sold) && sold.every((good) => Object.hasOwn(GOODS, good))
    && (came === null || Number.isInteger(came));
}

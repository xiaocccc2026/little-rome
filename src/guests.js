// Two more guests besides the poet, the merchant and the veteran (#114): an
// architect and an engineer. They come, wait to be noticed and are kept in
// `city.visitors` like the others. Three of the five lend a hand for a
// season from the day they were met; nothing else has to be saved.
// Pure rules; plain numbers, so nothing here needs another module's state.
import { dateOf } from './season.js';

export const GUESTS = ['architect', 'engineer'];
export const HELP_DAYS = 90;
// Newcomers come faster, sites rise faster, upkeep costs less.
export const HELP = Object.freeze({ poet: 1.15, architect: 1.3, engineer: 0.7 });

const FINE_HOMES = 5;
const FINE_LEVEL = 5;
const WATER = ['bathhouse', 'fountain'];
const SECOND_YEAR = 2;
// Days of the year they walk the streets, five days after the paper spoke of them.
const DAYS = { engineer: [35, 85], architect: [95, 150] };
const READY = {
  // Homes worth looking at.
  architect: ({ residences }) => residences.filter(({ level, residents }) => residents > 0 && level >= FINE_LEVEL).length >= FINE_HOMES,
  // Water worth looking at.
  engineer: ({ buildings }) => buildings.some(({ kind, fire }) => WATER.includes(kind) && !fire)
};

// Roads that always stay, and ways nobody else takes: two people in step
// look like one, and only one of them can be tapped.
export const GUEST_ROUTES = { architect: [[13, 6], [9, 6], [9, 8]], engineer: [[9, 4], [9, 9], [6, 9]] };

const waits = (city, id) => city.visitors.met[id] === undefined && dateOf(city.gameDay).year >= SECOND_YEAR && READY[id](city);
export function guestIsHere(city, id) {
  const { yearDay } = dateOf(city.gameDay);
  return waits(city, id) && yearDay >= DAYS[id][0] && yearDay < DAYS[id][1];
}
// Will they come within so many days of today? For the paper.
export function guestIsComing(city, id, days) {
  const { yearDay } = dateOf(city.gameDay);
  return waits(city, id) && DAYS[id][0] >= yearDay && DAYS[id][0] < yearDay + days;
}

// Days of help still to come, 0 when there is none.
export function helpLeft({ visitors, gameDay }, id) {
  const met = visitors.met[id];
  return HELP[id] && met !== undefined ? Math.max(0, met + HELP_DAYS - gameDay) : 0;
}
export const helpOf = (city, id) => (helpLeft(city, id) > 0 ? HELP[id] : 1);

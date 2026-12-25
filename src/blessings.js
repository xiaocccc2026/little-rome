// Asking a god for a blessing (#151): once a year, at any temple, for a
// small offering. One god of four, one gain, for a season or a little more.
// Never asking costs nothing and nobody nags. Pure rules; the buttons are on
// the temple's card (src/details-view.js).
import { ratingsOf } from './city-rating.js';
import { dateOf } from './season.js';

export const BLESSINGS = Object.freeze({
  ceres: Object.freeze({ harvest: 1.15 }), // what the farms bring in
  neptune: Object.freeze({ sales: 0.15 }), // more from every ship
  vesta: Object.freeze({ fire: 0.5 }), // the chance that a fire breaks out after all
  flora: Object.freeze({ grow: 1 }) // more houses at each step
});
export const GOD_IDS = Object.keys(BLESSINGS);
export const MOST_GROWING = 3; // houses at one step, whatever comes together
const NONE = Object.freeze({ harvest: 1, sales: 0, fire: 1, grow: 0 });
const DAYS = [[80, 150], [60, 120], [0, 90]]; // the faith of the city -> how long
export const TEMPLES = ['temple', 'small-temple'];

// `year` is the last one a god was asked in, 0 for never.
export const startingBlessing = () => ({ god: null, until: 0, year: 0 });

// The god who looks after the city today, or null.
export const blessedBy = ({ blessing, gameDay }) => (blessing?.god && gameDay < blessing.until ? blessing.god : null);
export const blessingOf = (city, what) => BLESSINGS[blessedBy(city)]?.[what] ?? NONE[what];

export const offeringFor = (city) => Math.round(20 + city.population * 0.05);
export function blessingDays(city) {
  const { score } = ratingsOf(city).find(({ id }) => id === 'faith');
  return DAYS.find(([least]) => score >= least)[1];
}
const hasTemple = ({ buildings }) => buildings.some(({ kind, complete, fire }) => TEMPLES.includes(kind) && complete !== false && !fire);

// Why not now: 'temple', 'year' or 'money'. null when a god would listen.
export function whyNoBlessing(city) {
  if (!hasTemple(city)) return 'temple';
  if (city.blessing.year >= dateOf(city.gameDay).year) return 'year';
  return city.denarii < offeringFor(city) ? 'money' : null;
}

// Returns { god, days, cost }, or null when nothing came of it.
export function askBlessing(city, god) {
  if (!Object.hasOwn(BLESSINGS, god)) throw new RangeError(`Unknown god: ${god}`);
  if (whyNoBlessing(city)) return null;
  const [days, cost] = [blessingDays(city), offeringFor(city)];
  city.denarii -= cost;
  city.blessing = { god, until: city.gameDay + days, year: dateOf(city.gameDay).year };
  return { god, days, cost };
}

const isCount = (value) => Number.isInteger(value) && value >= 0;
export const isBlessing = (blessing) => Boolean(blessing) && isCount(blessing.until) && isCount(blessing.year)
  && (blessing.god === null || Object.hasOwn(BLESSINGS, blessing.god));

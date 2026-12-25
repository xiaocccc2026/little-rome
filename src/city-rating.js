// How good is the city (#72)? Four ratings from 0 to 100, each made of
// numbers the city really has. Pure rules; the table is in docs/design.md,
// the page in src/rating-sheet.js.
//
// faith   70 homes near a temple        30 festivals held in the last year
// health  50 homes near a bathhouse     50 homes near a clinic
// safety  60 homes near a fire station  20 people with work  20 no fires in the last year
// wealth  50 how good the homes are     50 people with work  minus what the city loses a month
import { nextWorks } from './workshops.js';
import { calculateRatings } from './ratings.js';
import { homesReached, servicesOf } from './services.js';
import { unemploymentRate } from './game-state.js';
import { MAX_HOUSE_LEVEL, missingServices, surveyHomes } from './housing.js';
import { ORDER_SPECS, hasTheOne, orderChoices } from './orders.js';

export const RATINGS = ['faith', 'health', 'safety', 'wealth'];
export const CHEERS = [60, 80]; // celebrated once each, when all four are there
const YEAR = 360;
const FESTIVAL_POINTS = { small: 10, big: 15 };
const FIRE_POINTS = 10; // lost for each fire
const WORST_UNEMPLOYMENT = 0.2; // nothing left for safety from here on
const PER_RATING = 0.05; // newcomers come this much faster for each rating of 60
// What to build when homes lack it, best first.
const CARE = { faith: ['small-temple'], health: ['clinic', 'bathhouse'], safety: ['prefecture'] };
// The services that count: the great temple of the first city as well.
const serves = (services, kind) => services.has(kind === 'small-temple' ? 'temple' : kind);

const livedIn = (city) => city.residences.filter(({ residents }) => residents > 0);
export const inLastYear = (days, today) => days.filter((day) => day > today - YEAR);
const lately = (list, city) => list.filter(({ day }) => day > city.events.day - YEAR);

// The four ratings. `parts` say what each is made of: `points` out of
// `most`, and the numbers behind them.
export function ratingsOf(city) {
  const homes = livedIn(city);
  const served = servicesOf(city);
  const people = homes.length > 0;
  const care = (key, kind, most) => {
    const now = homes.filter((home) => serves(served.get(home), kind)).length;
    return { key, now, of: homes.length, points: people ? most * now / homes.length : 0, most };
  };
  const without = unemploymentRate(city);
  const percent = Math.round(without * 100);
  const held = lately(city.events.held, city);
  const fires = inLastYear(city.events.fires, city.events.day).length;
  const level = people ? homes.reduce((sum, home) => sum + home.level, 0) / homes.length : 0;
  const loss = Math.max(0, -(city.lastSettlement?.netIncome ?? 0));
  // ratings.js counts houses from 1 to 20; ours have eight levels.
  const worth = (unemployment, deficit) => calculateRatings({
    coverage: { temple: 0, theater: 0, school: 0 }, averageHousingLevel: Math.max(1, 20 * (level + 1) / (MAX_HOUSE_LEVEL + 1)),
    unemploymentRate: unemployment, deficit, peaceValue: 0, festivalCount: 0, sacrificeCount: 0, overdueTaxAmount: 0
  }).prosperity;
  const parts = {
    faith: [care('temple', 'small-temple', 70),
      { key: 'festivals', now: held.length, points: Math.min(30, held.reduce((sum, { size }) => sum + FESTIVAL_POINTS[size], 0)), most: 30 }],
    health: [care('clinic', 'clinic', 50), care('bathhouse', 'bathhouse', 50)],
    safety: [care('prefecture', 'prefecture', 60),
      { key: 'jobs', percent, points: people ? 20 * Math.max(0, 1 - without / WORST_UNEMPLOYMENT) : 0, most: 20 },
      { key: 'fires', now: fires, points: people ? Math.max(0, 20 - FIRE_POINTS * fires) : 0, most: 20 }],
    wealth: [{ key: 'homes', level: (level + 1).toFixed(1), points: people ? worth(1, 0) : 0, most: 50 },
      { key: 'jobs', percent, points: people ? 50 * (1 - without) : 0, most: 50 },
      { key: 'income', loss: Math.round(loss), points: people ? -Math.min(100, loss / 10) : 0, most: 0 }]
  };
  return RATINGS.map((id) => {
    const total = id === 'wealth' ? (people ? worth(without, loss) : 0) : parts[id].reduce((sum, { points }) => sum + points, 0);
    return { id, score: Math.max(0, Math.min(100, Math.round(total))), parts: parts[id].map((part) => ({ ...part, points: Math.round(part.points) })) };
  });
}

// Homes a new building of this kind would be the first to look after.
// What is being built, or looking for staff, counts as there.
export function uncovered(city, kind) {
  const served = servicesOf(city, { planned: true });
  return livedIn(city).filter((home) => !serves(served.get(home), kind));
}
export const careFor = (id) => CARE[id] ?? [];

// What the button beside a rating builds: { order, turn } or null. The spot
// is the one that reaches the most homes that lack it.
export function stepFor(city, id) {
  const most = (kind) => {
    const homes = uncovered(city, kind);
    return orderChoices(city, kind).reduce((best, { tiles }, turn) => {
      const count = homes.length ? homesReached(homes, kind, tiles).length : 0;
      return count > best.count ? { order: kind, turn, count } : best;
    }, { count: 0 });
  };
  const found = careFor(id).map(most).filter(({ count }) => count > 0).sort((a, b) => b.count - a.count)[0];
  if (found) return { order: found.order, turn: found.turn };
  return id === 'wealth' ? homesWant(city) : null;
}

// Better homes make the city richer: the building most of them miss.
function homesWant(city) {
  const survey = surveyHomes(city, { planned: true });
  const wanted = new Map();
  for (const home of livedIn(city).filter(({ level }) => level < MAX_HOUSE_LEVEL)) {
    for (const missing of missingServices(home, survey)) {
      const kind = Object.hasOwn(ORDER_SPECS, missing) ? missing : missing === 'temple' ? 'small-temple' : nextWorks(city, [missing]);
      if (kind) wanted.set(kind, (wanted.get(kind) ?? 0) + 1);
    }
  }
  const kinds = [...wanted].sort((a, b) => b[1] - a[1]).map(([kind]) => kind);
  const order = kinds.find((kind) => !hasTheOne(city, kind) && orderChoices(city, kind).length);
  return order ? { order, turn: 0 } : null;
}

// Word gets round: each rating of 60 brings newcomers 5% faster. Worked out
// once a day.
let known = {};
export function welcome(city) {
  if (known.city !== city || known.day !== city.gameDay || known.buildings !== city.buildings) {
    const good = ratingsOf(city).filter(({ score }) => score >= CHEERS[0]).length;
    known = { city, day: city.gameDay, buildings: city.buildings, rate: 1 + PER_RATING * good };
  }
  return known.rate;
}

// All four at 60, and later at 80: once each. Returns the mark or null.
export function takeCheer(city) {
  const mark = CHEERS.find((value) => value > city.cheered);
  if (!mark || ratingsOf(city).some(({ score }) => score < mark)) return null;
  city.cheered = mark;
  return mark;
}

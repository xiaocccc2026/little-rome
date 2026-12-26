// How content the people of a house are, 0 to 100, and what they miss (#128).
// Everything in it is something the city already has. Pure rules; the colours
// are in src/info-map.js, the table is in docs/design.md.
//
// food 20   water 15   work 15   market, faith, health, learning, shows 10 each
import { festivalOn, isCold } from './events.js';
import { unemploymentRate } from './game-state.js';
import { servicesOf } from './services.js';

const WORST_UNEMPLOYMENT = 0.2; // nothing left for work from here on
const FIRE = 30; // lost while the house is being repaired
export const MOOD_COLD = 15; // and in a winter without firewood
const FESTIVAL = 10;

// Everything moodOf looks up, once for all homes.
export const surveyMood = (city) => ({
  served: servicesOf(city), fed: city.foodStock > 0, without: unemploymentRate(city), cold: isCold(city), festival: Boolean(festivalOn(city)),
  arena: city.buildings.some(({ kind, fire, workersAssigned = 0, workersRequired = 0 }) => kind === 'arena' && !fire && workersAssigned * 2 >= workersRequired)
});

// { score, lacks }: what is missing, the worst first.
export function moodOf(city, home, survey = surveyMood(city)) {
  const has = survey.served.get(home) ?? new Set();
  const half = (one, other) => (has.has(one) ? 5 : 0) + (has.has(other) ? 5 : 0);
  const parts = [
    ['food', 20, survey.fed ? 20 : 0],
    ['water', 15, has.has('well') ? 15 : 0],
    ['work', 15, 15 * Math.max(0, 1 - survey.without / WORST_UNEMPLOYMENT)],
    ['market', 10, has.has('market') ? 10 : 0],
    ['faith', 10, has.has('temple') ? 10 : 0],
    ['health', 10, half('clinic', 'bathhouse')],
    ['learning', 10, half('school', 'library')],
    ['shows', 10, survey.arena || has.has('theater') ? 10 : 0]
  ];
  const score = parts.reduce((sum, [, , points]) => sum + points, 0)
    - (home.fire ? FIRE : 0) - (survey.cold ? MOOD_COLD : 0) + (survey.festival ? FESTIVAL : 0);
  const lacks = parts.map(([key, most, points]) => ({ key, lost: most - points })).filter(({ lost }) => lost >= 5)
    .sort((a, b) => b.lost - a.lost).map(({ key }) => key);
  return {
    score: Math.max(0, Math.min(100, Math.round(score))),
    lacks: [...(home.fire ? ['fire'] : []), ...(survey.cold ? ['cold'] : []), ...lacks]
  };
}

// The whole city: everyone counts once. 0 when nobody lives here.
export function cityMood(city) {
  const survey = surveyMood(city);
  const people = city.residences.reduce((sum, { residents }) => sum + residents, 0);
  if (!people) return 0;
  return Math.round(city.residences.reduce((sum, home) => sum + (home.residents ? moodOf(city, home, survey).score * home.residents : 0), 0) / people);
}

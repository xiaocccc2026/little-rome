// Who the people in the streets are (#54): a name, a home and a job that
// really are in the city. Pure rules; nothing is saved. Everything follows
// from where the starting homes stand, so it is the same after reopening.
import { artFor, footprintCentre } from './city-art.js';
import { createGameState, unemploymentRate } from './game-state.js';
import { PEOPLE_NAMES } from './people-names.js';
import { homesReached, isServing, tilesOfBuilding } from './services.js';
import { STROLLERS } from './street-life.js';

// A number from 0 to 2^32 out of a few small ones.
function mix(...numbers) {
  let mixed = 2166136261;
  for (const number of numbers) {
    mixed = Math.imul(mixed ^ (number + 1000), 16777619);
    mixed ^= mixed >>> 13;
  }
  return Math.imul(mixed, 1274126177) >>> 0;
}
const least = (list, score) => list.reduce((best, item) => (best === null || score(item) < score(best) ? item : best), null);

export const isWoman = (look) => /^(woman|elder-woman|child-green)/.test(look);
export const isChild = (look) => look.startsWith('child');
export const isElder = (look) => look.startsWith('elder');

const nameTaken = { man: new Set(), woman: new Set() };
function newName(sex, ...from) {
  const list = PEOPLE_NAMES[sex];
  let index = mix(...from) % list.length;
  while (nameTaken[sex].has(index)) index = (index + 1) % list.length;
  nameTaken[sex].add(index);
  return list[index];
}
// Twelve people walk the streets and nine homes are lived in on the first
// day, so three homes are families. The name goes with that first home:
// moving does not change it.
// Worked out when first asked for: the city's own rules read this file (#74).
let known = null;
export function citizens() {
  if (known) return known;
  const homes = createGameState().residences.filter(({ residents }) => residents > 0).map(({ x, y }) => [x, y]);
  known = STROLLERS.map(({ look }, index) => {
    const [x, y] = homes[index % homes.length];
    return Object.freeze({ index, look, x, y, name: newName(isWoman(look) ? 'woman' : 'man', x, y, index) });
  });
  return known;
}
// Names for those without a home here: a guard, a prefect, a recruiter.
// Never the name of one of the twelve.
export const nameOf = (look, ...from) => {
  citizens();
  const sex = isWoman(look) ? 'woman' : 'man';
  const list = PEOPLE_NAMES[sex].filter((_, index) => !nameTaken[sex].has(index));
  return list[mix(...from) % list.length];
};

const centreOf = (building) => footprintCentre(artFor(building), building.x, building.y);
const LANDMARKS = ['temple', 'theater', 'granary', 'warehouse', 'market', 'workshop', 'oil-press', 'winery', 'school', 'bathhouse', 'library', 'well', 'prefecture', 'small-temple', 'clinic', 'arena', 'fountain', 'circus', 'lighthouse'];

// The building nearest to a tile, to say where something is.
export function placeNear(city, x, y) {
  const landmarks = city.buildings.filter(({ kind, complete }) => LANDMARKS.includes(kind) && complete !== false);
  return least(landmarks, (building) => {
    const at = centreOf(building);
    return Math.hypot(at.x - x, at.y - y);
  })?.kind ?? 'temple';
}

function homeOf(city, { x, y, index }) {
  // Married (#114): one of the two moved in with the other.
  const couple = city.stories.families.couples.find(({ b }) => b === index);
  if (couple) return homeOf(city, citizens()[couple.a]);
  const lived = city.residences.filter(({ residents }) => residents > 0);
  const first = lived.find((home) => home.x === x && home.y === y);
  if (first) return { home: first, moved: false };
  // Taken down: the same other home every time, as long as that one stands.
  return { home: least(lived, (home) => mix(home.x, home.y, index)), moved: true };
}

// Where someone from this home works: a building's kind, or null for
// someone still looking. As many are looking as the city has out of work.
function workOf(city, home, index) {
  // Someone who changed jobs keeps the new one while that place is open (#114).
  const chosen = city.stories.families.jobs[index];
  const pick = (places) => (places.length ? places[mix(home.x, home.y, index, 7) % places.length].kind : null);
  const open = city.buildings.filter(({ fire, complete }) => !fire && complete !== false);
  if (open.some(({ kind, public: isPublic, workersAssigned }) => kind === chosen && (!isPublic || workersAssigned > 0))) return chosen;
  if (home.workersRecruited > 0 && index % 2 === 0) {
    const staffed = pick(open.filter(({ workersAssigned }) => workersAssigned > 0));
    if (staffed) return staffed;
  }
  if (mix(home.x, home.y, index) % 100 < unemploymentRate(city) * 100) return null;
  // Only where somebody works: a well, the arch and a statue give no jobs
  // (#108). What stood on the first day has none written down, but has them.
  return pick(open.filter((building) => !building.public && building.jobs !== 0 && building.kind !== 'well'));
}

// { name, home, moved, near, job }: `job` is { is: 'work', at }, or
// { is: 'looking' | 'elder' | 'pupil' | 'child' }. null in an empty city.
export function citizenOf(city, index) {
  const citizen = citizens()[index];
  const { home, moved } = homeOf(city, citizen);
  if (!home) return null;
  const job = () => {
    if (isElder(citizen.look)) return { is: 'elder' };
    if (isChild(citizen.look) && city.stories.families.left[index] !== undefined) {
      const at = workOf(city, home, index);
      return at ? { is: 'work', at, learns: true } : { is: 'looking' };
    }
    if (isChild(citizen.look)) {
      const inSchool = city.buildings.some((building) => building.kind === 'school' && isServing(building)
        && homesReached([home], 'school', tilesOfBuilding(building)).length);
      return { is: inSchool ? 'pupil' : 'child' };
    }
    const at = workOf(city, home, index);
    return at ? { is: 'work', at } : { is: 'looking' };
  };
  return { name: citizen.name, home, moved, near: placeNear(city, home.x, home.y), job: job() };
}

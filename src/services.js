// Who looks after which house (#43). The coverage itself is worked out by
// water.js, education.js and health.js; this file only speaks their
// language: they want an id on everything and no negative coordinates,
// while the city starts at -4 and its farms lie lower still. A building
// hands in every tile it stands on, so distance counts from the nearest
// one, not from a corner. Pure rules.
import { artFor, footprint } from './city-art.js';
import { calculateEducationCoverage } from './education.js';
import { calculateHealthCoverage } from './health.js';
import { calculateWaterCoverage } from './water.js';

// How far each building reaches, in tiles walked along the grid. The
// temple, theater and market cannot be ordered, so they reach far. Prefects
// keep fires away (#44, src/events.js); no house level needs them.
export const SERVICE_RANGE = {
  well: 6, market: 16, temple: 16, school: 8, bathhouse: 8, library: 9, theater: 16, prefecture: 8,
  'small-temple': 8, clinic: 8 // (#72)
};
export const SERVICES = Object.keys(SERVICE_RANGE);
const SHIFT = 40; // moves the whole map into positive numbers

const near = (homes, spots, range) => ({
  coveredHousing: homes.filter((home) => spots
    .some((spot) => Math.abs(home.x - spot.x) + Math.abs(home.y - spot.y) <= range)).map(({ id }) => id)
});
const education = (type) => (homes, spots, range) =>
  calculateEducationCoverage(homes, spots.map((spot) => ({ ...spot, type, range })));
const COVERAGE = {
  // A well is a small fountain with its own reach.
  well: (homes, spots, range) => calculateWaterCoverage(homes, spots.map((spot) => ({ ...spot, type: 'fountain', range }))),
  school: education('school'),
  library: education('library'),
  theater: education('theater'),
  bathhouse: (homes, spots, range) =>
    calculateHealthCoverage(homes, spots.map((spot) => ({ ...spot, type: 'bathhouse', coverageRange: range }))).bathhouse,
  market: near,
  temple: near,
  prefecture: near,
  'small-temple': near,
  clinic: (homes, spots, range) =>
    calculateHealthCoverage(homes, spots.map((spot) => ({ ...spot, type: 'clinic', coverageRange: range }))).doctor
};

// The homes a building of this kind reaches from these tiles.
export function homesReached(homes, kind, tiles) {
  const housing = homes.map(({ x, y }, index) => ({ id: `home-${index}`, x: x + SHIFT, y: y + SHIFT }));
  const spots = tiles.map(([x, y], index) => ({ id: `tile-${index}`, x: x + SHIFT, y: y + SHIFT }));
  const { coveredHousing } = COVERAGE[kind](housing, spots, SERVICE_RANGE[kind]);
  return coveredHousing.map((id) => homes[Number((id.id ?? id).slice(5))]);
}

export const tilesOfBuilding = (building) => footprint(artFor(building), building.x, building.y);

// Every tile a building of this kind reaches, for the map.
export function tilesReached(kind, tiles) {
  const range = SERVICE_RANGE[kind];
  const reached = new Map();
  for (const [x, y] of tiles) {
    for (let dx = -range; dx <= range; dx += 1) {
      const rest = range - Math.abs(dx);
      for (let dy = -rest; dy <= rest; dy += 1) reached.set(`${x + dx},${y + dy}`, [x + dx, y + dy]);
    }
  }
  return [...reached.values()];
}

// Open for visitors: finished, not burnt, and at least half its staff has come.
export const isServing = (building) => Object.hasOwn(SERVICE_RANGE, building.kind) && building.complete !== false && !building.fire
  && (building.workersAssigned ?? 0) * 2 >= (building.workersRequired ?? 0);

// Map of home -> Set of the services it gets. `planned` also counts
// what is still being built or looking for staff.
export function servicesOf(city, { planned = false } = {}) {
  const served = new Map(city.residences.map((home) => [home, new Set()]));
  const add = (kind, tiles) => homesReached(city.residences, kind, tiles)
    .forEach((home) => {
      served.get(home).add(kind);
      if (kind === 'small-temple') served.get(home).add('temple'); // as good as the great one for a house (#72)
    });
  for (const building of city.buildings) {
    if (planned ? Object.hasOwn(SERVICE_RANGE, building.kind) : isServing(building)) add(building.kind, tilesOfBuilding(building));
  }
  if (planned) city.projects.filter(({ kind }) => Object.hasOwn(SERVICE_RANGE, kind)).forEach(({ kind, tiles }) => add(kind, tiles));
  return served;
}

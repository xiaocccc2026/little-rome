// Who looks after which house (#43). The coverage itself is worked out by
// water.js, education.js and health.js; this file only speaks their
// language: they want an id on everything and no negative coordinates,
// while the city starts at -4 and its farms lie lower still. A building
// hands in every tile it stands on, so distance counts from the nearest
// one, not from a corner. Pure rules.
import { isBesideWater } from './aqueduct.js';
import { artFor, footprint } from './city-art.js';
import { calculateEducationCoverage } from './education.js';
import { calculateHealthCoverage } from './health.js';
import { calculateWaterCoverage } from './water.js';

// How far each building reaches, in tiles walked along the grid. The
// temple and market cannot be ordered and a city has one theater, so they
// reach far. Prefects
// keep fires away (#44, src/events.js); no house level needs them.
export const SERVICE_RANGE = {
  well: 6, market: 16, temple: 16, school: 8, bathhouse: 8, library: 9, theater: 16, prefecture: 8,
  'small-temple': 8, clinic: 8, // (#72)
  fountain: 10 // water like a well, once the aqueduct reaches it (#73)
};
const WET_BATHHOUSE = 12; // with running water
export const rangeOf = ({ kind, wet }) => (kind === 'bathhouse' && wet ? WET_BATHHOUSE : SERVICE_RANGE[kind]);
export const SERVICES = Object.keys(SERVICE_RANGE);
const SHIFT = 40; // moves the whole map into positive numbers

const near = (homes, spots, range) => ({
  coveredHousing: homes.filter((home) => spots
    .some((spot) => Math.abs(home.x - spot.x) + Math.abs(home.y - spot.y) <= range)).map(({ id }) => id)
});
const education = (type) => (homes, spots, range) =>
  calculateEducationCoverage(homes, spots.map((spot) => ({ ...spot, type, range })));
const water = (homes, spots, range) => calculateWaterCoverage(homes, spots.map((spot) => ({ ...spot, type: 'fountain', range })));
const COVERAGE = {
  well: water, // a small fountain with its own reach
  fountain: water,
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
export function homesReached(homes, kind, tiles, range = SERVICE_RANGE[kind]) {
  const housing = homes.map(({ x, y }, index) => ({ id: `home-${index}`, x: x + SHIFT, y: y + SHIFT }));
  const spots = tiles.map(([x, y], index) => ({ id: `tile-${index}`, x: x + SHIFT, y: y + SHIFT }));
  const { coveredHousing } = COVERAGE[kind](housing, spots, range);
  return coveredHousing.map((id) => homes[Number((id.id ?? id).slice(5))]);
}

export const tilesOfBuilding = (building) => footprint(artFor(building), building.x, building.y);

// Every tile a building of this kind reaches, for the map.
export function tilesReached(kind, tiles, range = SERVICE_RANGE[kind]) {
  const reached = new Map();
  for (const [x, y] of tiles) {
    for (let dx = -range; dx <= range; dx += 1) {
      const rest = range - Math.abs(dx);
      for (let dy = -rest; dy <= rest; dy += 1) reached.set(`${x + dx},${y + dy}`, [x + dx, y + dy]);
    }
  }
  return [...reached.values()];
}

// Open for visitors: finished, not burnt, and at least half its staff has
// come. A fountain needs its water as well.
export const isServing = (building) => Object.hasOwn(SERVICE_RANGE, building.kind) && building.complete !== false && !building.fire
  && (building.kind !== 'fountain' || building.wet === true)
  && (building.workersAssigned ?? 0) * 2 >= (building.workersRequired ?? 0);

// Map of home -> Set of the services it gets. `planned` also counts
// what is still being built or looking for staff.
export function servicesOf(city, { planned = false } = {}) {
  const served = new Map(city.residences.map((home) => [home, new Set()]));
  const add = (kind, tiles, range) => homesReached(city.residences, kind, tiles, range)
    .forEach((home) => {
      served.get(home).add(kind);
      if (kind === 'fountain') served.get(home).add('well');
      if (kind === 'small-temple') served.get(home).add('temple'); // as good as the great one for a house (#72)
    });
  for (const building of city.buildings) {
    const there = planned ? Object.hasOwn(SERVICE_RANGE, building.kind) && (building.kind !== 'fountain' || building.wet) : isServing(building);
    if (there) add(building.kind, tilesOfBuilding(building), rangeOf(building));
  }
  if (planned) city.projects.filter(({ kind, tiles }) => Object.hasOwn(SERVICE_RANGE, kind) && (kind !== 'fountain' || isBesideWater(city, tiles)))
    .forEach(({ kind, tiles }) => add(kind, tiles));
  return served;
}

// Turning the whole city into a save and back (#6). Storage itself is
// src/save.js; this file only knows what a valid city looks like.
import { CITY_ART, artFor } from './city-art.js';
import { createGameState, populationOf } from './game-state.js';
import { ORDER_COSTS } from './orders.js';

const SPEEDS = [0.25, 0.5, 1, 2, 3, 5];

// Population is not stored: it is always the sum of the residents.
export function serializeCity(city) {
  const { population, ...state } = city;
  return JSON.parse(JSON.stringify(state));
}

const fail = (what) => { throw new Error(`Save data is invalid: ${what}`); };
const isAmount = (value) => Number.isFinite(value) && value >= 0;
const isTile = (tile) => Array.isArray(tile) && tile.length === 2 && tile.every(Number.isInteger);
const isPlaced = (item) => item && Number.isInteger(item.x) && Number.isInteger(item.y);

// Saves up to version 2 held a handful of numbers. They get the starting
// layout, with the saved number of people living in it.
function upgradeOldState(old) {
  if (!Number.isFinite(old.funds) || !isAmount(old.population)) fail('funds or population');
  const city = createGameState();
  city.denarii = old.funds;
  if (old.speed !== undefined) city.speedScale = old.speed;
  if (old.paused !== undefined) city.paused = old.paused;
  city.gameDay = old.gameDay ?? 1;
  city.elapsedGameSeconds = (city.gameDay - 1) * 60;
  if (isAmount(old.warehouseStock)) city.warehouseStock = old.warehouseStock;
  if (isAmount(old.foodStock)) city.foodStock = old.foodStock;
  let difference = Math.round(old.population) - city.population;
  for (const home of city.residences) {
    const change = Math.max(-home.residents, Math.min(home.capacity - home.residents, difference));
    home.residents += change;
    difference -= change;
  }
  return city;
}

export function restoreCity(saved) {
  if (!saved || typeof saved !== 'object') fail('empty');
  const state = Array.isArray(saved.residences)
    ? { ...createGameState(), ...JSON.parse(JSON.stringify(saved)) }
    : upgradeOldState(saved);
  if (!Number.isFinite(state.denarii)) fail('money');
  if (!SPEEDS.includes(state.speedScale) || typeof state.paused !== 'boolean') fail('speed');
  if (!Number.isInteger(state.gameDay) || state.gameDay < 1 || !isAmount(state.elapsedGameSeconds)) fail('date');
  if (!isAmount(state.warehouseStock) || !isAmount(state.foodStock)) fail('stock');
  for (const list of ['roads', 'residences', 'buildings', 'walls', 'projects']) {
    if (!Array.isArray(state[list]) || !state[list].every(isPlaced)) fail(list);
  }
  if (!state.residences.every((home) => isAmount(home.residents) && isAmount(home.capacity))) fail('residents');
  if (![...state.buildings.map((building) => artFor(building)), ...state.walls.map(({ kind }) => kind)]
    .every((art) => Object.hasOwn(CITY_ART, art))) fail('unknown building');
  if (!state.buildings.some(({ kind }) => kind === 'market')
    || !state.buildings.some(({ kind }) => kind === 'warehouse')) fail('missing building');
  if (!state.projects.every((project) => Object.hasOwn(ORDER_COSTS, project.kind) && isTile(project.access)
    && Array.isArray(project.tiles) && project.tiles.length > 0 && project.tiles.every(isTile)
    && isAmount(project.progress))) fail('projects');
  state.population = populationOf(state);
  return state;
}

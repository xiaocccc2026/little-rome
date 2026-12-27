// Turning the whole city into a save and back (#6). Storage itself is
// src/save.js; this file only knows what a valid city looks like.
import { artFor, hasArt } from './city-art.js';
import { SECONDS_PER_DAY, createGameState, populationOf } from './game-state.js';
import { CHEERS } from './city-rating.js';
import { isChronicle } from './chronicle.js';
import { eventsFromNow, isEvents } from './events.js';
import { fillGoals, goalsMetBefore, mostPeopleIn } from './guidance.js';
import { MAX_HOUSE_LEVEL, capacityOf, startingHouseLevel } from './housing.js';
import { isHarbour, skipPastShips } from './harbour.js';
import { isRoutes, routesFromNow } from './neighbours.js';
import { isPetitions } from './petitions.js';
import { isBlessing } from './blessings.js';
import { isGuild } from './guild.js';
import { isPolicies } from './policies.js';
import { DIFFICULTY_IDS, SCENARIO_IDS } from './scenarios.js';
import { isDistrict, wallsFit } from './districts.js';
import { isDecor } from './decor.js';
import { isBlueprint, keepFitting } from './blueprint.js';
import { cleanName } from './postcard.js';
import { isRecord, startingRecord } from './record.js';
import { ORDER_COSTS, ORDER_SPECS, springFor, updateWater } from './orders.js';
import { FIXED_ROUTE_TILES } from './street-life.js';
import { isStories } from './stories.js';
import { isDiary } from './diary.js';
import { GOODS } from './trade.js';
import { isSenate } from './senate.js';
import { isVisitors, visitorsFromNow } from './visitors.js';
import { isWorksState, startWorks } from './workshops.js';
import { isYearbook } from './yearbook.js';
import { isVilla } from './villa.js';

const SPEEDS = [0.25, 0.5, 1, 2, 3, 5];

// Population is not stored: it is always the sum of the residents.
export function serializeCity(city) {
  const { population, ...state } = city;
  return JSON.parse(JSON.stringify(state));
}

// What a save writes (#202). While the story is open the town on screen
// is the story's, which is not a city that can be saved at all (its
// broken houses carry `fire: true`, and restoreCity refuses them); the
// player's own city, put aside when the story opened, is what goes to
// the save place instead. `aside` is that city as { state, population },
// or null when the live city is the player's.
export function saveSnapshot(city, aside) {
  if (aside) {
    return { state: aside.state, summary: { population: aside.population, budget: aside.state.denarii } };
  }
  return { state: serializeCity(city), summary: { population: city.population, budget: city.denarii } };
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
  city.opening = null; // an old save is an old city (#164), with its old homes
  for (const home of city.residences) { home.level = startingHouseLevel(home); home.capacity = capacityOf(home); }
  city.denarii = old.funds;
  if (old.speed !== undefined) city.speedScale = old.speed;
  if (old.paused !== undefined) city.paused = old.paused;
  city.gameDay = old.gameDay ?? 1;
  if (isAmount(old.warehouseStock)) city.stock.pottery = old.warehouseStock;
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
  if (!saved.built && Array.isArray(saved.residences)) {
    // Up to v0.2.54 every house said level 1 and nobody kept count of orders.
    const start = createGameState();
    for (const home of state.residences) home.level = startingHouseLevel(home);
    state.built = {
      ...start.built,
      housing: Math.max(0, state.residences.length - start.residences.length),
      farm: Math.max(0, state.buildings.length - start.buildings.length)
    };
  }
  // Saves from before year two (#1) have no counts for the new orders.
  state.built = { ...createGameState().built, ...state.built };
  // Up to v0.2.60 a save only said how many goals were done (#43).
  if (!Array.isArray(saved.goalsMet)) state.goalsMet = goalsMetBefore(state.goalsDone ?? 0);
  delete state.goalsDone;
  // Up to v0.2.60 the warehouse held one number, all of it pottery (#42).
  if ('warehouseStock' in state) {
    if (!isAmount(state.warehouseStock)) fail('stock');
    if (!saved.stock) state.stock.pottery = state.warehouseStock;
    delete state.warehouseStock;
  }
  // Up to v0.2.68 there was no oil, and nothing was kept back (#53).
  const fresh = createGameState();
  state.stock = { ...fresh.stock, oil: 0, ...state.stock };
  if (state.harbour?.orders) {
    for (const good of Object.keys(GOODS)) {
      if (state.harbour.orders[good] === undefined || state.harbour.orders[good]) {
        state.harbour.orders[good] = { ...fresh.harbour.orders[good], ...state.harbour.orders[good] };
      }
    }
  }
  if (!SCENARIO_IDS.includes(state.scenario) || !DIFFICULTY_IDS.includes(state.difficulty)) fail('scenario'); // none before v0.2.76: the first start
  // None before #164: an old city, not a new opening. The fresh defaults
  // above would otherwise lend it the new start's festival rule.
  if (!('opening' in saved)) state.opening = null;
  if (state.opening !== null && state.opening !== 'firstTen') fail('opening');
  if (!Number.isFinite(state.denarii)) fail('money');
  if (!SPEEDS.includes(state.speedScale) || typeof state.paused !== 'boolean') fail('speed');
  if (!Number.isInteger(state.gameDay) || state.gameDay < 1 || !isAmount(state.elapsedGameSeconds)) fail('date');
  if (!state.stock || !Object.keys(createGameState().stock).every((good) => isAmount(state.stock[good]))
    || !isAmount(state.foodStock)) fail('stock');
  if (state.harbour) state.harbour.autoWheat ??= false; // none before #179: off
  if (!isHarbour(state.harbour)) fail('harbour');
  if (!saved.routes) routesFromNow(state); // no neighbours before v0.2.90 (#106)
  for (const town of Object.values(state.routes.towns ?? {})) town.paved ??= false; // ways that were never paved
  if (!isRoutes(state.routes)) fail('routes');
  for (const list of ['roads', 'residences', 'buildings', 'walls', 'projects']) {
    if (!Array.isArray(state[list]) || !state[list].every(isPlaced)) fail(list);
  }
  // Somebody walks these for ever; the map cannot be drawn without them (#103).
  const paved = new Set(state.roads.map(({ x, y }) => `${x},${y}`));
  if (![...FIXED_ROUTE_TILES].every((tile) => paved.has(tile))) fail('roads');
  if (!state.residences.every((home) => isAmount(home.residents) && isAmount(home.capacity)
    && Number.isInteger(home.level) && home.level >= 0 && home.level <= MAX_HOUSE_LEVEL)) fail('residents');
  // A noble villa (#175); none in an old save, which is a city without one.
  if (!state.residences.every(isVilla)) fail('villa');
  if (state.residences.filter((home) => home.villa).length > 4) fail('villa');
  if (!Object.keys(ORDER_COSTS).every((kind) => isAmount(state.built[kind])) || !state.goalsMet.every((id) => typeof id === 'string')) fail('goals');
  // Better houses hold more people since #43. Nobody moves, no house changes.
  for (const home of state.residences) home.capacity = capacityOf(home);
  // Pending pictures (src/city-art.js) are known buildings too: a save
  // with a school in it must load before the school picture arrives.
  if (![...state.buildings.map((building) => artFor(building)), ...state.walls.map(({ kind }) => kind)]
    .every((art) => hasArt(art))) fail('unknown building');
  if (!state.buildings.some(({ kind }) => kind === 'market')
    || !state.buildings.some(({ kind }) => kind === 'warehouse')) fail('missing building');
  if (!state.projects.every((project) => Object.hasOwn(ORDER_COSTS, project.kind) && isTile(project.access)
    && Array.isArray(project.tiles) && project.tiles.length > 0 && project.tiles.every(isTile)
    && (!isDistrict(project.kind) || (Array.isArray(project.streets) && project.streets.every(isTile)))
    && isAmount(project.progress))) fail('projects');
  if (!state.projects.every(({ kind, paid }) => (ORDER_SPECS[kind].stages
    ? Number.isInteger(paid) && paid >= 1 && paid <= ORDER_SPECS[kind].stages : paid === undefined))) fail('projects');
  if (!wallsFit(state)) fail('walls');
  // Before v0.2.86 there was no spring (#73).
  if (!saved.spring) state.spring = springFor(state);
  if (!isTile(state.spring) || !Array.isArray(state.aqueducts) || !state.aqueducts.every(isPlaced)) fail('aqueduct');
  if (!isDecor(state.decor)) fail('decor'); // none before #111
  if (!isBlueprint(state.blueprint)) fail('blueprint'); // none before #156: the empty list
  // A lighthouse from the draft (#173) has no upkeep written on it yet.
  for (const building of state.buildings) {
    const upkeep = ORDER_SPECS[building.kind]?.monthlyMaintenance;
    if (upkeep && building.monthlyMaintenance === undefined && !building.public) building.monthlyMaintenance = upkeep;
  }
  updateWater(state);
  startWorks(state);
  if (!isWorksState(state)) fail('workshops');
  state.blueprint = keepFitting(state, state.blueprint); // what no longer fits is dropped (#156)
  state.population = populationOf(state);
  // Up to v0.2.69 nobody counted how many people there ever were.
  state.mostPeople = saved.mostPeople ?? Math.max(mostPeopleIn(state), state.population);
  if (!isAmount(state.mostPeople)) fail('title');
  if (state.endingDay !== null && !(Number.isInteger(state.endingDay) && state.endingDay >= 1)) fail('ending');
  if (!saved.events) eventsFromNow(state);
  // Before v0.2.79 nobody kept the festivals and fires of the year (#72).
  Object.assign(state.events, { held: state.events.held ?? [], fires: state.events.fires ?? [] });
  if (!isEvents(state.events)) fail('events');
  if (!isPetitions(state.petitions)) fail('petitions'); // none before v0.2.82 (#74): nobody has asked yet
  state.stories = { ...fresh.stories, ...state.stories }; // none before #114: life begins today
  if (!isStories(state.stories)) fail('stories');
  if (!saved.diary) state.diary.arch = state.built?.arch > 0; // none before #160; an old arch is no news today
  if (!isDiary(state.diary)) fail('diary');
  if (!isPolicies(state.policies) || !isSenate(state.senate)) fail('city hall'); // none before #116: all as usual
  if (!isBlessing(state.blessing)) fail('blessing'); // none before #151: nobody has asked yet
  if (!isGuild(state.guild)) fail('guild'); // none before #150: nothing learnt
  if (state.cheered !== 0 && !CHEERS.includes(state.cheered)) fail('ratings');
  if (!saved.visitors) visitorsFromNow(state); // before v0.2.72 (#56)
  if (!isVisitors(state.visitors)) fail('visitors');
  if (!saved.record) state.record = startingRecord(state.gameDay); // before v0.2.81 (#75)
  if (!isRecord(state.record)) fail('record');
  state.name = cleanName(state.name); // none before v0.2.83 (#76)
  state.chronicle ??= null; // before v0.2.68 (#55)
  if (!isChronicle(state.chronicle)) fail('chronicle');
  state.yearbook ??= null; // before the year report (#129)
  if (!isYearbook(state.yearbook)) fail('yearbook');
  if (![...state.residences, ...state.buildings].every(({ fire }) => fire === undefined
    || (Number.isInteger(fire?.day) && Number.isInteger(fire.until)))) fail('fire');
  // The date is what counts: days were longer up to v0.2.54.
  if (Math.floor(state.elapsedGameSeconds / SECONDS_PER_DAY) + 1 !== state.gameDay) {
    state.elapsedGameSeconds = (state.gameDay - 1) * SECONDS_PER_DAY;
  }
  if (!saved.harbour) skipPastShips(state);
  // Up to v0.2.64 there were no titles: an old city gets its own quietly (#45).
  if (!('endingDay' in saved)) fillGoals(state);
  return state;
}

// The one city state the screen reads and the rules update (#4).
// Roads, residences and buildings live here too, so the screen, the
// monthly settlement and (next, #5/#6) building and saving all read
// the same city instead of each keeping its own copy of the layout.
// Rendering lives in main.js; money, food and immigration rules live in
// economy.js / migration.js / warehouse-stock.js and are wired in here so
// there is a single copy of each rule. City coordinates throughout;
// the screen's iso x is city x + 4.

import { SPRING } from './aqueduct.js';
import { FOOD } from './balance.js';
import { startingWalls } from './districts.js';
import { SCENARIOS, difficultyOf, harvestOf, scenarioOf } from './scenarios.js';
import { blessingOf, startingBlessing } from './blessings.js';
import { craftOf, startingGuild } from './guild.js';
import { startingEvents } from './events.js';
import { startingPetitions } from './petitions.js';
import { settleMonth } from './economy.js';
import { calculateMigration } from './migration.js';
import { capacityOf, startingHouseLevel } from './housing.js';
import { villaDone } from './city-art.js';
import { helpOf } from './guests.js';
import { harvestFactor } from './harvests.js';
import { startingStories } from './stories.js';
import { startingDiary } from './diary.js';
import { startingRoutes } from './neighbours.js';
import { startingHarbour } from './trade.js';
import { policyOf, startingPolicies, turnPolicies } from './policies.js';
import { startingRecord } from './record.js';
import { startingSenate } from './senate.js';
import { startingVisitors } from './visitors.js';
import { startingStock } from './warehouse-stock.js';
import { startWorks } from './workshops.js';

// The calendar (#8): one day lasts this long at 1x, so a month is a
// minute and a season three. Walking speed is set apart, in main.js.
const SECONDS_PER_DAY = 2;

// The starting city's fixed workplaces (farms, market, workshop, warehouse,
// dock, construction) on top of the staffed public facilities. Buildings
// the player adds (#5) carry their own `jobs`.
const FIXED_JOBS = SCENARIOS.road.jobs;
// Food, from docs/data-standards.md: a wheat farm brings in 19.2 loads of
// 100 a year, a person eats half a unit a month, a granary holds 2400.
// Vineyards make wine, which is not food.
const MONTHLY_FOOD_PER_FARM = FOOD.farm;
// A vegetable farm brings in 9.6 loads a year where wheat brings 19.2
// (docs/data-standards.md), so half the food for the same ten workers.
const MONTHLY_FOOD_PER_VEGETABLE_FARM = FOOD.vegetableFarm;
const FOOD_PER_RESIDENT_MONTH = FOOD.person;
const GRANARY_CAPACITY = 2400;

// Starting road network, as segments. The x=19 column bridges the
// river to the road to Rome; the rest is the town grid.
function startingRoads() {
  const roads = [];
  const seen = new Set();
  const add = (x, y) => {
    const key = `${x},${y}`;
    if (!seen.has(key)) { seen.add(key); roads.push({ x, y }); }
  };
  for (let x = -2; x <= 19; x += 1) add(x, 6);
  for (let y = 2; y <= 9; y += 1) add(5, y);
  for (let y = 5; y <= 8; y += 1) add(9, y);
  for (let x = 5; x <= 11; x += 1) add(x, 9);
  add(8, 4); add(9, 4);
  for (let y = 3; y <= 22; y += 1) add(19, y);
  return roads;
}

// Starting residences: [x, y, residents]. Nine occupied houses hold
// the starting people (186 in the old town, 60 on the road to Rome
// since #164); the rest are empty plots immigrants fill. `total`
// spreads that many people over the same nine houses instead, and
// `maxLevel` caps how fine any starting home may look.
function startingResidences(total = null, maxLevel = Infinity) {
  const homes = [
    [3,5,21],[4,4,21],[6,5,21],[7,4,21],[3,7,21],
    [4,8,20],[6,8,20],[7,7,20],[8,3,21],
    [2,5,0],[2,7,0],[4,3,0],[4,5,0],[4,7,0],
    [6,4,0],[6,7,0],[4,2,0],[8,8,0],[8,5,0],
    [8,7,0],[10,5,0],[10,8,0],[6,10,0],[7,10,0],
    [7,8,0],[10,7,0],[11,7,0],[12,7,0],[13,7,0],
    [0,4,0],[1,3,0],[0,8,0],[2,10,0],[4,10,0],
    [7,11,0],[10,3,0],[11,3,0],[12,4,0],[14,8,0],[8,10,0]
  ];
  const lived = homes.filter(([, , residents]) => residents > 0).length;
  return homes.map(([x, y, usual], index) => {
    const residents = total === null || usual === 0 ? usual : Math.floor(total / lived) + (index < total % lived ? 1 : 0);
    const level = Math.min(maxLevel, startingHouseLevel({ x, y }));
    return { x, y, residents, capacity: capacityOf({ level }), level, workersRecruited: 0, buildersAssigned: 0 };
  });
}

// Starting buildings. x, y is the front tile (see city-art.js). Public
// buildings recruit staff and cost monthly maintenance; the market is a
// construction site until builders, who stop at `access`, finish it.
function startingBuildings() {
  return [
    // Staff and upkeep follow src/public.js (data-standards): the
    // temple needs 2 people, not 6; the theater still needs 8, so the
    // theaterStaff goal is unchanged. Four fewer jobs out of 236 fixed
    // ones does not move unemployment; upkeep drops 2 a month.
    { kind: 'temple', x: 2, y: 2, public: true, workersRequired: 2, workersAssigned: 0, monthlyMaintenance: 1 },
    { kind: 'theater', x: -1, y: 5, public: true, workersRequired: 8, workersAssigned: 0, monthlyMaintenance: 1 },
    { kind: 'granary', x: 7, y: 2 },
    { kind: 'warehouse', x: 3, y: 9 },
    { kind: 'workshop', x: 17, y: 8 },
    { kind: 'dock', x: 12, y: 16 },
    { kind: 'market', x: 15, y: 5, complete: false, progress: 0, access: [14, 6] },
    { kind: 'wheat-farm', x: 23, y: 1 },
    { kind: 'vineyard', x: -6, y: 11 }
  ];
}

// `scenario` is how the city begins (#58, src/scenarios.js).
function createGameState(scenario = 'road') {
  const start = SCENARIOS[scenario];
  if (!start) throw new RangeError(`Unknown start: ${scenario}`);
  const city = {
    scenario,
    // The first-ten-minutes opening (#164), new road cities only. Null in
    // every other start and in a save from before it, so an old city keeps
    // its festivals and is never sent back through the opening.
    opening: scenario === 'road' ? 'firstTen' : null,
    difficulty: 'usual', // src/difficulty.js
    name: '', // what the player calls it (#76)
    denarii: start.denarii,
    population: start.residents ?? 186,
    gameDay: 1,
    elapsedGameSeconds: 0,
    speedScale: 1,
    paused: false,
    taxRatePercent: start.taxRatePercent,
    deficitMonths: 0,
    stock: startingStock(), // the warehouse, good by good (src/warehouse-stock.js)
    harbour: startingHarbour(), // the player's orders for the merchant ship (src/harbour.js)
    routes: startingRoutes(), // the towns down the road (src/neighbours.js)
    foodStock: start.food,
    lastSettlement: null,
    roads: startingRoads(),
    residences: startingResidences(start.residents, start.maxHouseLevel),
    buildings: startingBuildings().filter(({ kind }) => start.theater || kind !== 'theater'),
    walls: start.walls ? startingWalls() : [],
    spring: [...SPRING], // where the water comes from (src/aqueduct.js)
    aqueducts: [], // its pieces, { x, y, wet }
    projects: [], // building sites the player ordered (src/orders.js)
    blueprint: [], // drawn first, built later: { kind, x, y } (src/blueprint.js, #156)
    decor: [], // flower beds and the like, { kind, x, y } (src/decor.js)
    immigrantsArrived: 0, // households, not people
    built: { road: 0, housing: 0, farm: 0, 'vegetable-farm': 0, school: 0, bathhouse: 0, library: 0, well: 0, prefecture: 0, 'small-temple': 0, clinic: 0, theater: 0,
      'clay-pit': 0, workshop: 0, 'olive-farm': 0, 'oil-press': 0, vineyard: 0, winery: 0, arch: 0, 'district-north': 0, 'district-south': 0, 'city-wall': 0, statue: 0,
      arena: 0, fountain: 0, aqueduct: 0, lighthouse: 0, circus: 0 }, // orders finished
    deliveries: [], // carts on the road (src/workshops.js)
    chronicle: null, // the monthly paper (src/chronicle.js), begun by main.js
    yearbook: null, // the year report (src/yearbook.js), begun by main.js (#129)
    visitors: startingVisitors(), // the poet, the merchant, the veteran (src/visitors.js)
    record: startingRecord(), // what badges look back on (src/codex.js)
    events: startingEvents(), // festivals, winter, fire (src/events.js)
    petitions: startingPetitions(), // what the people ask for (src/petitions.js)
    stories: startingStories(), // what happens to people by itself (src/stories.js)
    diary: startingDiary(), // and what they wrote down of it (src/diary.js)
    policies: startingPolicies(), // tax, rations, festivals (src/policies.js)
    senate: startingSenate(), // what Rome asks for (src/senate.js)
    blessing: startingBlessing(), // the god who was asked this year (src/blessings.js)
    guild: startingGuild(), // the crafts the city knows (src/guild.js, #150)
    goalsMet: [], // ids, src/guidance.js
    cheered: 0, // the mark all four ratings were celebrated at (src/city-rating.js)
    mostPeople: start.residents ?? 186, // ever, for the title (src/titles.js)
    endingDay: null // when the first game ended (src/titles.js)
  };
  if (start.ships > 1) city.harbour.sales = []; // what the last goal counts
  startWorks(city);
  return city;
}

// People live in houses; the population is always their sum.
function populationOf(city) {
  return city.residences.reduce((sum, home) => sum + home.residents, 0);
}

function buildingOf(city, kind) {
  return city.buildings.find((building) => building.kind === kind);
}

function foodPerMonth(city) {
  const wheat = city.buildings.filter(({ kind }) => kind === 'wheat-farm').length;
  const vegetables = city.buildings.filter(({ kind }) => kind === 'vegetable-farm').length;
  const produced = wheat * MONTHLY_FOOD_PER_FARM + vegetables * MONTHLY_FOOD_PER_VEGETABLE_FARM;
  // The mill and pickling (#150): more brought in, less eaten.
  return {
    produced: produced * harvestOf(city) * craftOf(city, 'harvest'),
    eaten: city.population * FOOD_PER_RESIDENT_MONTH * policyOf(city, 'rations').eats * craftOf(city, 'eaten')
  };
}

// Half the people work.
function unemploymentRate(city, facilityJobs = city.buildings
  .reduce((sum, building) => sum + (building.workersRequired ?? 0), 0)) {
  const workingPopulation = Math.max(1, Math.floor(city.population / 2));
  const addedJobs = city.buildings.reduce((sum, building) => sum + (building.jobs ?? 0), 0);
  return Math.min(1, Math.max(0, 1 - (scenarioOf(city).jobs + facilityJobs + addedJobs) / workingPopulation));
}

// Monthly settlement: residential tax in, road/public maintenance out,
// farms feed the city. Mutates and returns the settlement breakdown.
function settleCityMonth(city, overrides = {}) {
  // Defaults come from the city itself; overrides exist for tests.
  const residences = overrides.residences
    ?? city.residences.map((home) => ({ level: home.level + 1, population: home.residents, taxBonus: villaDone(home) ? 1.3 : 1 })); // a villa pays more (#175)
  const roadCount = overrides.roadCount ?? city.roads.length;
  const publicBuildings = overrides.publicBuildings
    ?? city.buildings.filter((building) => building.public || building.monthlyMaintenance);
  const result = settleMonth({
    balance: city.denarii,
    deficitMonths: city.deficitMonths,
    taxRate: city.taxRatePercent * difficultyOf(city).tax,
    residences,
    // The vault (#150): roads and public buildings cost a quarter less.
    maintenance: {
      roadCount: roadCount * craftOf(city, 'upkeep'),
      publicBuildings: publicBuildings.map((building) => ({
        ...building, monthlyMaintenance: building.monthlyMaintenance * craftOf(city, 'upkeep')
      })),
      share: helpOf(city, 'engineer')
    }
  });
  city.denarii = Math.round(result.balance);
  city.deficitMonths = result.deficitMonths;
  const { produced, eaten } = foodPerMonth(city);
  city.foodStock = Math.min(GRANARY_CAPACITY, Math.max(0, city.foodStock + produced * harvestFactor(city) * blessingOf(city, 'harvest') - eaten));
  city.lastSettlement = result;
  if (turnPolicies(city)) city.population = populationOf(city); // (#116)
  return result;
}

// Should immigrants keep coming? Vacant reachable housing attracts them;
// unemployment, tax and food shortage push back (src/migration.js).
function immigrationOutlook(city, { vacantHousing = 0, facilityJobs = 0 } = {}) {
  return calculateMigration({
    vacantHousing,
    unemploymentRate: unemploymentRate(city, facilityJobs),
    taxRate: city.taxRatePercent / 100,
    foodStock: city.foodStock,
    rating: { prosperity: 0.5, culture: 0.5, peace: 0.5, favor: 0.5 }
  });
}

export {
  createGameState, settleCityMonth, immigrationOutlook, buildingOf, populationOf,
  foodPerMonth, unemploymentRate, FIXED_JOBS, GRANARY_CAPACITY, MONTHLY_FOOD_PER_FARM,
  MONTHLY_FOOD_PER_VEGETABLE_FARM, SECONDS_PER_DAY
};

// The one city state the screen reads and the rules update (#4).
// Rendering lives in main.js; money, food and immigration rules live in
// economy.js / migration.js / warehouse-stock.js and are wired in here so
// there is a single copy of each rule.

import { settleMonth } from './economy.js';
import { calculateMigration } from './migration.js';

// Current city's fixed workplaces (farms, market, workshop, warehouse,
// dock, construction) on top of the staffed public facilities. When the
// player can build more (#5), this becomes a sum over real buildings.
const FIXED_JOBS = 236;
// Monthly food from the two farms; each resident eats 1 unit a month.
const MONTHLY_FOOD_PRODUCTION = 1000;
const FOOD_PER_RESIDENT_MONTH = 1;

function createGameState() {
  return {
    denarii: 2450,
    population: 186,
    gameDay: 1,
    elapsedGameSeconds: 0,
    speedScale: 1,
    paused: false,
    taxRatePercent: 7,
    deficitMonths: 0,
    warehouseStock: 30,
    foodStock: 600,
    lastSettlement: null
  };
}

// Monthly settlement: residential tax in, road/public maintenance out,
// farms feed the city. Mutates and returns the settlement breakdown.
function settleCityMonth(city, { residences = [], roadCount = 0, publicBuildings = [] } = {}) {
  const result = settleMonth({
    balance: city.denarii,
    deficitMonths: city.deficitMonths,
    taxRate: city.taxRatePercent,
    residences,
    maintenance: { roadCount, publicBuildings }
  });
  city.denarii = Math.round(result.balance);
  city.deficitMonths = result.deficitMonths;
  city.foodStock = Math.max(
    0,
    city.foodStock + MONTHLY_FOOD_PRODUCTION - city.population * FOOD_PER_RESIDENT_MONTH
  );
  city.lastSettlement = result;
  return result;
}

// Should immigrants keep coming? Vacant reachable housing attracts them;
// unemployment, tax and food shortage push back (src/migration.js).
function immigrationOutlook(city, { vacantHousing = 0, facilityJobs = 0 } = {}) {
  const workingPopulation = Math.max(1, Math.floor(city.population / 2));
  const totalJobs = FIXED_JOBS + facilityJobs;
  const unemploymentRate = Math.min(1, Math.max(0, 1 - totalJobs / workingPopulation));
  return calculateMigration({
    vacantHousing,
    unemploymentRate,
    taxRate: city.taxRatePercent / 100,
    foodStock: city.foodStock,
    rating: { prosperity: 0.5, culture: 0.5, peace: 0.5, favor: 0.5 }
  });
}

export { createGameState, settleCityMonth, immigrationOutlook, FIXED_JOBS };

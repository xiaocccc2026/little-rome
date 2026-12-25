// What to do next (#8): one goal at a time, and an advisor who reads
// the real numbers. Pure rules; the words live in main.js.
import { buildAdvisorAlerts } from './advisor.js';
import { buildingOf, foodPerMonth, unemploymentRate } from './game-state.js';
import { homeNeeds } from './housing.js';
import { reachableRoads } from './orders.js';

const YEAR = 360;

// `progress` returns [now, target]; reached when now >= target. `order`
// is the order that gets you there, if there is one.
export const GOALS = [
  { id: 'firstHouse', order: 'housing', progress: (city) => [city.built.housing, 1] },
  { id: 'people250', order: 'housing', progress: (city) => [city.population, 250] },
  { id: 'firstFarm', order: 'farm', progress: (city) => [city.foodStock > 0 ? city.built.farm : 0, 1] },
  {
    id: 'theaterStaff',
    progress: (city) => {
      const { workersAssigned, workersRequired } = buildingOf(city, 'theater');
      return [workersAssigned, workersRequired];
    }
  },
  { id: 'firstWinter', progress: (city) => [city.denarii < 0 ? 0 : Math.min(city.gameDay - 1, YEAR), YEAR] },
  { id: 'people500', order: 'housing', progress: (city) => [city.population, 500] }
];

export const currentGoal = (city) => GOALS[city.goalsDone] ?? null;

// Tick off every goal that is met. Returns the ids just reached.
export function advanceGoals(city) {
  const reached = [];
  for (let goal = currentGoal(city); goal; goal = currentGoal(city)) {
    const [now, target] = goal.progress(city);
    if (now < target) break;
    city.goalsDone += 1;
    reached.push(goal.id);
  }
  return reached;
}

// The one most urgent thing, with real numbers and, where it helps, the
// order that would fix it.
export function adviceFor(city) {
  const { produced, eaten } = foodPerMonth(city);
  const shortfall = eaten - produced;
  const monthsLeft = shortfall > 0 ? city.foodStock / shortfall : Infinity;
  if (city.foodStock <= 0 && shortfall > 0) return { key: 'foodOut', params: {}, order: 'farm' };

  const { alerts } = buildAdvisorAlerts({
    treasury: city.denarii,
    ...(city.lastSettlement ? { monthlyBalance: city.lastSettlement.netIncome } : {}),
    unemploymentRate: unemploymentRate(city),
    foodShortageRate: monthsLeft === Infinity ? 0 : Math.max(0, 1 - monthsLeft / 6)
  });
  const urgent = alerts.find(({ severity }) => severity !== 'watch');
  if (urgent?.category === 'food-shortage') {
    return { key: 'foodLow', params: { months: Math.max(1, Math.floor(monthsLeft)) }, order: 'farm' };
  }
  if (urgent?.category === 'treasury') return { key: 'treasuryLow', params: { denarii: city.denarii }, order: null };
  if (urgent?.category === 'monthly-balance') {
    return { key: 'losingMoney', params: { amount: Math.ceil(-city.lastSettlement.netIncome) }, order: null };
  }
  if (urgent?.category === 'unemployment') {
    return { key: 'unemployed', params: { percent: Math.round(urgent.value * 100) }, order: 'farm' };
  }

  const vacant = city.residences.reduce((sum, home) => sum + home.capacity - home.residents, 0);
  if (vacant < 30) return { key: 'housingFull', params: { vacant }, order: 'housing' };
  if (shortfall > 0) {
    return { key: 'foodShrinking', params: { months: Math.floor(monthsLeft) }, order: 'farm' };
  }
  const market = buildingOf(city, 'market');
  const roads = reachableRoads(city);
  const waiting = city.residences.filter((home) => home.residents > 0 && homeNeeds(city, home, roads) === 'market').length;
  if (!market.complete && waiting > 0) {
    return { key: 'marketSoon', params: { progress: Math.floor(market.progress), waiting }, order: null };
  }
  return { key: 'allWell', params: { surplus: Math.floor(-shortfall) }, order: 'housing' };
}

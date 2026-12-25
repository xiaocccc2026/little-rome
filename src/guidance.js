// What to do next (#8, and year two in #1): one goal at a time, and an
// advisor who reads the real numbers. Pure rules; the words live in
// main.js. The advisor never suggests an order that cannot be placed
// right now: every order it returns has a spot and the money for it,
// checked with planOrder. When the building it wants has no spot, it
// suggests a road instead, because a road is what opens new ground, and
// when no road helps it names the houses to take down (#41).
import { buildAdvisorAlerts } from './advisor.js';
import { buildingOf, foodPerMonth, unemploymentRate } from './game-state.js';
import { clearingFor } from './demolish.js';
import { homeNeeds } from './housing.js';
import { ORDER_COSTS, ORDER_SPECS, orderChoices, reachableRoads } from './orders.js';

const YEAR = 360;

// `progress` returns [now, target]; reached when now >= target. `order`
// is the order that gets you there, if there is one. The first six are
// year one; the rest keep a goal in front of the player through year
// three, alternating the new buildings with population, so finishing
// one kind of goal never finishes them all.
const built = (kind, target) => (city) => [city.built[kind] ?? 0, target];
const people = (target) => (city) => [city.population, target];
export const GOALS = [
  { id: 'firstHouse', order: 'housing', progress: built('housing', 1) },
  { id: 'people250', order: 'housing', progress: people(250) },
  {
    id: 'firstFarm', order: 'farm',
    progress: (city) => [city.foodStock > 0 ? city.built.farm : 0, 1]
  },
  {
    id: 'theaterStaff',
    progress: (city) => {
      const { workersAssigned, workersRequired } = buildingOf(city, 'theater');
      return [workersAssigned, workersRequired];
    }
  },
  { id: 'firstWinter', progress: (city) => [city.denarii < 0 ? 0 : Math.min(city.gameDay - 1, YEAR), YEAR] },
  { id: 'people500', order: 'housing', progress: people(500) },
  { id: 'firstSchool', order: 'school', progress: built('school', 1) },
  { id: 'firstBathhouse', order: 'bathhouse', progress: built('bathhouse', 1) },
  { id: 'people750', order: 'housing', progress: people(750) },
  { id: 'firstLibrary', order: 'library', progress: built('library', 1) },
  { id: 'firstWell', order: 'well', progress: built('well', 1) },
  { id: 'vegetableFarm', order: 'vegetable-farm', progress: built('vegetable-farm', 1) },
  { id: 'people1000', order: 'housing', progress: people(1000) },
  { id: 'secondSchool', order: 'school', progress: built('school', 2) },
  { id: 'people1250', order: 'housing', progress: people(1250) },
  { id: 'secondLibrary', order: 'library', progress: built('library', 2) },
  { id: 'people1500', order: 'housing', progress: people(1500) }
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

// Orders that give people work. The current goal's building goes
// first when it is one of these, so following the advisor also walks
// the goals. After that, a kind never built yet, so the city gets a
// school, a bathhouse and a library; then the library again, because
// twenty workers on a 2x2 plot is what keeps unemployment down once
// the inside of the walls fills up, and farms, which use no inside
// ground at all.
const JOB_ORDERS = ['library', 'vegetable-farm', 'farm', 'school', 'bathhouse'];

// Finding room is the slow part (70 ms on a year-three city), and it
// only changes when something is built, removed or paid for. Remember the
// answers until then (#41).
const DEAREST = Math.max(...Object.values(ORDER_COSTS));
const spots = (list) => list.map(({ x, y, kind }) => `${x},${y}${kind ?? ''}`).join(' ');
const layoutOf = (city) => [
  Math.min(city.denarii, DEAREST), spots(city.roads), spots(city.residences), spots(city.buildings), spots(city.projects)
].join('|');
let known = { layout: null, answers: new Map() };

// The searches the advisor makes in one city. Each returns the same
// answer until the city changes.
function searchIn(city) {
  const layout = layoutOf(city);
  if (known.layout !== layout) known = { layout, answers: new Map() };
  const { answers } = known;
  const remember = (name, work) => {
    if (!answers.has(name)) answers.set(name, work());
    return answers.get(name);
  };
  const choices = (kind) => remember(kind, () => (city.denarii < ORDER_COSTS[kind] ? [] : orderChoices(city, kind)));
  const withRoad = (plan) => ({
    ...city,
    denarii: city.denarii - plan.cost,
    roads: [...city.roads, ...plan.tiles.map(([x, y]) => ({ x, y }))]
  });
  const roomFor = (opened, kind) => (opened.denarii < ORDER_COSTS[kind] ? 0 : orderChoices(opened, kind).length);
  const roadWhere = (name, test) => remember(name, () => {
    const turn = choices('road').findIndex((plan) => test(withRoad(plan)));
    return turn < 0 ? null : { order: 'road', turn };
  });
  return {
    choices,
    // A road that actually opens ground for one of `kinds`: try each
    // suggested road on a copy of the city and see whether the building
    // fits afterwards. Without this the advisor paved the inside of the
    // walls in one-tile strips and a 2x2 school still had nowhere to go.
    roadUnlocking: (kinds) => roadWhere(`unlock ${kinds}`, (opened) => kinds.some((kind) => roomFor(opened, kind))),
    // A road that leaves more spots for `kind` than there are now. When
    // only a spot or two is left, building on it can wall off the empty
    // quarter behind it (the last 2x2 plot sat on the only road north),
    // so the advisor paves first and builds after.
    roadOpeningMore: (kind) => roadWhere(`more ${kind}`, (opened) => roomFor(opened, kind) > choices(kind).length),
    clearing: (kind) => clearingFor(city, kind) // depends on who lives where
  };
}

const firstBuildable = (search, kinds) => kinds.find((kind) => search.choices(kind).length) ?? null;
// The order the current goal still needs; one already being built is enough.
function goalOrder(city) {
  const kind = currentGoal(city)?.order ?? null;
  return kind !== 'housing' && city.projects.some((project) => project.kind === kind) ? null : kind;
}
const needsPlot = (kind) => Boolean(kind && ORDER_SPECS[kind].inside && kind !== 'housing');
function jobOrder(city, search) {
  const goal = goalOrder(city);
  const kinds = [...JOB_ORDERS].sort((a, b) =>
    ((city.built[a] ?? 0) > 0) - ((city.built[b] ?? 0) > 0));
  if (JOB_ORDERS.includes(goal)) {
    kinds.splice(kinds.indexOf(goal), 1);
    kinds.unshift(goal);
  }
  return firstBuildable(search, kinds);
}
const scarce = (search, kind) => ['school', 'bathhouse', 'library'].includes(kind) && search.choices(kind).length <= 2;

// Houses and roads must not land on the last plot the goal's building
// could use. Returns { order, turn } or null.
function besideTheGoal(city, search, kind) {
  const goal = goalOrder(city);
  const plots = needsPlot(goal) ? search.choices(goal) : [];
  const kept = new Set(plots.length <= 2 ? plots.flatMap(({ tiles }) => tiles.map(String)) : []);
  const turn = search.choices(kind).findIndex(({ tiles }) => !tiles.some((tile) => kept.has(String(tile))));
  return turn < 0 ? null : { order: kind, turn };
}

// The building the advisor wants, or a road that opens ground for it.
// `urgent` also accepts a road that opens nothing yet, because the
// next road may: paving toward empty land is still progress when
// people have no work or no food. Returns { order, turn? }.
function orRoad(city, search, kinds, urgent = false) {
  const kind = firstBuildable(search, kinds);
  if (kind) return (kind === 'housing' ? besideTheGoal(city, search, kind) : { order: kind }) ?? { order: null };
  return search.roadUnlocking(kinds) ?? (urgent && besideTheGoal(city, search, 'road')) ?? { order: null };
}

// No plot and no road that opens one: say which houses to take down.
function clearingAdvice(city, search, kind) {
  if (!needsPlot(kind) || search.choices(kind).length || search.roadUnlocking([kind])) return null;
  const houses = search.clearing(kind);
  return houses && {
    key: 'needClearing', params: { count: houses.length, building: kind }, order: null,
    demolish: houses.map(({ item: { x, y } }) => [x, y])
  };
}

function jobAdvice(city, search, percent, urgent) {
  const goal = goalOrder(city);
  const clearing = JOB_ORDERS.includes(goal) && clearingAdvice(city, search, goal);
  if (clearing) return clearing;
  const job = jobOrder(city, search);
  if (job && job !== goal && scarce(search, job)) {
    const road = search.roadOpeningMore(job);
    if (road) return { key: 'unemployedRoad', params: { percent }, ...road };
  }
  // Many without work and no plot left: trade a few houses for a library
  // rather than pave on and hope.
  if (!job && percent >= 14 && !search.roadUnlocking(JOB_ORDERS)) {
    const library = clearingAdvice(city, search, 'library');
    if (library) return library;
  }
  const { order, turn } = job ? { order: job } : orRoad(city, search, JOB_ORDERS, urgent);
  if (order === 'road') return { key: 'unemployedRoad', params: { percent }, order, turn };
  return (!order && clearingAdvice(city, search, 'library')) || { key: 'unemployed', params: { percent }, order };
}

// The one most urgent thing, with real numbers and, where it helps, the
// order that would fix it. A returned order can always be placed now.
export function adviceFor(city) {
  const search = searchIn(city);
  const { produced, eaten } = foodPerMonth(city);
  const shortfall = eaten - produced;
  const monthsLeft = shortfall > 0 ? city.foodStock / shortfall : Infinity;
  const farmAdvice = (key, params) => {
    const { order, turn } = orRoad(city, search, ['farm', 'vegetable-farm'], true);
    return order === 'road'
      ? { key: 'needRoad', params: {}, order, turn } : { key, params, order };
  };
  if (city.foodStock <= 0 && shortfall > 0) return farmAdvice('foodOut', {});

  const unemployment = unemploymentRate(city);
  const { alerts } = buildAdvisorAlerts({
    treasury: city.denarii,
    ...(city.lastSettlement ? { monthlyBalance: city.lastSettlement.netIncome } : {}),
    unemploymentRate: unemployment,
    foodShortageRate: monthsLeft === Infinity ? 0 : Math.max(0, 1 - monthsLeft / 6)
  });
  const urgent = alerts.find(({ severity }) => severity !== 'watch');
  if (urgent?.category === 'food-shortage') {
    return farmAdvice('foodLow', { months: Math.max(1, Math.floor(monthsLeft)) });
  }
  if (urgent?.category === 'treasury') return { key: 'treasuryLow', params: { denarii: city.denarii }, order: null };
  if (urgent?.category === 'monthly-balance') {
    return { key: 'losingMoney', params: { amount: Math.ceil(-city.lastSettlement.netIncome) }, order: null };
  }
  if (urgent?.category === 'unemployment') {
    return jobAdvice(city, search, Math.round(urgent.value * 100), true);
  }

  // Only homes a newcomer can walk to count as vacant: the starting
  // city has plots no road reaches, and counting those once left the
  // advisor saying there was room while nobody could move in.
  const reachable = reachableRoads(city);
  const vacant = city.residences
    .filter((home) => [[1, 0], [-1, 0], [0, 1], [0, -1]]
      .some(([dx, dy]) => reachable.has(`${home.x + dx},${home.y + dy}`)))
    .reduce((sum, home) => sum + home.capacity - home.residents, 0);
  if (vacant < 30) {
    const { order, turn } = orRoad(city, search, ['housing'], true);
    return order === 'road'
      ? { key: 'needRoad', params: {}, order, turn }
      : { key: 'housingFull', params: { vacant }, order, ...(turn ? { turn } : {}) };
  }
  if (shortfall > 0) {
    return farmAdvice('foodShrinking', { months: Math.floor(monthsLeft) });
  }
  const market = buildingOf(city, 'market');
  const waiting = city.residences.filter((home) => home.residents > 0 && homeNeeds(city, home, reachable) === 'market').length;
  if (!market.complete && waiting > 0) {
    return { key: 'marketSoon', params: { progress: Math.floor(market.progress), waiting }, order: null };
  }
  // Nothing urgent. Keep unemployment from becoming urgent, then walk
  // the current goal. Housing only helps when homes are filling up:
  // suggesting it while hundreds of places stand empty is what filled
  // the city with people and no work in the first place. The first
  // house is the exception, because it is the first goal.
  const surplus = Math.floor(-shortfall);
  if (unemployment > 0.08) {
    const advice = jobAdvice(city, search, Math.round(unemployment * 100), false);
    if (advice.order || advice.demolish) return advice;
  }
  const goal = currentGoal(city);
  const wanted = goalOrder(city);
  if (wanted && (wanted !== 'housing' || vacant < 150 || goal.id === 'firstHouse')) {
    const clearing = clearingAdvice(city, search, wanted);
    if (clearing) return clearing;
    const { order, turn } = orRoad(city, search, [wanted]);
    if (order) return { key: 'allWell', params: { surplus }, order, turn };
  }
  if (vacant < 150) {
    const { order, turn } = orRoad(city, search, ['housing']);
    if (order) return { key: 'allWell', params: { surplus }, order, turn };
  }
  return { key: 'allWell', params: { surplus }, order: null };
}

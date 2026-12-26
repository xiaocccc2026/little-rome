// What to do next (#8, and year two in #1): one goal at a time, and an
// advisor who reads the real numbers. Pure rules; the words live in
// main.js. The advisor never suggests an order that cannot be placed
// right now: every order it returns has a spot and the money for it,
// checked with planOrder. When the building it wants has no spot, it
// suggests a road instead, because a road is what opens new ground, and
// when no road helps it names the houses to take down (#41).
import { careFor, ratingsOf, uncovered } from './city-rating.js';
import { EXPAND, FOOD } from './balance.js';
import { buildAdvisorAlerts } from './advisor.js';
import { buildingOf, unemploymentRate } from './game-state.js';
import { clearingFor, orderOf, thingOn } from './demolish.js';
import { CHAINS } from './chains.js';
import { GROWTH, gainOf, isDistrict, plannedFor } from './districts.js';
import { hasWon, scenarioOf } from './scenarios.js';
import { homeNeeds, missingServices, surveyHomes } from './housing.js';
import { ORDER_COSTS, ORDER_SPECS, hasTheOne, lacks, openGround, orderChoices, planDistrict, stepsToRoom } from './orders.js';
import { USED_FROM, nextWorks } from './workshops.js';
import { SERVICES, homesReached, servicesOf } from './services.js';
import { VILLA, surveyVillas, villaInfo } from './villa.js';
import { soldInYear } from './harbour.js';
import { FOOD_WARNING_MONTHS, foodOutlook } from './food-supply.js';
import { ROUTES, routeCost } from './neighbours.js';
import { GOODS } from './trade.js';
import { CRAFTS, CRAFT_IDS, refusal } from './guild.js';

const YEAR = 360;

// `progress` returns [now, target]; reached when now >= target. `order`
// is the order that gets you there, if there is one. They stand in the
// order the advisor reaches them, never more than 120 days apart (#45,
// tests/titles.test.js), and end with the arch. `title` is what the
// city may call itself from then on (src/titles.js).
const built = (kind, target) => (city) => [city.built[kind] ?? 0, target];
const people = (target) => (city) => [city.population, target];
const homesAt = (level, target) => (city) => [
  city.residences.filter((home) => home.residents > 0 && home.level >= level).length, target
];
const treasury = (target) => (city) => [Math.max(0, city.denarii), target];
const { marble: ARCH_MARBLE } = ORDER_SPECS.arch;
export const GOALS = [
  // The first ten minutes (#164): a house, a well, a road of one's own,
  // then people and the first choice, a school or a bathhouse. A goal is
  // never far away, and each one is something the player just did.
  { id: 'firstHouse', order: 'housing', progress: built('housing', 1) },
  { id: 'firstWell', order: 'well', progress: built('well', 1) },
  { id: 'firstRoad', order: 'road', progress: built('road', 1) },
  { id: 'people100', order: 'housing', progress: people(100) },
  {
    id: 'schoolOrBath', order: 'school',
    progress: (city) => [Math.min(1, city.built.school + city.built.bathhouse), 1]
  },
  { id: 'people150', order: 'housing', progress: people(150) },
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
  { id: 'people200', order: 'housing', progress: people(200) },
  { id: 'firstSchool', order: 'school', progress: built('school', 1) },
  { id: 'firstBathhouse', order: 'bathhouse', progress: built('bathhouse', 1) },
  { id: 'people250', order: 'housing', progress: people(250) },
  { id: 'firstLibrary', order: 'library', progress: built('library', 1) },
  { id: 'people300', order: 'housing', progress: people(300) },
  { id: 'people400', order: 'housing', progress: people(400) },
  { id: 'people500', order: 'housing', progress: people(500) },
  { id: 'firstWinter', progress: (city) => [city.denarii < 0 ? 0 : Math.min(city.gameDay - 1, YEAR), YEAR] },
  // Homes take longer to rise from the small start (#164); people stand
  // in between so no goal is more than a season away.
  { id: 'people600', order: 'housing', progress: people(600) },
  { id: 'fineHomes', homes: true, progress: homesAt(5, 5) },
  { id: 'people650', order: 'housing', progress: people(650) },
  { id: 'people750', order: 'housing', progress: people(750) },
  { id: 'vegetableFarm', order: 'vegetable-farm', progress: built('vegetable-farm', 1) },
  { id: 'people850', order: 'housing', progress: people(850) },
  { id: 'secondSchool', order: 'school', progress: built('school', 2) },
  { id: 'people950', order: 'housing', progress: people(950) },
  { id: 'people1000', order: 'housing', progress: people(1000) },
  { id: 'secondLibrary', order: 'library', progress: built('library', 2) },
  // More ground before the last stretch (#52).
  { id: 'north', order: 'district-north', progress: (city) => [Math.min(1, city.built['district-north']), 1] },
  // The old walls alone hold this many however they were filled (#45), and
  // the north makes the next one certain. From there on it takes money.
  { id: 'people1150', order: 'housing', progress: people(1150) },
  { id: 'people1250', order: 'housing', progress: people(1250) },
  { id: 'people1400', order: 'housing', progress: people(1400) },
  { id: 'money6000', progress: treasury(6000) },
  { id: 'money7500', progress: treasury(7500) },
  { id: 'money8500', progress: treasury(8500) },
  { id: 'money9500', progress: treasury(9500) },
  { id: 'money11000', progress: treasury(11000) },
  { id: 'money12500', progress: treasury(12500) },
  { id: 'money14500', progress: treasury(14500) },
  { id: 'money17000', progress: treasury(17000) },
  { id: 'marble', progress: (city) => [Math.min(ARCH_MARBLE, Math.floor(city.stock.marble)), ARCH_MARBLE] },
  { id: 'fullPurse', progress: treasury(ORDER_COSTS.arch) },
  { id: 'arch', order: 'arch', progress: built('arch', 1) }
];

// Goals only the other starts have (#58, src/scenarios.js). `trade` ones
// lead to the trade sheet, `homes` ones wait for houses to rise.
const sold = (target) => ({ id: `sold${target}`, trade: true, progress: (city) => [soldInYear(city), target] });
const peopleGoal = (target) => ({ id: `people${target}`, order: 'housing', progress: people(target) });
const MORE_GOALS = [
  ...[800].map(peopleGoal), // 100-300 stand in GOALS since #164
  { id: 'money2000', progress: treasury(2000) },
  { id: 'money3000', progress: treasury(ORDER_COSTS['city-wall']) },
  // Paid for and under way (#110): the wall takes months, and the city goes on.
  {
    id: 'wallBegun', order: 'city-wall',
    progress: (city) => [city.built['city-wall'] > 0 || city.projects.some(({ kind }) => kind === 'city-wall') ? 1 : 0, 1]
  },
  { id: 'firstClinic', order: 'clinic', progress: built('clinic', 1) },
  { id: 'grandHomes', homes: true, progress: homesAt(6, 5) },
  { id: 'cityWall', order: 'city-wall', progress: (city) => [Math.min(1, city.built['city-wall']), 1] },
  { id: 'wheatByShip', trade: true, progress: (city) => [(city.harbour.last?.amounts.wheat ?? 0) > 0 ? 1 : 0, 1] },
  { id: 'firstWorks', progress: (city) => [CHAINS.some(({ site, workshop }) => city.built[site] > 0 && city.built[workshop] > 0) ? 1 : 0, 1] },
  ...[60, 200, 450, 700, 900, 1100].map(sold)
];
const BY_ID = new Map([...GOALS, ...MORE_GOALS].map((goal) => [goal.id, goal]));
const LISTS = new Map(); // a start's goals, looked up once
export function goalsOf(city) {
  const { goals } = scenarioOf(city);
  if (!goals) return GOALS;
  if (!LISTS.has(goals)) LISTS.set(goals, goals.map((id) => BY_ID.get(id)));
  return LISTS.get(goals);
}
const hasArchGoal = (city) => scenarioOf(city).last === 'arch';

// Goals are remembered by name, so the list may grow or change order. One
// that was added later is left out once a goal after it is met (#110): goals
// are met in order, so that only happens in a save from the old list.
function goalsLeft(city) {
  const { added = [] } = scenarioOf(city);
  const goals = goalsOf(city);
  const last = added.length ? goals.findLastIndex(({ id }) => city.goalsMet.includes(id)) : -1;
  return goals.filter(({ id }, index) => !city.goalsMet.includes(id) && (index > last || !added.includes(id)));
}
export const currentGoal = (city) => goalsLeft(city)[0] ?? null;
export const goalsDone = (city) => goalsOf(city).length - goalsLeft(city).length;

// The order goals had up to v0.2.60, when saves only kept a number.
const GOALS_BEFORE = [
  'firstHouse', 'people250', 'firstFarm', 'theaterStaff', 'firstWinter', 'people500', 'firstSchool',
  'firstBathhouse', 'people750', 'firstLibrary', 'firstWell', 'vegetableFarm', 'people1000',
  'secondSchool', 'people1250', 'secondLibrary', 'people1500'
];
export const goalsMetBefore = (count) => GOALS_BEFORE.slice(0, count);

// A save from before these goals: what the city already has, or once had
// the people for, counts without any fuss (#45).
const peopleIn = (id) => Number(/^people(\d+)$/.exec(id)?.[1] ?? 0);
export const mostPeopleIn = ({ goalsMet }) => Math.max(0, ...goalsMet.map(peopleIn));
export function fillGoals(city) {
  const most = mostPeopleIn(city);
  for (const { id, progress } of goalsLeft(city)) {
    const [now, target] = progress(city);
    if (now >= target || (peopleIn(id) > 0 && peopleIn(id) <= most)) city.goalsMet.push(id);
  }
}

// Tick off every goal that is met. Returns the ids just reached.
export function advanceGoals(city) {
  const reached = [];
  for (let goal = currentGoal(city); goal; goal = currentGoal(city)) {
    const [now, target] = goal.progress(city);
    if (now < target) break;
    city.goalsMet.push(goal.id);
    reached.push(goal.id);
  }
  return reached;
}

// Orders that give people work. The current goal's building goes first
// when it is one of these, so following the advisor also walks the goals.
// Then a kind never built yet, then a service some houses still lack, then
// whichever there are fewest of, so work does not come as one library after
// another (#43). Between equals this order counts: twenty workers on a 2x2
// plot help most, and farms use no ground inside the walls.
const JOB_ORDERS = ['library', 'vegetable-farm', 'farm', 'school', 'bathhouse'];

// Finding room is the slow part (70 ms on a year-three city), and it
// only changes when something is built, removed or paid for. Remember the
// answers until then (#41).
const DEAREST = Math.max(...Object.entries(ORDER_COSTS)
  .filter(([kind]) => kind !== 'arch' && kind !== 'arena' && kind !== 'lighthouse' && kind !== 'circus' && !isDistrict(kind)).map(([, cost]) => cost));
const spots = (list) => list.map(({ x, y, kind }) => `${x},${y}${kind ?? ''}`).join(' ');
const layoutOf = (city) => [
  Math.min(city.denarii, DEAREST), lacks(city, 'arch')?.reason, lacks(city, 'arena')?.reason, lacks(city, 'lighthouse')?.reason, lacks(city, 'circus')?.reason, spots(city.aqueducts), spots(city.roads), spots(city.residences), spots(city.buildings), spots(city.projects)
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
  // The arch needs the biggest plot inside the walls. While the city has
  // two or fewer left, the advisor builds around the best one (#45).
  const kept = () => remember('kept', () => {
    if (!hasArchGoal(city) || lacks(city, 'arch')?.reason === 'onlyOne') return new Set();
    const plots = orderChoices(city, 'arch');
    return new Set(plots.length <= 2 ? plots.slice(0, 1).flatMap(({ tiles }) => tiles.map(String)) : []);
  });
  const offered = (state, kind) => (lacks(state, kind) ? [] : orderChoices(state, kind)
    .map((plan, turn) => ({ ...plan, turn }))
    .filter(({ tiles }) => kind === 'arch' || !tiles.some((tile) => kept().has(String(tile)))));
  // `turn` is the one planOrder knows the plan by.
  const choices = (kind) => remember(kind, () => offered(city, kind));
  const withRoad = (plan) => ({
    ...city,
    denarii: city.denarii - plan.cost,
    roads: [...city.roads, ...plan.tiles.map(([x, y]) => ({ x, y }))]
  });
  const roomFor = (opened, kind) => offered(opened, kind).length;
  const roadWhere = (name, test) => remember(name, () => {
    const road = choices('road').find((plan) => test(withRoad(plan)));
    return road ? { order: 'road', turn: road.turn } : null;
  });
  // How much more empty ground than its own a building would shut off.
  const closes = (plan) => remember(`closes ${plan.tiles.join(' ')}`, () =>
    remember('open', () => openGround(city)).size - openGround(city, plan.tiles).size - plan.tiles.length);
  return {
    choices,
    // A road that actually opens ground for one of `kinds`: try each
    // suggested road on a copy of the city and see whether the building
    // fits afterwards. Without this the advisor paved the inside of the
    // walls in one-tile strips and a 2x2 school still had nowhere to go.
    roadUnlocking: (kinds) => roadWhere(`unlock ${kinds}`, (opened) => kinds.some((kind) => roomFor(opened, kind))),
    // No single road reaches a field: the one that comes closest (#52).
    // Without this a hungry city paved its own quarters for a year.
    roadToward: (kind) => remember(`toward ${kind}`, () => {
      const steps = stepsToRoom(city, kind);
      const far = ({ tiles }) => Math.min(...tiles.map((tile) => steps.get(String(tile)) ?? Infinity));
      const [road] = [...choices('road')].sort((a, b) => far(a) - far(b));
      return road && far(road) < Infinity ? { order: 'road', turn: road.turn } : null;
    }),
    // A road that leaves more spots for `kind` than there are now. When
    // only a spot or two is left, building on it can wall off the empty
    // quarter behind it (the last 2x2 plot sat on the only road north),
    // so the advisor paves first and builds after.
    roadOpeningMore: (kind) => roadWhere(`more ${kind}`, (opened) => roomFor(opened, kind) > choices(kind).length),
    // Does building here leave the way to the empty ground open? A
    // library across the only gap once shut off the whole north (#43).
    keepsOpen: (plan) => closes(plan) <= 3,
    closes,
    room: () => remember('open', () => openGround(city)).size,
    district: (kind) => remember(`district ${kind}`, () => planDistrict(city, kind)),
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
const isGood = (service) => CHAINS.some(({ good }) => good === service);
// The next building of a chain (#53): work for ten, and no ground inside.
const chainOrder = (city, search, goods) => {
  const kind = nextWorks(city, goods, scenarioOf(city).works);
  return kind && search.choices(kind).length ? kind : null;
};
// Houses that will need a good next, and nobody makes it yet. What is on
// the shelf only bridges the time until then.
// The first oil or wine is in the warehouse and nobody sells it yet: say
// that the ship takes it (#82). Once a good was sold it is the player's
// own business.
function sellAdvice(city) {
  for (const [good, { way, quota }] of Object.entries(GOODS)) {
    const { on, keep } = city.harbour.orders[good];
    if (way !== 'sell' || on || city.visitors.sold.includes(good) || Math.floor(city.stock[good]) <= (keep ?? 0)) continue;
    return { key: 'sellGoods', params: { good }, order: null, trade: { good, amount: quota, sell: true } };
  }
  return null;
}
// A city that lives by trade needs more to sell (#58).
function moreToSell(city, search) {
  if (!currentGoal(city)?.id.startsWith('sold') && currentGoal(city)?.id !== 'firstWorks') return null;
  const kind = nextWorks(city, undefined, scenarioOf(city).works);
  if (!kind) return null;
  const found = search.choices(kind).length ? { order: kind } : search.roadUnlocking([kind]);
  return found && { key: 'moreToSell', params: { building: kind }, ...found };
}
function goodsAdvice(city, search) {
  for (const { good } of CHAINS) {
    const kind = nextWorks(city, [good]);
    const count = city.residences.filter((home) => home.residents > 0 && home.level >= USED_FROM[good] - 1).length;
    if (!kind || count < WORTH_BUILDING) continue;
    const found = search.choices(kind).length ? { order: kind }
      : search.roadUnlocking([kind]) ?? (currentGoal(city)?.homes ? search.roadToward(kind) : null);
    if (found) return { key: 'goodsWaiting', params: { count, building: good }, ...found };
  }
  return null;
}
function jobOrder(city, search) {
  const goal = goalOrder(city);
  const reached = servicesOf(city, { planned: true });
  // Only houses a new one could actually reach.
  const lacking = (kind) => (ORDERABLE.includes(kind) && search.choices(kind).length
    ? Math.max(...search.choices(kind).map(({ tiles }) => homesReached(
      city.residences.filter((home) => !reached.get(home)?.has(kind)), kind, tiles).length)) : 0);
  const rank = new Map(JOB_ORDERS.map((kind) => {
    const count = [...city.buildings, ...city.projects].filter((item) => orderOf(item) === kind).length;
    return [kind, count === 0 ? -2 : lacking(kind) >= WORTH_BUILDING ? -1 : count];
  }));
  const kinds = [...JOB_ORDERS].sort((a, b) => rank.get(a) - rank.get(b));
  // The next workshop or what it works with (#53) goes between a kind
  // never built and the rest: a library has twice the work.
  const works = chainOrder(city, search);
  if (works) kinds.splice(kinds.findIndex((kind) => rank.get(kind) > -2) >>> 0, 0, works);
  if (JOB_ORDERS.includes(goal)) {
    kinds.splice(kinds.indexOf(goal), 1);
    kinds.unshift(goal);
  }
  return firstBuildable(search, kinds);
}
const scarce = (search, kind) => ['school', 'bathhouse', 'library'].includes(kind) && search.choices(kind).length <= 2;

// Which service are the most houses waiting for, and where would it
// reach most of them (#43)? Buildings under way or short of staff count
// as there already, and a house that also lacks something nobody can
// order (it is too far from the only theater) is not waiting.
const ORDERABLE = SERVICES.filter((service) => Object.hasOwn(ORDER_SPECS, service));
const WORTH_BUILDING = 3; // houses
function waitingFor(city) {
  const survey = surveyHomes(city, { planned: true });
  const waiting = new Map(ORDERABLE.filter((service) => !hasTheOne(city, service)).map((service) => [service, []]));
  for (const home of city.residences) {
    if (home.residents === 0 || home.level >= 7 || homeNeeds(city, home, survey) === 'road') continue;
    // Goods come from the workshops, see goodsAdvice (#53).
    const missing = missingServices(home, survey).filter((service) => !isGood(service));
    if (missing.every((service) => waiting.has(service))) missing.forEach((service) => waiting.get(service).push(home));
  }
  return waiting;
}

// The spot for `kind` that reaches the most of these homes.
const QUARTER = 20; // tiles
function bestPlace(search, kind, homes, roadFirst = true) {
  const places = search.choices(kind)
    .map((plan) => ({ plan, turn: plan.turn, count: homesReached(homes, kind, plan.tiles).length }))
    .sort((a, b) => b.count - a.count || a.turn - b.turn);
  const good = places.find(({ plan, count }) => count > 0 && search.keepsOpen(plan));
  if (good || !places.length) return good ?? { turn: 0, count: 0 };
  // Every spot shuts something off: lead the road on first, or else shut
  // off as little as possible (#45). The goal's own building waits for
  // that road only to save a whole quarter, and the school never: it is
  // an early goal, and an old full city needs its jobs soon.
  const least = [...places].sort((a, b) => search.closes(a.plan) - search.closes(b.plan))[0];
  const quarter = kind !== 'school' && search.closes(least.plan) > QUARTER;
  return ((roadFirst || quarter) && search.roadOpeningMore(kind)) || least;
}

function serviceAdvice(city, search) {
  const waiting = [...waitingFor(city)].filter(([, homes]) => homes.length >= WORTH_BUILDING)
    .sort((a, b) => b[1].length - a[1].length);
  for (const [service, homes] of waiting) {
    const { order, turn, count } = bestPlace(search, service, homes);
    if (order) return { key: 'homesWaiting', params: { count: homes.length, building: service }, order, turn };
    if (count >= WORTH_BUILDING) return { key: 'homesWaiting', params: { count, building: service }, order: service, turn };
  }
  return null;
}

// Houses and roads must not land on the last plot the goal's building
// could use. Returns { order, turn } or null.
function besideTheGoal(city, search, kind) {
  const goal = goalOrder(city);
  const plots = needsPlot(goal) ? search.choices(goal) : [];
  const kept = new Set(plots.length <= 2 ? plots.flatMap(({ tiles }) => tiles.map(String)) : []);
  const fits = ({ tiles }) => !tiles.some((tile) => kept.has(String(tile)));
  const open = kind === 'housing' ? search.choices(kind).find((plan) => fits(plan) && search.keepsOpen(plan)) : null;
  if (!open && kind === 'housing') {
    const road = search.choices(kind).length && search.roadOpeningMore(kind);
    if (road) return road;
  }
  const plan = open ?? search.choices(kind).find(fits);
  return plan ? { order: kind, turn: plan.turn } : null;
}

// The building the advisor wants, or a road that opens ground for it.
// `urgent` also accepts a road that opens nothing yet, because the
// next road may: paving toward empty land is still progress when
// people have no work or no food. Returns { order, turn? }.
function orRoad(city, search, kinds, urgent = false) {
  const kind = firstBuildable(search, kinds);
  if (kind) return (kind === 'housing' ? besideTheGoal(city, search, kind) : ORDERABLE.includes(kind) ? { order: kind } // adviceFor finds its place
    : { order: kind, turn: search.choices(kind)[0].turn }) ?? { order: null };
  return search.roadUnlocking(kinds) ?? (urgent && ORDER_SPECS[kinds[0]].inside === false && search.roadToward(kinds[0])
    || null) ?? (urgent && besideTheGoal(city, search, 'road')) ?? { order: null };
}

// No plot and no road that opens one: say which houses to take down.
function clearingAdvice(city, search, kind) {
  if (!needsPlot(kind) || lacks(city, kind) || search.choices(kind).length || search.roadUnlocking([kind])) return null;
  const houses = search.clearing(kind);
  return houses && {
    key: houses.every(({ type }) => type === 'house') ? 'needClearing' : 'needClearingMixed',
    params: { count: houses.length, building: kind }, order: null,
    demolish: houses.map(({ item: { x, y } }) => [x, y])
  };
}

// What the city lacks each month beyond its fields and the wheat it has
// ordered by ship, in rations; `lost` is what goes with some farms. The
// estimate itself (foreseen droughts, the automatic wheat) is the shared
// one in src/food-supply.js, so the advisor and the warning agree.
const shortfallOf = (city, lost = 0) => foodOutlook(city, lost).committedShortfall;
// Months until the granary is empty, said over the map before it is (#179):
// { key, months, buy }, or null while there is food for longer. `buy` is the
// wheat a ship can still bring and the city can pay, else 0. With the
// automatic wheat on, the ship is already bringing what it can, so the
// button asks the advisor instead of offering the same load twice.
export const FOOD_WARNING = FOOD_WARNING_MONTHS;
export function foodWarning(city) {
  const { months: left, affordable } = foodOutlook(city);
  if (left >= FOOD_WARNING) return null;
  const { on, amount } = city.harbour.orders.wheat;
  const { quota, price } = GOODS.wheat;
  const buy = !city.harbour.autoWheat && (!on || amount < quota) && city.denarii >= quota * price ? quota : 0;
  const months = Math.floor(left);
  const state = city.foodStock <= 0 ? 'Gone' : months < 1 ? 'Soon' : 'Low';
  // Cannot pay for a full load (#179): say so plainly, so the player
  // knows earning comes first instead of waiting for a ship that
  // would bring less than the warning used to promise.
  const suffix = buy ? 'Buy' : affordable < quota ? 'NoMoney' : 'Ask';
  return { key: `food${state}${suffix}`, months, buy };
}
// Would everyone still eat with these things gone (#104)?
const RATIONS_OF = { farm: FOOD.farm, 'vegetable-farm': FOOD.vegetableFarm };
const fedWithout = (city, things) => {
  const lost = things.reduce((sum, [x, y]) => sum + (RATIONS_OF[orderOf(thingOn(city, x, y).item)] ?? 0), 0);
  return lost === 0 || shortfallOf(city, lost) <= 0;
};
// The city still needs the farm that stands in the way: first another one,
// on ground no wall will ever claim, or wheat by ship. One under way is
// enough. Pulling it down first cost a village a year of hunger, and the
// new farm came back to the same field (#104).
function farmElsewhere(city, search, district) {
  const farms = ['farm', 'vegetable-farm'];
  const clear = ({ tiles }) => !tiles.some(([x, y]) => plannedFor(city, x, y));
  if (city.projects.some((project) => farms.includes(project.kind) && clear(project))) return null;
  for (const kind of farms) {
    const plan = search.choices(kind).find(clear);
    if (plan) return { key: 'farmFirst', params: { building: district }, order: kind, turn: plan.turn };
  }
  const { quota, price } = GOODS.wheat;
  if (city.harbour.orders.wheat.on || city.denarii < quota * price) return null;
  return { key: 'buyWheat', params: { amount: quota }, order: null, trade: { good: 'wheat', amount: quota } };
}

// The walls are full: grow over them before pulling houses down (#52).
// Something stays in the treasury for the first streets and houses. `full`
// is for a city that found nowhere left to build, whatever ground it counts.
function expansionAdvice(city, search, full = false) {
  const kind = GROWTH.find((district) => !(city.built[district] > 0));
  // The far bank must not eat the savings for the arch, nor a new quarter
  // what a challenge has to save (#126).
  if (!kind || (scenarioOf(city).challenge && !hasWon(city)) || (kind === 'district-south' && !hasWon(city)) || city.projects.some((project) => project.kind === kind) || lacks(city, kind)
    || city.denarii < ORDER_COSTS[kind] + EXPAND.left
    || (!full && goalOrder(city) !== kind && search.room() >= EXPAND.room
      && !(unemploymentRate(city) > EXPAND.unemployed && !firstBuildable(search, JOB_ORDERS.filter((job) => ORDER_SPECS[job].inside))))) return null;
  const { plan, reason, things } = search.district(kind);
  if (plan) return { key: 'expand', params: { building: kind, count: gainOf(kind) }, order: kind };
  // One or two farms can go. Pulling down more than that costs people their bread.
  if (!things.length || (reason === 'districtFarm' && things.length > 2)) return null;
  if (!fedWithout(city, things)) return farmElsewhere(city, search, kind);
  return { key: reason, params: { building: kind, count: things.length }, order: null, demolish: things };
}

// Marble only comes by ship, ten blocks at most, so ordering it is the
// next step as soon as the goals ask for it (#45). `trade` names what to
// buy: the advisor's button writes it on the harbour's trade sheet.
function marbleAdvice(city) {
  const goal = currentGoal(city)?.id;
  return goal === 'marble' || goal === 'arch' ? marbleOrder(city) : null;
}
function marbleOrder(city) {
  const left = ARCH_MARBLE - Math.floor(city.stock.marble);
  if (left <= 0 || lacks(city, 'arch')?.reason === 'onlyOne' || city.harbour.orders.marble.on) return null;
  return {
    key: 'buyMarble', order: null, trade: { good: 'marble', amount: GOODS.marble.quota },
    params: { left, amount: GOODS.marble.quota }
  };
}

// No place for a house and no road that makes one, but the goal's building
// has a place: that comes first, on the plot kept for the arch if need be,
// for later there are houses to clear. The advisor once paved for two years
// beside that plot.
function goalOnLastPlot(city, search) {
  const kind = goalOrder(city);
  if (!needsPlot(kind) || kind === 'arch' || lacks(city, kind) || (!search.choices('housing').length && search.roadUnlocking(['housing']))) return null;
  const turn = search.choices(kind)[0]?.turn ?? (orderChoices(city, kind).length ? 0 : null);
  return turn === null ? null : { key: 'goalNext', params: { building: kind }, order: kind, turn };
}

// People without work and nowhere left to build, not even by clearing: say
// so, and turn to what can be done now, which is the arch (#45).
function cityFull(city, search, percent) {
  // Not full yet when the goal still has a place (#45).
  const { order, turn } = orRoad(city, search, [goalOrder(city)].filter((kind) => kind && kind !== 'arch'));
  if (order) return { key: 'goalNext', params: { building: order === 'road' ? 'road' : goalOrder(city) }, order, turn };
  // A wild city with a full purse once saved for its arch for good, with
  // the whole north still to be had (#105).
  const expansion = expansionAdvice(city, search, true);
  if (expansion) return expansion;
  const missing = lacks(city, 'arch');
  if (!hasArchGoal(city)) return { key: 'cityFull', params: { percent }, order: null };
  if (missing?.reason === 'onlyOne') return { key: city.built.arch ? 'cityFull' : 'archRising', params: { percent }, order: null };
  const marble = marbleOrder(city);
  if (marble) return { ...marble, key: 'cityFullMarble', params: { ...marble.params, percent } };
  if (missing?.reason === 'noMoney') {
    return { key: 'cityFullSave', params: { percent, left: ORDER_COSTS.arch - city.denarii }, order: null };
  }
  if (missing) return { key: 'marbleComing', params: { left: missing.marble - missing.have }, order: null };
  return archPlace(city, search);
}

// Paid for and brought in: say where the arch goes, or what makes room.
function archAdvice(city, search) {
  return goalOrder(city) !== 'arch' || lacks(city, 'arch') ? null : archPlace(city, search);
}
function archPlace(city, search) {
  const { order, turn } = orRoad(city, search, ['arch']);
  if (order) return { key: 'archReady', params: {}, order, turn };
  return clearingAdvice(city, search, 'arch') ?? { key: 'archNoPlace', params: {}, order: null };
}

// Money to spare and ground for it: the arena (#73). It brings work for a
// hundred, so it waits until some are looking for it. While goals are left it
// also waits for a full treasury: paid earlier, it held them up for months.
const ARENA = { price: 1500, savings: 6000, unemployed: 0.05 }; // price of all three parts
function arenaAdvice(city, search) {
  if (city.denarii <= (currentGoal(city) ? ARENA.savings : ARENA.price)
    || lacks(city, 'arena') || unemploymentRate(city) < ARENA.unemployed) return null;
  const plan = search.choices('arena').find(search.keepsOpen);
  return plan ? { key: 'arena', params: { cost: ORDER_COSTS.arena }, order: 'arena', turn: plan.turn } : null;
}

// A city of 1,200 with money to spare: the lighthouse (#173). Its marble
// is the arch's marble, so on the road to the arch it waits until the
// arch stands; the other starts have no arch to save for. The marble
// only comes by ship, so the advisor starts buying it in good time, but
// only once there is ground by the river, or a road that would open it.
const LIGHTHOUSE_SAVINGS = 3600; // four times the price of all three parts
function lighthouseAdvice(city, search) {
  const missing = lacks(city, 'lighthouse');
  if (city.denarii <= LIGHTHOUSE_SAVINGS || missing?.reason === 'oneLighthouse'
    || missing?.reason === 'needsPeople' || (hasArchGoal(city) && !(city.built.arch > 0))) return null;
  if (missing?.reason === 'noMarble') {
    if (city.harbour.orders.marble.on) return null; // already coming; other advice goes on
    const ground = orderChoices(city, 'lighthouse').length || search.clearing('lighthouse')
      || search.choices('road').some((plan) => orderChoices(
        { ...city, roads: [...city.roads, ...plan.tiles.map(([x, y]) => ({ x, y }))] }, 'lighthouse').length);
    if (!ground) return null;
    return {
      key: 'buyMarbleLighthouse', order: null, trade: { good: 'marble', amount: GOODS.marble.quota },
      params: { left: missing.marble - missing.have, amount: GOODS.marble.quota }
    };
  }
  if (missing) return null;
  const plan = search.choices('lighthouse').find(search.keepsOpen);
  if (plan) return { key: 'lighthouse', params: { cost: ORDER_COSTS.lighthouse * 3 }, order: 'lighthouse', turn: plan.turn };
  const road = search.roadUnlocking(['lighthouse']) ?? search.roadToward('lighthouse');
  if (road) return { key: 'lighthouseRoad', params: {}, ...road };
  const clearing = search.clearing('lighthouse');
  return clearing ? {
    key: 'lighthouseClearing', params: { count: clearing.length }, order: null,
    demolish: clearing.map(({ item: { x, y } }) => [x, y])
  } : null;
}

// A city of 2,000, or one that has seen its ending: the great circus
// (#174) east of the walls. It is the dearest thing left, so it waits
// for twice its whole price in hand; its marble comes stage by stage,
// and the advisor starts buying it once the east ground is there. A
// site already rising and short of marble gets the same buying advice.
const CIRCUS_SAVINGS = 7200; // twice the price of all three parts
function circusAdvice(city, search) {
  const site = city.projects.find(({ kind }) => kind === 'circus');
  if (site) {
    const left = ORDER_SPECS.circus.marble - Math.floor(city.stock.marble);
    if (site.paid >= 3 || left <= 0 || city.harbour.orders.marble.on) return null;
    return {
      key: 'buyMarbleCircus', order: null, trade: { good: 'marble', amount: GOODS.marble.quota },
      params: { left, amount: GOODS.marble.quota }
    };
  }
  const missing = lacks(city, 'circus');
  // Its marble and money are the arch's first, like the lighthouse's.
  if (city.denarii <= CIRCUS_SAVINGS || missing?.reason === 'oneCircus'
    || missing?.reason === 'needsPeople'
    || (hasArchGoal(city) && !(city.built.arch > 0))) return null;
  if (missing?.reason === 'noMarble') {
    if (city.harbour.orders.marble.on) return null; // already coming
    const ground = orderChoices(city, 'circus').length || search.clearing('circus');
    if (!ground) return null;
    return {
      key: 'buyMarbleCircus', order: null, trade: { good: 'marble', amount: GOODS.marble.quota },
      params: { left: missing.marble - missing.have, amount: GOODS.marble.quota }
    };
  }
  if (missing) return null;
  const plan = search.choices('circus').find(search.keepsOpen);
  if (plan) {
    return {
      key: 'circus', params: { cost: ORDER_COSTS.circus * 3, marble: ORDER_SPECS.circus.marble },
      order: 'circus', turn: plan.turn
    };
  }
  const road = search.roadUnlocking(['circus']) ?? search.roadToward('circus');
  if (road) return { key: 'circusRoad', params: {}, ...road };
  const clearing = search.clearing('circus');
  return clearing ? {
    key: 'circusClearing', params: { count: clearing.length }, order: null,
    demolish: clearing.map(({ item: { x, y } }) => [x, y])
  } : null;
}

// Money to spare and nothing pressing: one craft at the academy (#150).
// 1,500 stays in the treasury after paying, and while the arch itself is
// being saved for the advisor does not mention it at all.
const GUILD_SPARE = 1500;
export function guildAdvice(city) {
  if (['marble', 'fullPurse', 'arch'].includes(currentGoal(city)?.id)) return null;
  const id = CRAFT_IDS.find((craft) => !refusal(city, craft) && city.denarii >= CRAFTS[craft].cost + GUILD_SPARE);
  return id ? {
    key: 'guild', order: null, guild: id,
    params: { craft: id, cost: CRAFTS[id].cost, days: CRAFTS[id].days }
  } : null;
}

// Nothing presses: the lowest rating that a building can still raise (#72).
// The city's savings and its last plots go first.
const GOOD_RATING = 80;
function ratingAdvice(city, search) {
  for (const { id, score } of ratingsOf(city).sort((a, b) => a.score - b.score)) {
    if (score >= GOOD_RATING) return null;
    const best = careFor(id).filter((kind) => search.choices(kind).length)
      .map((kind) => ({ kind, ...bestPlace(search, kind, uncovered(city, kind), false) }))
      .filter(({ order, count }) => !order && count >= WORTH_BUILDING).sort((a, b) => b.count - a.count)[0];
    if (best) return { key: 'rating', params: { rating: id, score, building: best.kind }, order: best.kind, turn: best.turn };
  }
  return null;
}

// A fine home on its way to a villa (#175), said only when nothing
// presses: it cannot be ordered, only left room and looked after.
export function villaAdvice(city) {
  const survey = surveyVillas(city);
  for (const home of city.residences) {
    if (home.level < 7) continue;
    const info = villaInfo(city, home, survey);
    if (info.state === 'building') return { key: 'villaBuilding', params: { days: info.days }, order: null };
    if (info.state === 'ready') return { key: 'villaReady', params: { days: info.days, of: VILLA.readyDays }, order: null };
    if (info.state === 'waiting' && info.lacks.length === 1 && info.lacks[0] === 'garden') {
      return { key: 'villaGarden', params: {}, order: null };
    }
  }
  return null;
}

// The villa steps that can be ordered (#175): a finest home with no
// fountain looking after it, in a city with money to spare. First the
// fountain itself, then the aqueduct water it needs to count; each is
// asked for once, while none stands or is being built. The garden
// ground is named in the same breath, because that is the other thing
// every fine home was missing. Not while saving for the arch, as with
// the guild crafts.
const VILLA_SPARE = 1500;
export function villaFountainAdvice(city, search) {
  if (['marble', 'fullPurse', 'arch'].includes(currentGoal(city)?.id)) return null;
  if (city.denarii < ORDER_COSTS.fountain + VILLA_SPARE) return null;
  const survey = surveyVillas(city);
  const waiting = city.residences.some((home) => home.level >= 7 && home.residents > 0 && !home.villa
    && villaInfo(city, home, survey).lacks.includes('fountain'));
  if (!waiting) return null;
  const fountain = city.buildings.some(({ kind }) => kind === 'fountain')
    || city.projects.some(({ kind }) => kind === 'fountain');
  if (!fountain) {
    return !lacks(city, 'fountain') && search.choices('fountain').length
      ? { key: 'villaFountain', params: {}, order: 'fountain' } : null;
  }
  const dry = city.buildings.filter(({ kind, wet }) => kind === 'fountain' && !wet);
  const aqueduct = city.projects.some(({ kind }) => kind === 'aqueduct');
  if (!dry.length || aqueduct || lacks(city, 'aqueduct')) return null;
  // Only a line that actually ends beside that fountain: aqueduct
  // plans also serve thirsty bathhouses, and ordering those would
  // spend the city's money without watering the villa's fountain.
  const reaches = search.choices('aqueduct').findIndex(({ tiles }) => tiles.some(([x, y]) =>
    dry.some((one) => Math.abs(one.x - x) + Math.abs(one.y - y) === 1)));
  return reaches >= 0 ? { key: 'villaAqueduct', params: {}, order: 'aqueduct', turn: reaches } : null;
}

// Nothing to order: say what the city is waiting for (#45).
function calm(city, surplus) {
  const { id: goal, homes, progress } = currentGoal(city) ?? {};
  if (homes) {
    const [count, target] = progress(city);
    return { key: 'homesRising', params: { count, target }, order: null };
  }
  if (['money2000', 'money3000', 'wallBegun'].includes(goal) && city.denarii < ORDER_COSTS['city-wall']) return { key: 'saveForWall', params: { left: ORDER_COSTS['city-wall'] - city.denarii }, order: null };
  if (goal?.startsWith('sold')) return { key: 'sellingOn', params: { count: soldInYear(city), target: Number(goal.slice(4)) }, order: null };
  const missing = lacks(city, 'arch')?.reason;
  if (goal === 'arch' && missing === 'onlyOne') return { key: 'archRising', params: {}, order: null };
  if (goal === 'arch' && missing === 'noMoney') {
    return { key: 'saveForArch', params: { left: ORDER_COSTS.arch - city.denarii }, order: null };
  }
  const left = ARCH_MARBLE - Math.floor(city.stock.marble);
  if ((goal === 'marble' || goal === 'arch') && left > 0) return { key: 'marbleComing', params: { left }, order: null };
  return { key: 'allWell', params: { surplus }, order: null };
}

// The goal is a house and one can be built: say so.
function firstHouse(city, search) {
  if (currentGoal(city)?.id !== 'firstHouse' || city.projects.some(({ kind }) => kind === 'housing')) return null;
  const found = besideTheGoal(city, search, 'housing');
  return found && { key: 'goalNext', params: { building: found.order }, ...found };
}

// The goal's building gives no work, a well or a fire station: it still
// has its turn when people lack work, or the goals stand still for good.
function goalFirst(city, search) {
  const kind = goalOrder(city);
  if (!kind || JOB_ORDERS.includes(kind) || kind === 'arch' || !search.choices(kind).length) return null;
  // More people is not what a city without work needs, but one house is a
  // goal of its own, and it is the player who has to build it (#105).
  if (kind === 'housing') return firstHouse(city, search);
  return { key: 'goalNext', params: { building: kind }, order: kind };
}

function jobAdvice(city, search, percent, urgent) {
  // Work for ten that also brings the trading goal closer (#58), or the good
  // homes: without pottery there are none, however many schools (#105).
  const next = goalFirst(city, search) ?? moreToSell(city, search)
    ?? (currentGoal(city)?.homes ? goodsAdvice(city, search) : null);
  if (next) return next;
  const goal = goalOrder(city);
  const clearing = JOB_ORDERS.includes(goal) && clearingAdvice(city, search, goal);
  if (clearing) return clearing;
  // Work that the houses are waiting for as well comes first (#43).
  const service = serviceAdvice(city, search);
  // The theater is work for eight, and later its large plot is gone (#107).
  if (service && [...JOB_ORDERS, 'theater'].includes(service.order)) return service;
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
  return order ? { key: 'unemployed', params: { percent }, order } : cityFull(city, search, percent);
}

// The one most urgent thing, with real numbers and, where it helps, the
// order that would fix it. A returned order can always be placed now.
export function adviceFor(city) {
  const search = searchIn(city);
  const advice = mostUrgent(city, search);
  // A service goes where it reaches the most homes. The goal's own
  // building does not wait for a road.
  if (ORDERABLE.includes(advice.order) && advice.turn === undefined) {
    const { order = advice.order, turn } = bestPlace(search, advice.order, city.residences, advice.order !== goalOrder(city));
    if (order === 'road' && advice.key === 'unemployed') advice.key = 'unemployedRoad';
    Object.assign(advice, { order, turn });
  }
  return advice;
}

// No field left and the ship brings all it can: the grain town is the only
// way to feed more people, so this comes before the next house (#106).
const FOOD_MARGIN = 60; // rations a month, for 120 people
function grainAdvice(city, noField, shortfall) {
  const { on, amount } = city.harbour.orders.wheat;
  const town = city.routes.towns.grain;
  if (!noField || !on || (town.open && town.on) || shortfall <= -FOOD_MARGIN) return null;
  if (amount < GOODS.wheat.quota) {
    return { key: 'buyMoreWheat', params: { amount: GOODS.wheat.quota }, order: null, trade: { good: 'wheat', amount: GOODS.wheat.quota } };
  }
  const { cost, left } = routeCost(city, 'grain');
  if (!town.open && left > 0) return { key: 'saveForRoute', params: { left }, order: null };
  return { key: 'openRoute', params: { cost, amount: ROUTES.grain.quota }, order: null, route: 'grain' };
}

function mostUrgent(city, search) {
  const { on } = city.harbour.orders.wheat;
  const noField = lacks(city, 'farm')?.reason === 'noField';
  const { committedShortfall: shortfall, months: monthsLeft } = foodOutlook(city);
  const farmAdvice = (key, params) => {
    const kinds = ['farm', 'vegetable-farm'];
    // No field left, and no road that leads to one in time: the ship has wheat (#57).
    if (!on && !firstBuildable(search, kinds)
      && (monthsLeft < 3 || noField || (!search.roadUnlocking(kinds) && !search.roadToward('farm')))) {
      const { quota, price } = GOODS.wheat;
      if (city.denarii >= quota * price) {
        return { key: 'buyWheat', params: { amount: quota }, order: null, trade: { good: 'wheat', amount: quota } };
      }
    }
    if (noField) return { key: 'shipFood', params, order: null };
    const { order, turn } = orRoad(city, search, kinds, true);
    return order === 'road'
      ? { key: 'needRoad', params: {}, order, turn } : { key, params, order };
  };
  const grain = grainAdvice(city, noField, shortfall);
  if (grain) return grain;
  if (city.foodStock <= 0 && shortfall > 0) return farmAdvice('foodOut', {});

  const goalNow = currentGoal(city)?.id;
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
  // Costs nothing and brings money, so it waits for nobody's job (#104): a
  // port with many out of work once never heard of it.
  const selling = sellAdvice(city);
  if (selling) return selling;
  if (urgent?.category === 'treasury') return { key: 'treasuryLow', params: { denarii: city.denarii }, order: null };
  if (urgent?.category === 'monthly-balance') {
    return { key: 'losingMoney', params: { amount: Math.ceil(-city.lastSettlement.netIncome) }, order: null };
  }
  // With food and money in order, the last goal does not wait for the
  // last job to be found (#45).
  const arch = marbleAdvice(city) ?? archAdvice(city, search);
  if (arch) return arch;
  const expansion = expansionAdvice(city, search);
  if (expansion) return expansion;
  // Before houses take the last plot that is large enough.
  const arena = arenaAdvice(city, search);
  if (arena) return arena;
  const lighthouse = lighthouseAdvice(city, search);
  if (lighthouse) return lighthouse;
  const circus = circusAdvice(city, search);
  if (circus) return circus;
  if (urgent?.category === 'unemployment') {
    return jobAdvice(city, search, Math.round(urgent.value * 100), true);
  }

  // Only homes a newcomer can walk to count as vacant: the starting
  // city has plots no road reaches, and counting those once left the
  // advisor saying there was room while nobody could move in.
  const survey = surveyHomes(city);
  const reachable = survey.roads;
  const vacant = city.residences
    .filter((home) => [[1, 0], [-1, 0], [0, 1], [0, -1]]
      .some(([dx, dy]) => reachable.has(`${home.x + dx},${home.y + dy}`)))
    .reduce((sum, home) => sum + home.capacity - home.residents, 0);
  if (vacant < 30) {
    const { order, turn } = orRoad(city, search, ['housing'], true);
    if (order !== 'housing') {
      const goal = goalOnLastPlot(city, search);
      if (goal) return goal;
    }
    return order === 'road'
      ? { key: 'needRoad', params: {}, order, turn }
      : { key: 'housingFull', params: { vacant }, order, ...(turn ? { turn } : {}) };
  }
  if (shortfall > 0 || (goalNow === 'wheatByShip' && !on)) {
    return farmAdvice('foodShrinking', { months: Math.floor(monthsLeft) });
  }
  const market = buildingOf(city, 'market');
  const waiting = city.residences.filter((home) => home.residents > 0 && homeNeeds(city, home, survey) === 'market').length;
  if (!market.complete && waiting > 0) {
    return { key: 'marketSoon', params: { progress: Math.floor(market.progress), waiting }, order: null };
  }
  // Nothing urgent. Keep unemployment from becoming urgent, then walk
  // the current goal. Housing only helps when homes are filling up:
  // suggesting it while hundreds of places stand empty is what filled
  // the city with people and no work in the first place. The first
  // house is the exception, because it is the first goal.
  const surplus = Math.floor(-shortfall);
  const goal = currentGoal(city);
  const wanted = goalOrder(city);
  const towardGoal = () => {
    const clearing = clearingAdvice(city, search, wanted);
    if (clearing) return clearing;
    const { order, turn } = orRoad(city, search, [wanted]);
    return order && { key: 'allWell', params: { surplus }, order, turn };
  };
  // The goal's own building, then what the most houses wait for (#43).
  // When that is the same thing, the houses are the better reason to give.
  const service = serviceAdvice(city, search);
  const building = (service?.order === wanted && service) || (wanted && wanted !== 'housing' && towardGoal()) || service;
  // The opening steps say what they are for (#164); the choice names both
  // sides, and the advisor picks the school.
  if (building && ['firstHouse', 'firstWell', 'firstRoad', 'schoolOrBath'].includes(goal?.id)
    && building.order === wanted) return { ...building, key: goal.id };
  if (building) return building;
  const goods = goal?.id !== 'firstHouse' && (goodsAdvice(city, search) ?? moreToSell(city, search));
  if (goods) return goods;
  if (unemployment > 0.08) {
    const advice = jobAdvice(city, search, Math.round(unemployment * 100), false);
    if (advice.order || advice.demolish) return advice;
  }
  const villaFountain = villaFountainAdvice(city, search);
  if (villaFountain) return villaFountain;
  if (wanted === 'housing' && (vacant < 150 || goal.id === 'firstHouse')) {
    const housing = towardGoal();
    if (housing) return goal.id === 'firstHouse' ? { ...housing, key: 'firstHouse' } : housing;
  }
  if (vacant < 150) {
    const { order, turn } = orRoad(city, search, ['housing']);
    if (order) return { key: 'allWell', params: { surplus }, order, turn };
  }
  const rating = ratingAdvice(city, search);
  if (rating) return rating;
  // A craft instead of "all is well", never instead of what the city is
  // waiting for: good homes rising, the wall or the arch being saved for.
  const quiet = calm(city, surplus);
  return quiet.key === 'allWell' ? villaAdvice(city) ?? guildAdvice(city) ?? quiet : quiet;
}

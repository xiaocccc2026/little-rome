// What a tap on a house or a building tells (#128): what it does, what it
// lacks and how to mend that. Pure rules; the words are in
// src/i18n-insight.js, the card is src/details-view.js.
import { chainOf, isSite } from './chains.js';
import { GRANARY_CAPACITY, MONTHLY_FOOD_PER_FARM, MONTHLY_FOOD_PER_VEGETABLE_FARM, foodPerMonth } from './game-state.js';
import { MAX_HOUSE_LEVEL, homeNeeds, missingServices, surveyHomes } from './housing.js';
import { spotFor } from './info-map.js';
import { moodOf } from './mood.js';
import { ORDER_SPECS, planAt } from './orders.js';
import { SERVICE_RANGE, homesReached, isServing, rangeOf, tilesOfBuilding } from './services.js';
import { roomFor, totalStock } from './warehouse-stock.js';
import { scenarioOf } from './scenarios.js';
import { citizenOf } from './townspeople.js';
import { VILLA, villaInfo } from './villa.js';
import { BATCH, HANDS, LOAD, PILE, daysLeft, handsIn, nextWorks, worksState } from './workshops.js';

const line = (key, params = {}) => ({ key, params });
// `act` is what the button does: { order, at?, home? }, { trade } or none.
const lack = (key, params = {}, act = null) => ({ key, params, act });
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];
export const isHome = (thing) => thing.residents !== undefined;
const orderFor = (kind) => (kind === 'temple' ? 'small-temple' : kind);
const burnt = (city, { fire }) => lack('repair', { days: Math.max(1, fire.until - city.events.day) });

// The free tile beside a house that takes the least road to reach.
export function roadTowards(city, { x, y }) {
  return SIDES.map(([dx, dy]) => planAt(city, 'road', x + dx, y + dy).plan).filter(Boolean)
    .sort((a, b) => a.tiles.length - b.tiles.length)[0]?.tiles.at(-1) ?? null;
}

function missingService(city, home, kind) {
  if (!Object.hasOwn(SERVICE_RANGE, kind)) { // pottery, oil or wine (#53)
    const next = nextWorks(city, [kind]);
    return next ? lack('goods', { good: kind }, { order: next }) : lack('goodsComing', { good: kind });
  }
  const reaches = (building) => homesReached([home], building.kind, tilesOfBuilding(building), rangeOf(building)).length > 0;
  const same = (item) => item.kind === kind || (kind === 'temple' && item.kind === 'small-temple') || (kind === 'well' && item.kind === 'fountain');
  const closed = city.buildings.find((building) => same(building) && !isServing(building) && reaches(building));
  if (closed?.complete === false) return lack('building', { building: closed.kind });
  if (closed && closed.kind !== 'fountain') return lack('closedNear', { building: closed.kind, staff: closed.workersAssigned ?? 0, of: closed.workersRequired ?? 0 });
  const coming = city.projects.find((project) => same(project) && homesReached([home], project.kind, project.tiles).length > 0);
  if (coming) return lack('building', { building: coming.kind });
  const order = orderFor(kind);
  return lack('service', { building: order }, Object.hasOwn(ORDER_SPECS, order) ? { order, home } : null);
}

function ofHome(city, home) {
  const survey = surveyHomes(city);
  const { score } = moodOf(city, home);
  const has = [...(survey.served.get(home) ?? [])];
  const lines = [line('people', { now: home.residents, of: home.capacity })];
  if (home.residents) lines.push(line('mood', { score }));
  if (has.length) lines.push(line('gets', { kinds: [...new Set(has.filter((kind) => !(kind === 'well' && has.includes('fountain')) && !(kind === 'temple' && has.includes('small-temple'))))] }));
  const needs = homeNeeds(city, home, survey);
  if (needs === 'road') {
    const at = roadTowards(city, home);
    return { lines, lacks: [lack('road', {}, at && { order: 'road', at })] };
  }
  if (home.fire) return { lines, lacks: [burnt(city, home)] };
  const lacks = [];
  if (city.foodStock <= 0) lacks.push(lack('food', {}, { order: 'farm' }));
  if (home.level < MAX_HOUSE_LEVEL) lacks.push(...missingServices(home, survey).map((kind) => missingService(city, home, kind)));
  if (needs === 'cold') lacks.push(lack('cold'));
  if (needs === 'people') lines.push(line('waiting', { count: (home.level + 1) * 2 - home.residents }));
  if (needs === 'best') {
    // The villa (#175): who lives there, and why it could grow.
    const villa = villaInfo(city, home);
    if (villa.state === 'done') {
      const who = Array.from({ length: 12 }, (_, i) => citizenOf(city, i)).find((one) => one?.home === home);
      lines.push(line(who ? 'villaWho' : 'villaHome', { name: who?.name ?? '', count: home.residents }));
      lines.push(line('villaWhy'));
      if (villa.days > 0) lines.push(line('villaLack', { days: VILLA.lackDays - villa.days }));
    } else if (villa.state === 'building') lines.push(line('villaBuilding', { days: villa.days }));
    else if (villa.state === 'ready') lines.push(line('villaReady', { days: villa.days, of: VILLA.readyDays }));
    else if (villa.lacks.length) lines.push(line('villaWaiting', { lacks: villa.lacks }));
    else lines.push(line('best'));
  }
  if (needs === null) lines.push(line('growing'));
  return { lines, lacks };
}

// A full shelf empties by itself once the ship takes that good.
const shelfFull = (city, good) => (city.harbour.orders[good]?.on ? lack('shelfSelling', { good }) : lack('shelfFull', { good }, { trade: good }));

function ofWorks(city, works) {
  const { good, raw, site, workshop } = chainOf(works.kind);
  const hands = handsIn(city).get(works);
  const state = worksState(city, works, hands);
  const lines = isSite(works.kind)
    ? [line('site', { good: raw, amount: Math.floor(works.store), of: PILE })]
    : [line('workshop', { raw, amount: works.raw, good, made: works.made })];
  lines.push(line('hands', { now: hands, of: HANDS }));
  if (!isSite(works.kind) && state === 'working') lines.push(line('batch', { days: works.batch === null ? 6 : daysLeft(works, hands), count: BATCH, good }));
  const any = (kind) => [...city.buildings, ...city.projects].some((item) => item.kind === kind);
  const lacks = {
    fire: () => burnt(city, works),
    hands: () => lack('hands', {}, { order: 'housing' }),
    noWorkshop: () => (any(workshop) ? lack('building', { building: workshop }) : lack('noWorkshop', { building: workshop }, { order: workshop })),
    raw: () => (any(site) ? lack('rawComing', { raw, building: site }) : lack('raw', { raw, building: site }, { order: site })),
    // A full site is only waiting: its workshop has enough.
    full: () => (isSite(works.kind) ? null : shelfFull(city, good)),
    working: () => (isSite(works.kind) && !any(workshop) ? lacks.noWorkshop() : null)
  };
  const missing = lacks[state]?.();
  return { lines, lacks: missing ? [missing] : [] };
}

const someoneFree = ({ residents, workersRecruited = 0, buildersAssigned = 0 }) => workersRecruited + buildersAssigned < residents;
function ofPublic(city, building) {
  const lines = [];
  const lacks = [];
  const { kind, workersAssigned: staff = 0, workersRequired: of = 0 } = building;
  const open = isServing(building);
  if (SERVICE_RANGE[kind]) {
    const count = homesReached(city.residences, kind, tilesOfBuilding(building), rangeOf(building)).length;
    lines.push(line(open ? 'serves' : 'wouldServe', { count, range: rangeOf(building) }));
    if (!count) lacks.push(lack('noHomes'));
  }
  if (of) lines.push(line('staff', { now: staff, of }));
  if (building.monthlyMaintenance) lines.push(line('upkeep', { cost: building.monthlyMaintenance }));
  if (building.fire) return { lines, lacks: [burnt(city, building)] };
  if (kind === 'fountain' && !building.wet) lacks.push(lack('dry', {}, { order: 'aqueduct' }));
  if (staff < of) {
    // The recruiter takes whoever has no work yet; else more people are needed.
    lacks.push(city.residences.some(someoneFree) ? lack(staff * 2 < of ? 'staffClosed' : 'staffComing', { count: of - staff })
      : lack('staffNobody', { count: of - staff }, { order: 'housing' }));
  }
  if (kind === 'bathhouse' && !building.wet) lines.push(line('bathWater'));
  return { lines, lacks };
}

function ofGranary(city) {
  const { produced, eaten } = foodPerMonth(city);
  const lines = [line('granary', { food: Math.round(city.foodStock), of: GRANARY_CAPACITY }), line('foodFlow', { produced: Math.round(produced), eaten: Math.round(eaten) })];
  if (eaten <= produced) return { lines, lacks: [] };
  return { lines, lacks: [lack('foodRunsOut', { months: Math.max(0, Math.floor(city.foodStock / (eaten - produced))) }, { order: 'farm' })] };
}

function ofWarehouse(city) {
  const { shelves } = scenarioOf(city);
  const goods = Object.keys(city.stock);
  const lines = [line('goodsIn', { goods: goods.map((good) => [good, Math.floor(city.stock[good])]), total: Math.floor(totalStock(city.stock)) })];
  const full = goods.find((good) => ['pottery', 'oil', 'wine'].includes(good) && roomFor(city.stock, good, shelves) < LOAD);
  return { lines, lacks: full ? [shelfFull(city, full)] : [] };
}

const FARMS = { 'wheat-farm': MONTHLY_FOOD_PER_FARM, 'vegetable-farm': MONTHLY_FOOD_PER_VEGETABLE_FARM };

// { about, lines, lacks }: `about` names the building for its one sentence.
export function detailsOf(city, thing) {
  if (isHome(thing)) return { about: null, ...ofHome(city, thing) };
  const { kind } = thing;
  const about = { 'wheat-farm': 'farm', temple: 'small-temple' }[kind] ?? kind;
  if (kind === 'market' && thing.complete === false) return { about, lines: [line('progress', { percent: Math.floor(thing.progress) })], lacks: [] };
  if (chainOf(kind)) return { about, ...ofWorks(city, thing) };
  if (FARMS[kind]) return { about, lines: [line('farm', { food: FARMS[kind], people: FARMS[kind] * 2 })], lacks: [] };
  if (kind === 'granary') return { about, ...ofGranary(city) };
  if (kind === 'warehouse') return { about, ...ofWarehouse(city) };
  return { about, ...ofPublic(city, thing) };
}

// What the button starts: { order, turn } or { order, at }, once it is pressed.
export function wayToMend(city, { order, at, home }) {
  if (at || !home || !Object.hasOwn(SERVICE_RANGE, order)) return { order, at, turn: 0 };
  return spotFor(city, order, [home]) ?? { order, turn: 0, tooFar: true };
}

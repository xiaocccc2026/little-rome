// Taking the last order back (#129): one step, kept in memory only. An order
// goes back while its site is not finished, for all its money; what was
// taken down or moved returns within a month if the ground is still free.
// Pure rules on the city state.
import { putBackBuilt } from './record.js';
import { decorGivesWay } from './decor.js';
import { demolish, planDemolish } from './demolish.js';
import { populationOf } from './game-state.js';
import { isTaken, moveBack, whyNotBack } from './move.js';
import { updateWater } from './orders.js';

export const UNDO_DAYS = 30;

// The list each thing stands in, and what it may share a tile with
// (see takenTiles in src/orders.js).
const LISTS = { site: 'projects', house: 'residences', building: 'buildings', road: 'roads', aqueduct: 'aqueducts' };
const sharesWith = (type, item) => {
  const kind = type === 'site' ? item.kind : type;
  if (kind === 'aqueduct') return ['roads', 'walls'];
  if (type === 'road') return ['aqueducts', 'walls']; // through a gate
  return kind === 'road' || item.streets ? ['aqueducts'] : [];
};

// What taking things down is about to change, to be put back later.
const before = (city, things) => ({
  things: things.map(({ type, item }) => ({ type, item, at: city[LISTS[type]]?.indexOf(item) ?? -1 })),
  homes: city.residences.map((home) => ({ home, residents: home.residents, workers: home.workersRecruited })),
  access: city.buildings.map((building) => ({ building, access: building.access })),
  built: { ...city.built }
});

// The people of the houses that went: those still in the home they moved
// to, and those who had left the city. Who works keeps the work, and nobody
// works twice: workers only change homes here.
function comeHome({ homes, houses, leaving }) {
  let people = leaving;
  let workers = 0;
  for (const { home, moved, hired } of homes) {
    const back = Math.min(moved, home.residents);
    home.residents -= back;
    people += back;
    const working = Math.max(Math.min(hired, back, home.workersRecruited), home.workersRecruited - home.residents);
    home.workersRecruited -= working;
    workers += working;
  }
  for (const { item, residents, hired } of houses) {
    item.residents = Math.min(residents, people);
    people -= item.residents;
    item.workersRecruited = Math.min(hired, workers, item.residents);
    workers -= item.workersRecruited;
  }
  for (const { item } of houses) {
    const more = Math.min(workers, item.residents - item.workersRecruited);
    item.workersRecruited += more;
    workers -= more;
  }
}

export function createUndo(city) {
  let last = null; // { kind: 'order' | 'demolish' | 'move', ... }

  // Why the last demolition cannot come back now, or null.
  function whyNotReturn({ things, plan }) {
    for (const { type, item, tiles } of things) if (isTaken(city, tiles, ...sharesWith(type, item))) return 'taken';
    if (plan.refund > 0 && city.denarii < plan.refund) return 'noMoney';
    return plan.marble > 0 && city.stock.marble < plan.marble ? 'noMarble' : null;
  }

  function putBack({ things, plan, moves, access, built }) {
    // The first of each list first, so that all get their old places.
    for (const { type, item, at } of [...things].sort((a, b) => a.at - b.at)) {
      const list = city[LISTS[type]];
      list.splice(Math.min(at, list.length), 0, item);
      if (item.workersAssigned) item.workersAssigned = 0; // recruits again
    }
    decorGivesWay(city, things.flatMap(({ tiles }) => tiles)); // (#111)
    comeHome(moves);
    for (const { building, road } of access) building.access = road;
    for (const [kind, count] of built) putBackBuilt(city, kind, count);
    city.denarii -= plan.refund;
    city.stock.marble -= plan.marble;
    city.population = populationOf(city);
    updateWater(city);
  }

  // { kind, params, reason? }, or null when there is nothing to take back.
  // `params` say what the messages need.
  function available() {
    if (!last) return null;
    if (last.kind === 'order') {
      // One order, or a whole blueprint ordered at once (#156): what is
      // still a site comes back together, for all its money.
      const projects = last.projects.filter((project) => city.projects.includes(project));
      if (!projects.length) return null; // finished, or called off
      const refund = projects.reduce((sum, project) => sum
        + (isUntouched(project) ? project.cost : planDemolish(city, siteOf(project)).refund), 0);
      const marble = projects.reduce((sum, project) => sum + (project.marble ?? 0), 0);
      return { kind: 'order', params: { things: projects.flatMap(siteOf), count: projects.length, refund, marble } };
    }
    if (city.gameDay - last.day > UNDO_DAYS) return null;
    if (last.kind === 'move') {
      const { building, cost } = last.moved;
      const reason = whyNotBack(city, last.moved);
      if (reason === 'nothing') return null;
      const type = city.residences.includes(building) ? 'house' : 'building';
      return { kind: 'move', params: { things: [{ type, item: building }], count: 1, refund: cost, marble: 0 }, ...(reason ? { reason } : {}) };
    }
    const reason = whyNotReturn(last);
    const { things, plan: { refund, marble } } = last;
    return { kind: 'demolish', params: { things, count: things.length, refund, marble }, ...(reason ? { reason } : {}) };
  }

  // Take it back. Returns { kind, params, tiles, oldTiles? }: what to draw
  // again and where, or { reason, params }; null when nothing was left.
  function undo() {
    const now = available();
    if (!now || now.reason) return now;
    const { projects, moved, things } = last;
    if (now.kind === 'order') {
      const sites = now.params.things;
      const { refund } = demolish(city, sites);
      city.denarii += now.params.refund - refund;
    }
    if (now.kind === 'move') moveBack(city, moved);
    if (now.kind === 'demolish') putBack(last);
    last = null;
    return {
      ...now, tiles: projects ? now.params.things.flatMap(({ item }) => item.tiles) : moved?.oldTiles ?? things.flatMap(({ tiles }) => tiles),
      ...(moved ? { oldTiles: moved.tiles } : {})
    };
  }

  return {
    noteOrder(project) { last = { kind: 'order', projects: [project] }; },
    // A blueprint ordered all at once comes back all at once (#156).
    noteOrders(projects) { if (projects.length) last = { kind: 'order', projects: [...projects] }; },
    // What waited for its street joins the same taking-back (#156).
    addOrders(projects) {
      if (!projects.length) return;
      if (last?.kind === 'order') last.projects.push(...projects);
      else last = { kind: 'order', projects: [...projects] };
    },
    // What moveBuilding returned.
    noteMove(moved) { last = { kind: 'move', moved, day: city.gameDay }; },
    // Take things down and remember them. Returns what demolish returns.
    demolish(picked) {
      const once = picked.filter(({ item }, index) => picked.findIndex((other) => other.item === item) === index);
      const old = before(city, once);
      const tiles = once.map((thing) => planDemolish(city, [thing]).tiles);
      const plan = demolish(city, once);
      if (plan.reason) return plan;
      const gone = new Set(once.map(({ item }) => item));
      last = {
        kind: 'demolish', day: city.gameDay, plan,
        things: old.things.map((thing, index) => ({ ...thing, tiles: tiles[index] })),
        moves: {
          leaving: plan.leaving,
          houses: old.homes.filter(({ home }) => gone.has(home)).map(({ home, residents, workers }) => ({ item: home, residents, hired: workers })),
          homes: old.homes.filter(({ home, residents }) => !gone.has(home) && home.residents > residents)
            .map(({ home, residents, workers }) => ({ home, moved: home.residents - residents, hired: Math.max(0, home.workersRecruited - workers) }))
        },
        access: old.access.filter(({ building, access }) => building.access !== access).map(({ building, access }) => ({ building, road: access })),
        built: Object.entries(old.built).map(([kind, count]) => [kind, count - city.built[kind]]).filter(([, count]) => count > 0)
      };
      return plan;
    },
    available,
    undo,
    clear() { last = null; }
  };
}

const siteOf = (project) => [{ type: 'site', item: project }];
// Built in parts, but nobody has begun: all of it comes back (#73).
const isUntouched = ({ paid, progress }) => paid === 1 && progress === 0;

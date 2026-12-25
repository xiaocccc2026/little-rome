import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { writeIssue, startChronicle } from '../src/chronicle.js';
import { restoreCity, serializeCity } from '../src/city-save.js';
import { demolish, thingOn } from '../src/demolish.js';
import { SECONDS_PER_DAY, createGameState } from '../src/game-state.js';
import { settleShip, tradePlan } from '../src/harbour.js';
import { translations } from '../src/i18n.js';
import { advanceProject, completeProject, placeOrder, planAt, planOrder, takenTiles } from '../src/orders.js';
import { personText } from '../src/people-talk.js';
import { riverKind } from '../src/pixel-art.js';
import { cartRoute, routeTiles } from '../src/street-life.js';
import {
  VISITORS, VISITOR_ROUTES, advanceVisitors, meetVisitor, rumourOf, startingVisitors, statueWaits, veteranPost, visitorsHere
} from '../src/visitors.js';

const reopened = (city) => restoreCity(JSON.parse(JSON.stringify(serializeCity(city))));
const onDay = (city, day) => {
  city.gameDay = day;
  city.elapsedGameSeconds = (day - 1) * SECONDS_PER_DAY;
  advanceVisitors(city);
  return city;
};
const library = { kind: 'library', x: 12, y: 3, access: [12, 4], public: true, workersRequired: 20, workersAssigned: 0, monthlyMaintenance: 1 };
// What each of them waits for.
const READY = {
  poet: (city) => city.buildings.push({ ...library }),
  trader: (city) => { city.visitors.sold = ['pottery', 'oil', 'wine']; },
  veteran: (city) => { city.residences.forEach((home) => { home.residents = home.capacity; }); city.residences.push(...Array.from({ length: 40 }, (_, index) => ({ ...city.residences[0], x: 40 + index }))); city.population = city.residences.reduce((sum, { residents }) => sum + residents, 0); }
};
// The days each one is seen on, over `years`, met on no day.
const daysSeen = (city, id, years = 3) => {
  const days = [];
  for (let day = 1; day <= years * 360; day += 1) if (visitorsHere(onDay(city, day)).includes(id)) days.push(day);
  return days;
};

test('nobody special comes before the city is ready for them', () => {
  const city = createGameState();
  for (const id of VISITORS) {
    assert.deepEqual(daysSeen(city, id), [], id);
    assert.equal(meetVisitor(city, id), false);
  }
  assert.deepEqual(city.visitors, startingVisitors());
});

test('ready, each surely comes, and whoever is missed comes again every year', () => {
  for (const id of VISITORS) {
    const city = createGameState();
    READY[id](city);
    const days = daysSeen(city, id);
    const years = days.map((day) => Math.floor((day - 1) / 360));
    assert.deepEqual([...new Set(years)].slice(0, 3), [0, 1, 2], id);
    const first = days.filter((day) => day <= 360);
    assert.equal(first.length, { poet: 11, trader: 38, veteran: 80 }[id], `${id} stays ${first.length} days`);
  }
});

test('met once: one gift, never a second, the same after opening the city again', () => {
  for (const id of VISITORS) {
    let city = createGameState();
    READY[id](city);
    const [day] = daysSeen(structuredClone(city), id, 1);
    onDay(city, day);
    assert.equal(meetVisitor(city, id), true);
    const after = structuredClone(city.visitors);
    assert.equal(meetVisitor(city, id), false);
    if (id === 'veteran') city.residences = createGameState().residences; // tiles off the map are for counting only
    city = reopened(city);
    assert.deepEqual(city.visitors, after);
    for (let later = day + 1; later < day + 900; later += 1) {
      onDay(city, later);
      assert.equal(meetVisitor(city, id), false, `${id} on day ${later}`);
      assert.ok(!visitorsHere(city).includes(id) || later - day <= 38, `${id} is back on day ${later}`);
    }
    assert.deepEqual(city.visitors, after);
  }
});

test('missed, saved and opened: the merchant keeps his date', () => {
  const city = createGameState();
  READY.trader(city);
  onDay(city, 20);
  assert.equal(city.visitors.came, 0);
  const again = reopened(city);
  assert.deepEqual(daysSeen(again, 'trader', 2).filter((day) => day > 20), daysSeen(city, 'trader', 2).filter((day) => day > 20));
});

test('the merchant: the next ship pays a fifth more for one good, one ship only', () => {
  const ship = (met) => {
    const city = createGameState();
    READY.trader(city);
    Object.assign(city.stock, { pottery: 30, wine: 15 });
    Object.assign(city.harbour.orders.wine, { on: true, amount: 10, keep: 0 });
    onDay(city, 14);
    if (met) meetVisitor(city, 'trader');
    const { income, net } = tradePlan(city);
    const before = city.denarii;
    onDay(city, 22);
    const done = settleShip(city);
    assert.deepEqual([done.income, done.net, city.denarii - before], [income, net, net]);
    return { city, income };
  };
  const [plain, better] = [ship(false), ship(true)];
  assert.equal(better.income - plain.income, 8); // pottery brings 40, wine 40
  assert.equal(better.city.visitors.bonus, false);
  assert.equal(reopened(better.city).visitors.bonus, false);
  // A ship that buys nothing leaves the promise standing.
  const { city } = ship(false);
  city.visitors.met = {};
  meetVisitor(onDay(city, 23), 'trader');
  city.stock = { pottery: 0, oil: 0, wine: 0, marble: 0 };
  settleShip(onDay(city, 53));
  assert.equal(city.visitors.bonus, true);
});

test('they walk where one can walk: a road that stays, or free ground by the dock', () => {
  const city = createGameState();
  const roads = new Set(city.roads.map(({ x, y }) => `${x},${y}`));
  const taken = takenTiles(city);
  for (const [x, y] of routeTiles(cartRoute({ out: VISITOR_ROUTES.veteran }))) assert.ok(roads.has(`${x},${y}`), `${x},${y}`);
  for (const [x, y] of routeTiles(VISITOR_ROUTES.trader)) {
    assert.ok(!taken.has(`${x},${y}`) && riverKind(x + 4, y) === 'grass', `${x},${y}`);
  }
});

test('three kinds sold is what brings him, counted ship by ship', () => {
  const city = createGameState();
  Object.assign(city.stock, { pottery: 30, oil: 15, wine: 15 });
  settleShip(onDay(city, 22));
  assert.deepEqual(city.visitors.sold, ['pottery']);
  for (const good of ['oil', 'wine']) city.harbour.orders[good].on = true;
  settleShip(onDay(city, 52));
  assert.deepEqual([...city.visitors.sold].sort(), ['oil', 'pottery', 'wine']);
});

test('the statue waits for a place, costs nothing, and goes back when taken down', () => {
  const city = createGameState();
  assert.equal(planOrder(city, 'statue').reason, 'noStatue');
  READY.poet(city);
  meetVisitor(onDay(city, 289), 'poet');
  assert.ok(statueWaits(city));
  // No room anywhere: it is kept, also in a save.
  const full = reopened(city);
  const taken = takenTiles(full);
  const tiles = [];
  for (let x = -4; x <= 18; x += 1) for (let y = -4; y <= 12; y += 1) if (!taken.has(`${x},${y}`)) tiles.push([x, y]);
  full.projects.push({ kind: 'housing', x: 0, y: 0, tiles, access: [5, 6], progress: 0, cost: 10 });
  assert.equal(planOrder(full, 'statue').reason, 'noSpot');
  assert.ok(statueWaits(reopened(full)));
  full.projects = [];
  assert.ok(planOrder(full, 'statue').plan, 'room again');

  const money = city.denarii;
  const { plan } = planOrder(city, 'statue', 3);
  assert.ok(planAt(city, 'statue', plan.x, plan.y).plan);
  const { project } = placeOrder(city, plan);
  assert.ok(!statueWaits(city) && !statueWaits(reopened(city)));
  assert.equal(planOrder(city, 'statue').reason, 'noStatue');
  while (!advanceProject(project, 3, 1));
  completeProject(city, project);
  assert.ok(!statueWaits(reopened(city)));
  assert.equal(planOrder(city, 'statue').reason, 'noStatue');
  demolish(city, [thingOn(city, plan.x, plan.y)]);
  assert.equal(city.denarii, money);
  assert.ok(statueWaits(city));
});

test('the veteran joins the guards, whatever stands there', () => {
  const city = createGameState();
  assert.equal(veteranPost(city), null);
  city.visitors.met.veteran = 200;
  assert.deepEqual(veteranPost(city), [17, 4]);
  assert.ok(takenTiles(city).has('17,4'));
  city.residences.push({ ...city.residences[0], x: 17, y: 4 });
  assert.deepEqual(veteranPost(city), [16.5, 4.5]);
});

test('the paper drops a hint before each of them comes, in place of one line', () => {
  for (const [id, month] of [['poet', 9], ['trader', 3], ['veteran', 6]]) {
    const city = createGameState();
    READY[id](city);
    city.foodStock = 5000;
    startChronicle(city, 1);
    city.gameDay = month * 30 + 1;
    assert.ok(!visitorsHere(city).includes(id), 'a hint, not a report');
    assert.equal(rumourOf(city), id);
    const { lines } = writeIssue(city);
    assert.equal(lines.length, 3);
    assert.equal(lines.filter(({ key }) => key === id).length, 1);
    city.visitors.met[id] = 1;
    assert.equal(rumourOf(city), null);
  }
});

test('saves from before the visitors open; broken ones do not', () => {
  const saved = JSON.parse(JSON.stringify(serializeCity(createGameState())));
  delete saved.visitors;
  delete saved.built.statue;
  saved.harbour.last = { amounts: { pottery: 5, oil: 0, wine: 3, marble: 0, wheat: 0 }, income: 1, spending: 0, net: 1 };
  assert.deepEqual(restoreCity(saved).visitors, { ...startingVisitors(), sold: ['pottery', 'wine'] });
  assert.throws(() => restoreCity({ ...saved, visitors: { ...startingVisitors(), met: { ghost: 3 } } }), /visitors/);
});

test('what they say and leave, in three languages, and pictures for all', () => {
  const city = createGameState();
  const said = new Set();
  for (const [locale, words] of Object.entries(translations)) {
    const t = (key) => words[key];
    const fill = (key, params) => t(key).replace(/\{(\w+)\}/g, (_, name) => params[name]);
    for (const id of VISITORS) {
      const text = personText(city, { is: id }, { t, fill, locale });
      assert.ok(!text.includes('undefined'));
      said.add(text);
      assert.ok(words[`met_${id}`]);
      for (const variant of [0, 1, 2]) assert.ok(words[`news_${id}_${variant}`]);
      for (const name of [`people/${id}`, `ui/portrait-${id}`, `ui/portrait-${id}-unknown`]) {
        assert.ok(readFileSync(new URL(`../assets/${name}.png`, import.meta.url)).length);
      }
    }
    assert.ok(personText(city, { is: 'veteran', guards: true }, { t, fill, locale }).includes(words.visitorGuards));
  }
  assert.equal(said.size, 9);
});

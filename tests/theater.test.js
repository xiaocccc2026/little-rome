// The theater of the frontier village (#107).
import test from 'node:test';
import assert from 'node:assert/strict';
import { restoreCity, serializeCity } from '../src/city-save.js';
import { siteArt } from '../src/city-art.js';
import { stepFor } from '../src/city-rating.js';
import { codexBuildings } from '../src/codex.js';
import { clearingFor, demolish, thingOn } from '../src/demolish.js';
import { buildingOf, createGameState } from '../src/game-state.js';
import { adviceFor } from '../src/guidance.js';
import { MAX_HOUSE_LEVEL, growthStep, missingServices, surveyHomes } from '../src/housing.js';
import { translations } from '../src/i18n.js';
import { advanceProject, completeProject, orderChoices, placeOrder, planAt, planOrder } from '../src/orders.js';
import { SCENARIOS, SCENARIO_IDS } from '../src/scenarios.js';
import { homesReached, isServing, rangeOf, tilesOfBuilding } from '../src/services.js';
import { playCity } from './play-city.mjs';

const build = (city, kind, turn = 0) => {
  const { project } = placeOrder(city, planOrder(city, kind, turn).plan);
  while (!advanceProject(project, 3, 2, city));
  return completeProject(city, project);
};
const village = () => Object.assign(createGameState('frontier'), { denarii: 5000 });

test('the frontier can build a theater like the one other cities begin with, once', () => {
  const city = village();
  const { project } = placeOrder(city, planOrder(city, 'theater').plan);
  assert.equal(city.denarii, 4950);
  assert.equal(project.tiles.length, 9);
  assert.equal(planOrder(city, 'theater').reason, 'oneTheater', 'one is on its way');
  assert.deepEqual(restoreCity(serializeCity(city)), city);
  const theater = completeProject(city, project);
  const { x, y, access, ...same } = theater;
  const { x: a, y: b, ...first } = buildingOf(createGameState(), 'theater');
  assert.deepEqual(same, first);
  assert.equal(rangeOf(theater), 16);
  assert.equal(planOrder(city, 'theater').reason, 'oneTheater');
  assert.deepEqual(restoreCity(serializeCity(city)), city);
  // It may come down again, and then there is room for another.
  assert.equal(demolish(city, [thingOn(city, x, y)]).refund, 25);
  assert.equal(city.built.theater, 0);
  assert.ok(planOrder(city, 'theater').plan);
});

test('a city that began with a theater cannot have a second, and nothing asks for one', () => {
  for (const id of ['road', 'port']) {
    const city = Object.assign(createGameState(id), { denarii: 5000 });
    assert.equal(planOrder(city, 'theater').reason, 'oneTheater', id);
    const { x, y } = planOrder(village(), 'theater').plan;
    assert.ok(!planAt(city, 'theater', x, y).plan);
    // Homes out of its reach do not send the player for another.
    for (const home of city.residences) Object.assign(home, { residents: 20, level: 6 });
    city.buildings.find(({ kind }) => kind === 'theater').x = -8;
    assert.ok(city.residences.some((home) => missingServices(home, surveyHomes(city, { planned: true })).includes('theater')));
    assert.notEqual(stepFor(city, 'wealth')?.order, 'theater');
    assert.notEqual(adviceFor(city).order, 'theater');
  }
});

test('with the theater a home on the frontier reaches the top', () => {
  const city = village();
  const near = (kind, home) => {
    const turn = orderChoices(city, kind).findIndex(({ tiles }) => homesReached([home], kind, tiles).length);
    const building = build(city, kind, turn);
    building.workersAssigned = building.workersRequired;
    return building;
  };
  const home = city.residences.find(({ residents }) => residents > 0);
  Object.assign(home, { level: 6, residents: 20 });
  Object.assign(buildingOf(city, 'market'), { complete: true, progress: 100 });
  buildingOf(city, 'temple').workersAssigned = 2;
  for (const kind of ['well', 'school', 'bathhouse', 'library']) near(kind, home);
  Object.assign(city.stock, { pottery: 40, oil: 40, wine: 40 });
  assert.deepEqual(missingServices(home, surveyHomes(city)), ['theater']);
  const theater = near('theater', home);
  assert.ok(isServing(theater) && homesReached([home], 'theater', tilesOfBuilding(theater)).length);
  assert.deepEqual(missingServices(home, surveyHomes(city)), []);
  for (let step = 0; step < 60 && home.level < MAX_HOUSE_LEVEL; step += 1) growthStep(city);
  assert.equal(home.level, MAX_HOUSE_LEVEL);
});

for (const movingIn of ['newest', 'oldest']) {
  test(`the advisor asks for the theater when homes wait only for that, ${movingIn} homes first`, () => {
    let stands = null;
    let top = null;
    const { city, seen } = playCity({
      city: createGameState('frontier'), movingIn, years: 3,
      onDay: (now, day) => {
        if (now.built.theater) stands ??= day;
        if (now.residences.some(({ level, residents }) => level === MAX_HOUSE_LEVEL && residents > 0)) top ??= day;
      }
    });
    assert.equal(seen.orders.theater, 1);
    assert.ok(stands < 720, `the theater stood on day ${stands}`);
    assert.ok(top < 1000, `the first top home came on day ${top}`);
    assert.deepEqual(seen.unbuildableAdvice, []);
    assert.equal(city.buildings.filter(({ kind }) => kind === 'theater').length, 1);
  });
}

test('a village with no room left is shown which houses to clear', () => {
  const city = village();
  while (planOrder(city, 'theater').plan) {
    const { x, y, tiles } = planOrder(city, 'theater').plan;
    const spot = [[x, y], ...tiles].map((tile) => planAt(city, 'housing', ...tile).plan).find(Boolean);
    completeProject(city, placeOrder(city, spot).project);
  }
  assert.equal(planOrder(city, 'theater').reason, 'noSpot');
  const houses = clearingFor(city, 'theater');
  assert.ok(houses.length && houses.every(({ type }) => type === 'house'));
  demolish(city, houses);
  assert.ok(planOrder(city, 'theater').plan);
});

test('saves from before the theater could be ordered load, from every start', () => {
  for (const id of SCENARIO_IDS) {
    const old = serializeCity(createGameState(id));
    delete old.built.theater;
    const city = restoreCity(old);
    assert.equal(city.built.theater, 0, id);
    city.denarii = 5000;
    assert.equal(Boolean(planOrder(city, 'theater').plan), !SCENARIOS[id].theater, id);
  }
});

test('the codex knows the theater a city began with', () => {
  const page = (city) => {
    const { count, stands } = codexBuildings(city).find(({ kind }) => kind === 'theater');
    return [count, stands];
  };
  assert.deepEqual(page(createGameState()), [0, true]);
  const city = village();
  assert.deepEqual(page(city), [0, false]);
  build(city, 'theater');
  assert.deepEqual(page(city), [1, true]);
  // Only what a city may have one of: the first workshop does not count.
  assert.equal(codexBuildings(createGameState()).find(({ kind }) => kind === 'workshop').stands, false);
});

test('its site does not look like an arch going up, and it has its words', () => {
  assert.deepEqual([10, 50, 90].map((progress) => siteArt([3, 3], progress, 'theater')), ['arch-site-1', 'arch-site-1', 'arch-site-1']);
  assert.equal(siteArt([3, 3], 90, 'arch'), 'arch-site-3');
  for (const words of Object.values(translations)) {
    for (const key of ['theater', 'label_theater', 'about_theater', 'built_theater', 'orderNoSpot_theater', 'job_theater', 'spot_oneTheater', 'codexStands']) assert.ok(words[key], key);
  }
});

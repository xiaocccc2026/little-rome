import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { restoreCity, serializeCity } from '../src/city-save.js';
import { CHEERS, RATINGS, ratingsOf, stepFor, takeCheer, uncovered, welcome } from '../src/city-rating.js';
import { answerCard, arrivalRate, cardOf, fireRisks } from '../src/events.js';
import { createGameState, unemploymentRate } from '../src/game-state.js';
import { translations } from '../src/i18n.js';
import { completeProject, placeOrder, planOrder } from '../src/orders.js';
import { homesReached, servicesOf, tilesOfBuilding } from '../src/services.js';
import { demolish, thingOn } from '../src/demolish.js';
import { playCity } from './play-city.mjs';

const scores = (city) => Object.fromEntries(ratingsOf(city).map(({ id, score }) => [id, score]));
const staffed = (city) => city.buildings.forEach((building) => { if (building.public) building.workersAssigned = building.workersRequired; });
function build(city, kind, turn = 0) {
  city.denarii += 5000;
  placeOrder(city, planOrder(city, kind, turn).plan);
  const made = completeProject(city, city.projects.at(-1));
  staffed(city);
  return made;
}
// A year and a half in, so there is something to rate.
const grown = playCity({ years: 1.5 }).city;
const copy = () => restoreCity(serializeCity(grown));

test('every rating stays between 0 and 100, in an empty city and in a full one', () => {
  const empty = createGameState();
  empty.residences.forEach((home) => { home.residents = 0; });
  empty.population = 0;
  assert.deepEqual(Object.values(scores(empty)), [0, 0, 0, 0]);
  const none = createGameState();
  none.residences = [];
  none.population = 0;
  assert.deepEqual(Object.values(scores(none)), [0, 0, 0, 0]);
  const full = copy();
  full.residences.forEach((home) => { Object.assign(home, { level: 7, residents: 52, capacity: 52 }); });
  full.events.held = Array.from({ length: 5 }, () => ({ day: full.events.day, size: 'big' }));
  for (const score of Object.values(scores(full))) assert.ok(score >= 0 && score <= 100);
  full.lastSettlement = { ...full.lastSettlement, netIncome: -50000 };
  full.events.fires = [1, 2, 3, 4].map(() => full.events.day);
  for (const score of Object.values(scores(full))) assert.ok(score >= 0 && score <= 100);
});

test('the same city has the same ratings, and rating it changes nothing', () => {
  const city = copy();
  const before = JSON.stringify(city);
  assert.deepEqual(ratingsOf(city), ratingsOf(city));
  RATINGS.forEach((id) => stepFor(city, id));
  assert.equal(JSON.stringify(city), before);
  assert.deepEqual(ratingsOf(restoreCity(serializeCity(city))), ratingsOf(city));
});

test('each rating rises when what it lacks is built, and the button finds the place', () => {
  const kinds = { faith: 'small-temple', health: 'clinic', safety: 'prefecture' };
  for (const [id, kind] of Object.entries(kinds)) {
    const city = copy();
    city.buildings = city.buildings.filter((building) => ![kind, 'temple'].includes(building.kind));
    const low = scores(city)[id];
    const step = stepFor(city, id);
    if (id !== 'health') assert.equal(step.order, kind);
    const missing = uncovered(city, step.order).length;
    build(city, step.order, step.turn);
    assert.ok(uncovered(city, step.order).length < missing);
    assert.ok(scores(city)[id] > low, `${id}: ${low} -> ${scores(city)[id]}`);
  }
  const city = copy();
  const { wealth } = scores(city);
  city.residences.forEach((home) => { if (home.residents) home.level = 7; });
  assert.ok(scores(city).wealth > wealth, 'better homes');
  const before = scores(city);
  city.buildings.push({ kind: 'farm', x: 50, y: 50, jobs: -200 });
  assert.ok(scores(city).wealth < before.wealth && scores(city).safety < before.safety, 'people out of work');
});

test('festivals and fires count for one year', () => {
  const city = copy();
  city.events.held = [];
  city.events.fires = [];
  const { faith, safety } = scores(city);
  city.events.card = { type: 'festival', id: 'ludi_romani', until: city.events.day + 11 };
  if (!cardOf(city)) throw new Error('no card');
  city.denarii = 5000;
  answerCard(city, 'big');
  assert.equal(scores(city).faith, faith + 15);
  city.events.fires = [city.events.day];
  assert.equal(scores(city).safety, safety - 10);
  assert.deepEqual(restoreCity(serializeCity(city)).events.held, city.events.held);
  city.events.day += 361;
  assert.deepEqual([scores(city).faith, scores(city).safety], [faith, safety]);
});

test('a small temple is a temple for the houses it reaches, and both new buildings can burn and go', () => {
  const city = copy();
  city.buildings = city.buildings.filter(({ kind }) => kind !== 'temple');
  assert.equal([...servicesOf(city).values()].some((services) => services.has('temple')), false);
  const temple = build(city, 'small-temple');
  const near = homesReached(city.residences, 'small-temple', tilesOfBuilding(temple));
  assert.ok(near.length > 0);
  for (const [home, services] of servicesOf(city)) assert.equal(services.has('temple'), near.includes(home));
  const clinic = build(city, 'clinic');
  assert.deepEqual([temple.workersRequired, clinic.workersRequired], [2, 5]);
  for (const building of [temple, clinic]) {
    assert.ok(fireRisks(city).has(building));
    building.fire = { day: city.events.day, until: city.events.day + 5 };
    assert.equal(restoreCity(serializeCity(city)).buildings.filter(({ fire }) => fire).length, 1);
    delete building.fire;
    demolish(city, [thingOn(city, building.x, building.y)]);
    assert.equal(city.buildings.includes(building), false);
  }
});

test('newcomers come 5% faster for each rating of 60', () => {
  const city = copy();
  const good = Object.values(scores(city)).filter((score) => score >= 60).length;
  assert.equal(welcome(city), 1 + 0.05 * good);
  const rate = arrivalRate(city);
  const lonely = copy();
  lonely.residences.forEach((home) => { home.residents = 0; });
  assert.equal(welcome(lonely), 1);
  assert.ok(rate <= 1.2 * 4 / 3);
});

test('all four at 60, then at 80, are celebrated once each', () => {
  const city = copy();
  city.cheered = 0;
  city.events.held = Array.from({ length: 2 }, () => ({ day: city.events.day, size: 'big' }));
  city.events.fires = [];
  const marks = [];
  for (let turn = 0; turn < 60 && city.cheered < 80; turn += 1) {
    const mark = takeCheer(city);
    if (mark) marks.push(mark);
    const low = ratingsOf(city).sort((a, b) => a.score - b.score)[0];
    const step = stepFor(city, low.id);
    if (step && low.id !== 'wealth') build(city, step.order, step.turn);
    else city.residences.forEach((home) => { if (home.residents) home.level = 7; });
  }
  assert.deepEqual(marks, [60, 80]);
  assert.equal(takeCheer(city), null);
  assert.equal(restoreCity(serializeCity(city)).cheered, city.cheered);
});

test('old saves know no festivals or fires; nonsense is refused', () => {
  const old = serializeCity(grown);
  delete old.cheered;
  delete old.events.held;
  delete old.events.fires;
  delete old.built.clinic;
  delete old.built['small-temple'];
  const city = restoreCity(old);
  assert.deepEqual([city.cheered, city.events.held, city.events.fires, city.built.clinic], [0, [], [], 0]);
  assert.throws(() => restoreCity({ ...serializeCity(grown), cheered: 7 }), /ratings/);
  const bad = serializeCity(grown);
  bad.events.held = [{ day: 3, size: 'huge' }];
  assert.throws(() => restoreCity(bad), /events/);
});

for (const movingIn of ['newest', 'oldest']) {
  test(`${movingIn} homes first: the advisor alone brings all four to 60 within five years`, () => {
    const best = Object.fromEntries(RATINGS.map((id) => [id, 0]));
    let together = null;
    let poorest = Infinity;
    const { city, seen } = playCity({
      years: 5, movingIn, onDay: (now, day) => {
        poorest = Math.min(poorest, now.denarii);
        if (day % 30) return;
        const all = scores(now);
        for (const id of RATINGS) best[id] = Math.max(best[id], all[id]);
        if (Object.values(all).every((score) => score >= CHEERS[0])) together ??= day;
      }
    });
    assert.ok(Object.values(best).every((score) => score >= 60) && together, JSON.stringify(best));
    assert.ok(seen.maxUnemployment <= 0.2 && unemploymentRate(city) <= 0.2, `${seen.maxUnemployment}`);
    assert.ok(poorest >= 0);
    assert.deepEqual(seen.unbuildableAdvice, []);
  });
}

test('the words and pictures are there', () => {
  for (const words of Object.values(translations)) {
    for (const id of RATINGS) for (const key of [`rating_${id}`, `ratingHint_${id}`]) assert.ok(words[key], key);
    for (const { parts } of ratingsOf(grown)) for (const { key } of parts) assert.ok(words[`ratingPart_${key}`], key);
    for (const key of ['ratings', 'ratingNote', 'ratingBuild', 'advice_rating', 'job_clinic', 'job_small-temple', ...CHEERS.flatMap((mark) => [`cheer${mark}`, `cheerText${mark}`])]) assert.ok(words[key], key);
  }
  const credits = readFileSync(new URL('../assets/CREDITS.md', import.meta.url), 'utf8');
  for (const id of RATINGS) assert.ok(credits.includes(`ui/icon-${id}.png`), id);
});

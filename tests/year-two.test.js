import test from 'node:test';
import assert from 'node:assert/strict';
import { GOALS, goalsDone } from '../src/guidance.js';
import { playCity } from './play-city.mjs';

// Acceptance for #1 "second year, nothing to do": follow the advisor's
// order every 15 days for three years and check the three things that
// were broken. Before this change the same simulation ended year three
// at 54% unemployment, all six goals done in year one, and the advisor
// kept suggesting a farm with nowhere to put it. How it plays, and what
// it simplifies: tests/play-city.mjs.
test('following the advisor for three years keeps work, goals and buildable orders', () => {
  const { city, seen } = playCity();
  // The advisor never suggests something that cannot be placed now.
  assert.deepEqual(seen.unbuildableAdvice, []);
  // Unemployment stays at or under 20%, sampled monthly and at its
  // worst day in between.
  assert.ok(seen.monthlyUnemployment.every((rate) => rate <= 0.2),
    `monthly unemployment peaked at ${Math.max(...seen.monthlyUnemployment)}`);
  assert.ok(seen.maxUnemployment <= 0.2,
    `unemployment peaked at ${seen.maxUnemployment}`);
  // Every year ends with a goal still in front of the player, and the
  // goals keep moving: more done at each year end than the last.
  assert.equal(seen.yearEnds.length, 3);
  for (const yearEnd of seen.yearEnds) {
    assert.ok(yearEnd.goal, `year ${yearEnd.year} ended with no goal left`);
  }
  assert.ok(seen.yearEnds[1].goalsDone > seen.yearEnds[0].goalsDone);
  assert.ok(seen.yearEnds[2].goalsDone > seen.yearEnds[1].goalsDone);
  assert.ok(goalsDone(city) < GOALS.length, 'goals ran out inside three years');
  // The new buildings really got built along the way, and the city grew.
  for (const kind of ['school', 'bathhouse', 'library', 'well', 'vegetable-farm']) {
    assert.ok(city.built[kind] >= 1, `no ${kind} was ever built`);
  }
  assert.ok(city.population > 1000, `population only reached ${city.population}`);
  assert.ok(city.denarii >= 0);
});

// Review of v0.2.60: more than two years on the advisor's word gave seven
// libraries. Work must come from different buildings.
test('the advisor gives work with a mix of buildings, not one library after another', () => {
  const { city } = playCity({ years: 5 });
  const { school, bathhouse, library } = city.built;
  const services = school + bathhouse + library;
  for (const [kind, count] of Object.entries({ school, bathhouse, library })) {
    assert.ok(count >= 2 && count <= services / 2, `${count} of ${services} are a ${kind}`);
  }
});

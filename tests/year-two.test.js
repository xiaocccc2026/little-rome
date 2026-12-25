import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildingOf, createGameState, immigrationOutlook, populationOf,
  settleCityMonth, unemploymentRate
} from '../src/game-state.js';
import { GOALS, adviceFor, advanceGoals, currentGoal } from '../src/guidance.js';
import { growHouses } from '../src/housing.js';
import { chooseImmigrantHome } from '../src/migration.js';
import {
  advanceProject, completeProject, placeOrder, planOrder, reachableRoads
} from '../src/orders.js';

// Acceptance for #1 "second year, nothing to do": follow the advisor's
// order every 15 days for three years and check the three things that
// were broken. Before this change the same simulation ended year three
// at 54% unemployment, all six goals done in year one, and the advisor
// kept suggesting a farm with nowhere to put it.
//
// Simplifications, all in the direction of the real game (main.js):
// - Builders: three per site, already there, sites in parallel. The
//   game walks them over first, so construction is a little slower.
// - Immigration: one household of four every four days when the
//   outlook is positive and a reachable home has room, arriving at
//   once. The game walks them in from the east gate, at most two
//   households on the road, so growth is a little slower.
// - The market site gains 2.4% a day once three households have
//   arrived (three builders at BUILDER_RATE for a two-second day).
// - Public buildings gain one worker a day up to their staff; the game
//   sends a recruiter past houses, which can be slower far from homes.
// - Houses grow every six days and the month settles every thirty,
//   exactly as in the game.
function playThreeYears() {
  const city = createGameState();
  const seen = {
    unbuildableAdvice: [], maxUnemployment: 0, monthlyUnemployment: [],
    yearEnds: [], orders: {}
  };
  for (let day = 1; day <= 3 * 360; day += 1) {
    city.gameDay = day;
    const market = buildingOf(city, 'market');
    if (!market.complete && city.immigrantsArrived >= 3) {
      market.progress = Math.min(100, market.progress + 2.4);
      if (market.progress >= 100) market.complete = true;
    }
    for (const project of [...city.projects]) {
      if (advanceProject(project, 3, 2)) completeProject(city, project);
    }
    for (const building of city.buildings.filter(({ public: isPublic }) => isPublic)) {
      if (building.workersAssigned < building.workersRequired) building.workersAssigned += 1;
    }
    if (day % 4 === 0) {
      const roads = reachableRoads(city);
      const besideRoad = (home) => [[1, 0], [-1, 0], [0, 1], [0, -1]]
        .some(([dx, dy]) => roads.has(`${home.x + dx},${home.y + dy}`));
      const vacantHousing = city.residences.filter(besideRoad)
        .reduce((sum, home) => sum + Math.max(0, home.capacity - home.residents), 0);
      const facilityJobs = city.buildings.filter(({ public: isPublic }) => isPublic)
        .reduce((sum, building) => sum + building.workersRequired, 0);
      if (immigrationOutlook(city, { vacantHousing, facilityJobs }).migration > 0) {
        const home = chooseImmigrantHome([...city.residences].reverse(), () => 0, besideRoad);
        if (home) {
          home.residents = Math.min(home.capacity, home.residents + 4);
          city.immigrantsArrived += 1;
          city.population = populationOf(city);
        }
      }
    }
    if (day % 6 === 0) growHouses(city);
    if (day % 30 === 0) {
      settleCityMonth(city);
      seen.monthlyUnemployment.push(unemploymentRate(city));
    }
    if (day % 15 === 0) {
      advanceGoals(city);
      const advice = adviceFor(city);
      if (advice.order) {
        const { plan, reason } = planOrder(city, advice.order, advice.turn ?? 0);
        if (!plan) {
          seen.unbuildableAdvice.push({ day, key: advice.key, order: advice.order, reason });
        } else {
          placeOrder(city, plan);
          seen.orders[advice.order] = (seen.orders[advice.order] ?? 0) + 1;
        }
      }
    }
    advanceGoals(city);
    seen.maxUnemployment = Math.max(seen.maxUnemployment, unemploymentRate(city));
    if (day % 360 === 0) {
      seen.yearEnds.push({
        year: day / 360, population: city.population,
        unemployment: unemploymentRate(city),
        goalsDone: city.goalsDone, goal: currentGoal(city)?.id ?? null
      });
    }
  }
  return { city, seen };
}

test('following the advisor for three years keeps work, goals and buildable orders', () => {
  const { city, seen } = playThreeYears();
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
  assert.ok(city.goalsDone < GOALS.length, 'goals ran out inside three years');
  // The new buildings really got built along the way, and the city grew.
  for (const kind of ['school', 'bathhouse', 'library', 'well', 'vegetable-farm']) {
    assert.ok(city.built[kind] >= 1, `no ${kind} was ever built`);
  }
  assert.ok(city.population > 1000, `population only reached ${city.population}`);
  assert.ok(city.denarii >= 0);
});

// Plays the city by the rules alone, following the advisor every 15 days,
// for the tests that need years of play.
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
// - Among equally empty homes newcomers take the newest, as in the game;
//   `movingIn: 'oldest'` turns that round, because a good advisor must
//   not depend on it (#45).
// - Cards (#44) are left unanswered unless `answer(card, city)` names an
//   option.
// - `every` is how many days pass between two orders. `act(city, day)` may
//   play in the advisor's place; it returns true when it did.
// - Houses grow every six days and the month settles every thirty,
//   exactly as in the game. So do the ship and the warehouse; the
//   player changes the trade sheet only when the advisor says so.
import { demolish, thingOn } from '../src/demolish.js';
import {
  SECONDS_PER_DAY, buildingOf, createGameState, immigrationOutlook, populationOf, settleCityMonth, unemploymentRate
} from '../src/game-state.js';
import { adviceFor, advanceGoals, currentGoal, goalsDone } from '../src/guidance.js';
import { advanceEvents, answerCard, arrivalRate, cardOf, growSteps } from '../src/events.js';
import { settleShip } from '../src/harbour.js';
import { advanceWorkshops } from '../src/workshops.js';
import { openRoute, settleRoutes, toggleRoute } from '../src/neighbours.js';
import { growthStep } from '../src/housing.js';
import { advanceVillas } from '../src/villa.js';
import { chooseImmigrantHome } from '../src/migration.js';
import { advanceProject, completeProject, placeOrder, planOrder, reachableRoads } from '../src/orders.js';

export function playCity({ years = 3, city = createGameState(), onDay = () => {}, answer = () => null, movingIn = 'newest', every = 15, act = null } = {}) {
  const start = city.gameDay - 1;
  const seen = {
    unbuildableAdvice: [], maxUnemployment: 0, monthlyUnemployment: [],
    yearEnds: [], orders: {}, clearings: 0, trades: [], fires: []
  };
  let arriving = 0; // households, a part at a time: good ratings bring them faster (#72)
  for (let day = 1; day <= years * 360; day += 1) {
    city.gameDay = start + day;
    city.elapsedGameSeconds = (city.gameDay - 1) * SECONDS_PER_DAY;
    advanceEvents(city).filter(({ type }) => type === 'fire').forEach(() => { seen.fires.push(day); });
    if (cardOf(city)) answerCard(city, answer(cardOf(city), city));
    for (let part = 0; part < 2; part += 1) advanceWorkshops(city, 0.5);
    const market = buildingOf(city, 'market');
    if (!market.complete && city.immigrantsArrived >= 3) {
      market.progress = Math.min(100, market.progress + 2.4);
      if (market.progress >= 100) market.complete = true;
    }
    for (const project of [...city.projects]) {
      if (advanceProject(project, 3, 2, city)) completeProject(city, project);
    }
    for (const building of city.buildings.filter(({ public: isPublic }) => isPublic)) {
      if (building.workersAssigned < building.workersRequired) building.workersAssigned += 1;
    }
    arriving += arrivalRate(city) / 4;
    if (arriving > 1 - 1e-9) {
      arriving -= 1;
      const roads = reachableRoads(city);
      const besideRoad = (home) => [[1, 0], [-1, 0], [0, 1], [0, -1]]
        .some(([dx, dy]) => roads.has(`${home.x + dx},${home.y + dy}`));
      const vacantHousing = city.residences.filter(besideRoad)
        .reduce((sum, home) => sum + Math.max(0, home.capacity - home.residents), 0);
      const facilityJobs = city.buildings.filter(({ public: isPublic }) => isPublic)
        .reduce((sum, building) => sum + building.workersRequired, 0);
      if (immigrationOutlook(city, { vacantHousing, facilityJobs }).migration > 0) {
        const home = chooseImmigrantHome(movingIn === 'newest' ? [...city.residences].reverse() : city.residences, () => 0, besideRoad);
        if (home) {
          home.residents = Math.min(home.capacity, home.residents + 4);
          city.immigrantsArrived += 1;
          city.population = populationOf(city);
        }
      }
    }
    advanceVillas(city); // villas grow and fade by the day (#175), as in main.js
    if (day % 6 === 0) growthStep(city, growSteps(city));
    if (day % 30 === 0) {
      settleCityMonth(city);
      seen.monthlyUnemployment.push(unemploymentRate(city));
    }
    settleShip(city);
    settleRoutes(city);
    if (day % every === 0 && act?.(city, day)) advanceGoals(city);
    else if (day % every === 0) {
      advanceGoals(city);
      const advice = adviceFor(city);
      if (advice.trade) {
        const { good, amount } = advice.trade;
        Object.assign(city.harbour.orders[good], { on: true, amount });
        seen.trades.push({ day, good, amount });
      } else if (advice.route) {
        if (!openRoute(city, advice.route)) toggleRoute(city, advice.route);
        seen.trades.push({ day, route: advice.route });
      } else if (advice.demolish) {
        const done = demolish(city, advice.demolish.map(([x, y]) => thingOn(city, x, y)));
        if (done.reason) seen.unbuildableAdvice.push({ day, key: advice.key, reason: done.reason });
        seen.clearings += 1;
      } else if (advice.order) {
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
    onDay(city, day);
    if (day % 360 === 0) {
      seen.yearEnds.push({
        year: day / 360, population: city.population,
        unemployment: unemploymentRate(city),
        goalsDone: goalsDone(city), goal: currentGoal(city)?.id ?? null
      });
    }
  }
  return { city, seen };
}

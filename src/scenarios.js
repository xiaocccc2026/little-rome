// The three ways to begin (#58): what differs from the first city, and the
// goals up to the last one. Pure data. The goals themselves are in
// src/guidance.js; a city remembers its start in `scenario`.
//
// Goals that only take time (a winter, savings, a year of sales) stand
// between goals the player can act on (#110). `added` names those that came
// in later: a save already past one of them is not sent back to it.
import { START } from './balance.js';

export const SCENARIOS = Object.freeze({
  // The little town on the road to Rome, as it always was.
  road: Object.freeze({ ...START, walls: true, theater: true, ships: 1, shelves: 1, fields: Infinity, jobs: 236, works: 1, last: 'arch', goals: null }),
  // Hardly any farmland, but twice the ships: live by trade.
  port: Object.freeze({
    ...START, walls: true, theater: true, ships: 2, shelves: 2, fields: 1, jobs: 236, works: 3, last: 'sold1100',
    goals: Object.freeze([
      'firstWell', 'firstHouse', 'people250', 'firstSchool', 'wheatByShip', 'firstWorks', 'sold60', 'firstClinic', 'people400', 'firstBathhouse', 'sold200',
      'people500', 'secondSchool', 'firstLibrary', 'sold450', 'firstWinter', 'fineHomes', 'people650', 'sold700', 'secondLibrary', 'people750', 'grandHomes',
      'people850', 'sold900', 'people950', 'people1000', 'north', 'people1150', 'people1250', 'sold1100'
    ]),
    added: Object.freeze(['firstClinic', 'grandHomes', 'people1250'])
  }),
  // Sixty people, little money, no wall and no theater.
  frontier: Object.freeze({
    denarii: 800, food: 300, taxRatePercent: START.taxRatePercent, residents: 60,
    walls: false, theater: false, ships: 1, shelves: 1, fields: Infinity, jobs: 110, works: 1, last: 'cityWall',
    goals: Object.freeze([
      'firstWell', 'firstHouse', 'people100', 'firstFarm', 'people150', 'firstSchool', 'people200', 'firstBathhouse', 'people250',
      'people300', 'firstLibrary', 'vegetableFarm', 'people400', 'firstWorks', 'firstWinter', 'fineHomes', 'people500', 'money2000', 'secondLibrary', 'people650',
      'grandHomes', 'money3000', 'wallBegun', 'people750', 'people800', 'cityWall'
    ]),
    added: Object.freeze(['vegetableFarm', 'firstWorks', 'secondLibrary', 'wallBegun', 'grandHomes'])
  })
});
export const SCENARIO_IDS = Object.keys(SCENARIOS);
export const scenarioOf = (city) => SCENARIOS[city.scenario ?? 'road'];
// Is there a wall around the city, from the start or built since?
export const hasWall = (city) => scenarioOf(city).walls || city.built['city-wall'] > 0;
// Has the city reached the last goal of its start?
export const hasWon = (city) => (scenarioOf(city).last === 'arch' ? city.built.arch > 0 : city.goalsMet.includes(scenarioOf(city).last));

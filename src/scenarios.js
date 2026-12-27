// The ways to begin (#58, #126): what differs from the first city, and the
// goals up to the last one. Pure data. The goals themselves are in
// src/guidance.js; a city remembers its start in `scenario`.
//
// Goals that only take time (a winter, savings, a year of sales) stand
// between goals the player can act on (#110). `added` names those that came
// in later: a save already past one of them is not sent back to it.
import { START } from './balance.js';

export const SCENARIOS = Object.freeze({
  // The little town on the road to Rome (#164): a small start, about sixty
  // people in homes of at most level 2 on the screen (level 1 in the
  // state), so the first house, well and road are the player's own work.
  // The other starts keep the town as it always was. `added` goals came
  // with this opening: an old city already past one is not sent back.
  road: Object.freeze({
    ...START, residents: 60, maxHouseLevel: 1,
    walls: true, theater: true, ships: 1, shelves: 1, fields: Infinity, jobs: 236, works: 1, last: 'arch', goals: null,
    added: Object.freeze(['firstRoad', 'people100', 'schoolOrBath', 'people150', 'people200', 'people300', 'people600', 'money8500'])
  }),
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
  }),
  // Two short ones with a day to beat (#126): the badge is for those who
  // reach the last goal by then, the ending for everybody. The first year
  // brings half a harvest.
  drought: Object.freeze({
    ...START, food: 900, walls: true, theater: true, ships: 1, shelves: 1, fields: Infinity, jobs: 236, works: 1, last: 'people650',
    challenge: true, by: 450, dryDays: 360, harvest: 0.5,
    goals: Object.freeze(['firstWell', 'firstFarm', 'firstHouse', 'people250', 'vegetableFarm', 'firstSchool', 'firstBathhouse', 'people400', 'people500', 'people650'])
  }),
  // The treasury is all but empty.
  poor: Object.freeze({
    ...START, denarii: 550, food: 400, walls: true, theater: true, ships: 1, shelves: 1, fields: Infinity, jobs: 236, works: 1, last: 'money6000',
    challenge: true, by: 780,
    goals: Object.freeze(['firstWell', 'firstHouse', 'people250', 'firstFarm', 'firstSchool', 'people400', 'firstWorks', 'money2000', 'people500', 'firstWinter', 'people650', 'people750', 'money6000'])
  })
});
export const SCENARIO_IDS = Object.keys(SCENARIOS);
// Days left to win the badge of a challenge; below 0 it is too late. Null
// in a city that is no challenge, or is already done.
export function challengeDays(city) {
  const { challenge, by } = scenarioOf(city);
  return challenge && city.endingDay === null ? by - city.gameDay : null;
}
export const beatChallenge = (city, id) => city.scenario === id && city.endingDay !== null && city.endingDay <= SCENARIOS[id].by;
// What the fields bring in: less in a dry year.
export const harvestOf = (city) => {
  const { dryDays = 0, harvest = 1 } = scenarioOf(city);
  return city.gameDay <= dryDays ? harvest : 1;
};

// How hard the city is, chosen once (#126, src/difficulty.js): what it
// starts with, what the tax brings in, how likely fires are.
export const DIFFICULTIES = Object.freeze({
  easy: Object.freeze({ start: 1.5, tax: 1.15, fire: 0.5 }), usual: Object.freeze({ start: 1, tax: 1, fire: 1 }), hard: Object.freeze({ start: 0.6, tax: 0.85, fire: 1.4 })
});
export const DIFFICULTY_IDS = Object.keys(DIFFICULTIES);
export const difficultyOf = (city) => DIFFICULTIES[city.difficulty ?? 'usual'];
export const scenarioOf = (city) => SCENARIOS[city.scenario ?? 'road'];
// Is there a wall around the city, from the start or built since?
export const hasWall = (city) => scenarioOf(city).walls || city.built['city-wall'] > 0;
// Has the city reached the last goal of its start?
export const hasWon = (city) => (scenarioOf(city).last === 'arch' ? city.built.arch > 0 : city.goalsMet.includes(scenarioOf(city).last));

// The story town (#198): the same map, roads and walls as a new city, but
// almost everybody has gone. Not one of the starts above: it is never
// offered as a new city and never saved, so it stays out of SCENARIOS.
// Homes are [x, y, level, residents, broken]; the veteran's is the one
// with somebody in it, and `brokenHome` is the one the player mends.
export const STORY_TOWN = Object.freeze({
  veteranHome: Object.freeze([6, 5]),
  brokenHome: Object.freeze([8, 5]),
  wellPlot: Object.freeze([7, 5]), // empty, by the road, between the two lit homes
  thirdHome: Object.freeze([10, 5]), // the broken house the kept family moves into
  masonMended: Object.freeze([7, 7]), // the neighbour roof the mason also mends, in sight of the lamps
  gate: Object.freeze([18, 6]), // the east gate, on the road to Rome
  homes: Object.freeze([
    [6, 5, 1, 1, false], // the veteran, one lamp lit
    [8, 5, 1, 0, true], // the house that gets mended
    [3, 5, 2, 0, true], [4, 4, 1, 0, true], [10, 5, 0, 0, true],
    [3, 7, 1, 0, true], [6, 8, 2, 0, true], [7, 7, 0, 0, true],
    [4, 8, 1, 0, true], [10, 8, 1, 0, true], [12, 7, 0, 0, true]
  ].map((home) => Object.freeze(home))),
  // No theater, nobody to staff anything: the stone temple, the
  // granary, the warehouse and the market they never finished.
  buildings: Object.freeze([
    Object.freeze({ kind: 'temple', x: 2, y: 2, public: true, workersRequired: 2, workersAssigned: 0, monthlyMaintenance: 1 }),
    Object.freeze({ kind: 'granary', x: 7, y: 2 }),
    Object.freeze({ kind: 'warehouse', x: 3, y: 9 }),
    Object.freeze({ kind: 'market', x: 15, y: 5, complete: false, progress: 0, access: Object.freeze([14, 6]) })
  ])
});

// Story mode, chapter 1 (#198, #202): the empty town, the first lamp,
// then the next morning — a well, and only room for one more family.
// Pure state, kept in the browser settings (not in a city place), so the
// story opens even when all three cities are taken and an old city save
// never has to know about it. Time does not pass here: nothing moves
// unless the player presses the one lit protagonist. The town itself is
// the real map (src/scenarios.js STORY_TOWN), drawn by the usual scene.
import { STORY_TOWN } from './scenarios.js';
export const STORY_STEPS = Object.freeze([
  'black', // a line on a black screen
  'empty', // dusk, broken houses, one lit window, the veteran at his door
  'veteran', // he speaks; the player answers
  'gate', // grandmother and granddaughter arrive at the gate
  'house', // one broken house is lit, the rest dim
  'repair', // the repair button is showing
  'repairing', // workers mend the roof
  'walking', // the two walk home along the road
  'lit', // they are in; the window lights and the child speaks
  'lamps', // population 1 -> 3, held so the player can see it
  'twoLamps', // the veteran's line
  'morning', // next morning, daylight; grandmother at her door: water?
  'wellPlot', // an empty plot by the road lights up
  'well', // the dig button is showing
  'digging', // workers dig the well
  'fetching', // the granddaughter runs to the well for water
  'gateNews', // the veteran: two families at the gate, grain for one
  'families', // both families wait; press either to hear them out
  'chosen', // one family walks in, the other leaves for Rome
  'lampsLit', // dusk again; the three lamps come on, and are seen first
  'threeLamps', // the veteran's line, only once the lamps are lit
  'scarf', // the camera rests on the red scarf at the gate
  'done' // the rest of the story is still being written
]);

export const STORY_REPAIR_COST = 30;
export const STORY_WELL_COST = 20;
// 120 to start: the roof (30) and the well (20) leave 70 for what comes
// next (#202).
export const STORY_START_DENARII = 120;
// Grain, in months it lasts. It first shows in the third act: three
// months for the town as it stands. The baker's family stretches it to
// four; the mason's leaves two, so winter means buying from the ship.
export const STORY_FOOD_MONTHS = 3;
export const STORY_CHOICES = Object.freeze(['baker', 'mason']);
export const STORY_FAMILY_SIZE = Object.freeze({ baker: 4, mason: 3 });
const FOOD_AFTER = Object.freeze({ baker: 4, mason: 2 });

export const newStory = () => ({
  step: 'black', denarii: STORY_START_DENARII, population: 1,
  choice: null, foodMonths: null
});

// What each press does. An action that does not belong to the step
// changes nothing, so only the protagonist ever answers. The families
// wait as long as the player likes: looking at either is not an action
// here, and only keeping one counts — after that it cannot be changed,
// because no later step takes a keep action.
const NEXT = Object.freeze({
  black: { next: 'empty' },
  empty: { talk: 'veteran' },
  veteran: { yes: 'gate' },
  gate: { next: 'house' },
  house: { talk: 'repair' },
  repair: { repair: 'repairing' },
  repairing: { repaired: 'walking' },
  walking: { arrived: 'lit' },
  lit: { next: 'lamps' },
  lamps: { next: 'twoLamps' },
  twoLamps: { next: 'morning' },
  morning: { next: 'wellPlot' },
  wellPlot: { talk: 'well' },
  well: { dig: 'digging' },
  digging: { dug: 'fetching' },
  fetching: { fetched: 'gateNews' },
  gateNews: { next: 'families' },
  families: { keepBaker: 'chosen', keepMason: 'chosen' },
  chosen: { settled: 'lampsLit' },
  lampsLit: { next: 'threeLamps' },
  threeLamps: { next: 'scarf' },
  scarf: { next: 'done' },
  done: {}
});

export function advanceStory(story, action) {
  const step = NEXT[story.step]?.[action];
  if (!step) return story;
  const next = { ...story, step };
  if (action === 'repair') next.denarii = story.denarii - STORY_REPAIR_COST;
  if (action === 'dig') next.denarii = story.denarii - STORY_WELL_COST;
  if (step === 'lamps') next.population = 3;
  if (step === 'morning' && next.foodMonths == null) next.foodMonths = STORY_FOOD_MONTHS;
  if (action === 'keepBaker' || action === 'keepMason') {
    next.choice = action === 'keepBaker' ? 'baker' : 'mason';
    next.population = story.population + STORY_FAMILY_SIZE[next.choice];
    next.foodMonths = FOOD_AFTER[next.choice];
  }
  return next;
}

// The one protagonist of each step: who the scene is about, lit while
// everything else is dimmed. The scenes that play themselves have one
// too — mending the roof and walking home are the player's reward, so
// the house and the pair stay lit through them.
export const protagonistOf = (step) => ({
  black: 'words',
  empty: 'veteran',
  veteran: 'veteran',
  gate: 'grandmother',
  house: 'brokenHouse',
  repair: 'brokenHouse',
  repairing: 'brokenHouse',
  walking: 'grandmother',
  lit: 'brokenHouse',
  lamps: 'brokenHouse',
  twoLamps: 'veteran',
  morning: 'grandmother',
  wellPlot: 'wellPlot',
  well: 'wellPlot',
  digging: 'wellPlot',
  fetching: 'granddaughter',
  gateNews: 'veteran',
  families: 'families',
  chosen: 'families',
  lampsLit: 'lamps', // all three windows, not only the veteran
  threeLamps: 'lamps',
  scarf: 'scarf',
  done: 'ending'
}[step] ?? null);

// Money and population appear in the second act, not the first; the
// grain only in the third.
export const storyShowsCounts = (step) =>
  STORY_STEPS.indexOf(step) >= STORY_STEPS.indexOf('gate');
export const storyShowsFood = (step) =>
  STORY_STEPS.indexOf(step) >= STORY_STEPS.indexOf('morning');

// The first two acts are held at dusk so the lamps show; the third act
// is the next morning, daylight, until the third lamp at dusk again.
export const storyTimeOfDay = (step) =>
  ['morning', 'wellPlot', 'well', 'digging', 'fetching', 'gateNews', 'families', 'chosen']
    .includes(step) ? 'morning' : 'evening';

export const isStory = (value) => typeof value === 'object' && value !== null
  && STORY_STEPS.includes(value.step)
  && Number.isFinite(value.denarii) && value.denarii >= 0
  && Number.isInteger(value.population) && value.population >= 1
  && (value.choice == null || STORY_CHOICES.includes(value.choice))
  && (value.foodMonths == null
    || (Number.isFinite(value.foodMonths) && value.foodMonths >= 0));

// A story kept by an older version, brought up to date (#202). In
// v0.3.9 the purse started at 100, so a player part-way through holds
// 100 before the roof and 70 after it; both are topped up by the 20 the
// well will cost, so they reach the third act with the same 90 (then
// 70 after digging) as a new player. 'done' then meant the story was
// over and starting again replayed it; now it is where the third act
// begins, unless a family was already kept. Running this twice changes
// nothing the second time.
export function normalizeStory(story) {
  if (!isStory(story)) return story;
  const next = { ...story };
  const at = STORY_STEPS.indexOf(next.step);
  if (!next.choice && (at <= STORY_STEPS.indexOf('morning') || next.step === 'done')
    && (next.denarii === 100 || next.denarii === 70)) {
    next.denarii += STORY_WELL_COST;
  }
  if (next.step === 'done' && !next.choice) next.step = 'morning';
  if (STORY_STEPS.indexOf(next.step) >= STORY_STEPS.indexOf('morning')
    && next.foodMonths == null) {
    next.foodMonths = next.choice ? FOOD_AFTER[next.choice] : STORY_FOOD_MONTHS;
  }
  return next;
}

// A story already begun, for the title's "continue" wording. Even a
// finished third act continues: closing and reopening finds the kept
// family and the scarf still there (#202), and the next act will pick
// up from the same place.
export const storyBegun = (story) => isStory(story) && story.step !== 'black';

// Turn a fresh city into the story town at this step, in place. Roads,
// walls and the gate stay as a new city has them; the homes and what is
// left standing come from STORY_TOWN. Coming back mid-story rebuilds
// what the player already did: the mended roof (its window only lights
// once the pair are in, from 'lit'), the well once it is dug, and after
// the choice the third home lived in — with the mason's neighbour roof
// mended too. The baker's chimney smoke and the red scarf on the gate
// are the story layer's, read off the step and the choice.
export function storyTown(city, step, choice = null) {
  const at = STORY_STEPS.indexOf(step);
  const mended = at >= STORY_STEPS.indexOf('walking');
  const pairIn = at >= STORY_STEPS.indexOf('lit');
  const settled = at >= STORY_STEPS.indexOf('lampsLit') && choice;
  const same = (home, [x, y]) => home.x === x && home.y === y;
  city.opening = null;
  city.denarii = STORY_START_DENARII;
  city.residences = STORY_TOWN.homes.map(([x, y, level, residents, broken]) => {
    const home = {
      x, y, level, capacity: 28, workersRecruited: 0, buildersAssigned: 0, residents
    };
    if (same(home, STORY_TOWN.brokenHome) && pairIn) home.residents = 2;
    if (settled && same(home, STORY_TOWN.thirdHome)) {
      home.residents = STORY_FAMILY_SIZE[choice];
    }
    const whole = (same(home, STORY_TOWN.brokenHome) && mended)
      || (settled && same(home, STORY_TOWN.thirdHome))
      || (settled && choice === 'mason' && same(home, STORY_TOWN.masonMended));
    if (broken && !whole) home.fire = true;
    return home;
  });
  city.buildings = STORY_TOWN.buildings.map((building) => ({ ...building }));
  if (at >= STORY_STEPS.indexOf('fetching')) {
    city.buildings.push({ kind: 'well', x: STORY_TOWN.wellPlot[0], y: STORY_TOWN.wellPlot[1] });
  }
  city.projects = [];
  city.blueprint = [];
  city.decor = [];
  city.aqueducts = [];
  city.deliveries = [];
  city.population = city.residences.reduce((sum, home) => sum + home.residents, 0);
  return city;
}

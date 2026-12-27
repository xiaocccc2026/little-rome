// Story mode, chapter 1 step 1 (#198): the empty town and the first lamp.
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
  'lit', // the window lights; the child speaks
  'lamps', // population 1 -> 3, held so the player can see it
  'twoLamps', // the veteran's line
  'done' // the rest of the story is still being written
]);

export const STORY_REPAIR_COST = 30;
export const STORY_START_DENARII = 100;

export const newStory = () => ({ step: 'black', denarii: STORY_START_DENARII, population: 1 });

// What each press does. An action that does not belong to the step
// changes nothing, so only the protagonist ever answers.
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
  twoLamps: { next: 'done' },
  done: {}
});

export function advanceStory(story, action) {
  const step = NEXT[story.step]?.[action];
  if (!step) return story;
  const next = { ...story, step };
  if (action === 'repair') next.denarii = story.denarii - STORY_REPAIR_COST;
  if (step === 'lamps') next.population = 3;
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
  done: 'ending'
}[step] ?? null);

// Money and population appear in the second act, not the first.
export const storyShowsCounts = (step) =>
  STORY_STEPS.indexOf(step) >= STORY_STEPS.indexOf('gate');

export const isStory = (value) => typeof value === 'object' && value !== null
  && STORY_STEPS.includes(value.step)
  && Number.isFinite(value.denarii) && value.denarii >= 0
  && Number.isInteger(value.population) && value.population >= 1;

// A story already begun, for the title's "continue" wording.
export const storyBegun = (story) => isStory(story)
  && story.step !== 'black' && story.step !== 'done';

// Turn a fresh city into the story town at this step, in place. Roads,
// walls and the gate stay as a new city has them; the homes and what is
// left standing come from STORY_TOWN. Past the mending, the broken house
// is whole again with the pair living in it, so coming back mid-story
// finds the second lamp already lit.
export function storyTown(city, step) {
  const mended = STORY_STEPS.indexOf(step) >= STORY_STEPS.indexOf('walking');
  city.opening = null;
  city.denarii = STORY_START_DENARII;
  city.residences = STORY_TOWN.homes.map(([x, y, level, residents, broken]) => {
    const isBrokenHome = x === STORY_TOWN.brokenHome[0] && y === STORY_TOWN.brokenHome[1];
    const home = {
      x, y, level, capacity: 28, workersRecruited: 0, buildersAssigned: 0,
      residents: isBrokenHome && mended ? 2 : residents
    };
    if (broken && !(isBrokenHome && mended)) home.fire = true;
    return home;
  });
  city.buildings = STORY_TOWN.buildings.map((building) => ({ ...building }));
  city.projects = [];
  city.blueprint = [];
  city.decor = [];
  city.aqueducts = [];
  city.deliveries = [];
  city.population = city.residences.reduce((sum, home) => sum + home.residents, 0);
  return city;
}

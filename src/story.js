// Story mode, chapter 1 step 1 (#198): the empty town and the first lamp.
// Pure state, kept in the browser settings (not in a city place), so the
// story opens even when all three cities are taken and an old city save
// never has to know about it. Time does not pass here: nothing moves
// unless the player presses the one lit protagonist.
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

// The one protagonist of each step: the only thing that answers a press,
// and the only thing left undimmed. Null while a scene plays itself.
export const protagonistOf = (step) => ({
  black: 'words',
  empty: 'veteran',
  veteran: 'answer',
  gate: 'grandmother',
  house: 'brokenHouse',
  repair: 'repairButton',
  lit: 'words',
  twoLamps: 'words',
  done: 'ending'
}[step] ?? null);

// Money and population appear in the second act, not the first.
export const storyShowsCounts = (step) =>
  STORY_STEPS.indexOf(step) >= STORY_STEPS.indexOf('gate');

export const isStory = (value) => typeof value === 'object' && value !== null
  && STORY_STEPS.includes(value.step)
  && Number.isFinite(value.denarii) && value.denarii >= 0
  && Number.isInteger(value.population) && value.population >= 1;

// The five first steps (#68). A step is done when the thing has really
// happened in the city or on the screen, never by counting presses.
export const STEPS = ['advisor', 'house', 'spot', 'look', 'speed'];

// `happened` holds what the city does not remember: the advisor was read,
// an order was moved to another spot, a house was looked at.
const DONE = {
  advisor: ({ happened }) => Boolean(happened.advisor),
  house: ({ city }) => city.built.housing >= 1,
  spot: ({ happened }) => Boolean(happened.spot),
  look: ({ happened }) => Boolean(happened.look),
  speed: ({ city, tutorial }) => city.speedScale !== tutorial.speed
};

export const newTutorial = (city) => ({ status: 'on', done: [], speed: city.speedScale });

// What to do on opening: go on where it stopped, begin for someone new,
// and leave people alone who already have a city.
export function openingTutorial({ kept, isNew, city }) {
  if (kept) return kept;
  return isNew ? newTutorial(city) : { ...newTutorial(city), status: 'skipped' };
}

export const currentStep = ({ status, done }) => (status === 'on' ? STEPS.find((step) => !done.includes(step)) ?? null : null);

// The tutorial after what has happened since; the same object when nothing
// changed. Something done early counts, and stays done.
export function advanceTutorial(tutorial, city, happened) {
  if (tutorial.status !== 'on') return tutorial;
  const done = STEPS.filter((step) => tutorial.done.includes(step) || DONE[step]({ city, tutorial, happened }));
  const status = done.length === STEPS.length ? 'done' : 'on';
  return done.length === tutorial.done.length && status === 'on' ? tutorial : { ...tutorial, done, status };
}

export const skipTutorial = (tutorial) => ({ ...tutorial, status: 'skipped' });

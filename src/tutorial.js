// The first steps (#68, remade in #164): they follow what happens in the
// city, in order — a house, a well, a road of one's own, the merchant
// ship, the first choice, the first petition, the first festival, the
// first night, the first paper. A step is done when the thing has really
// happened, never by counting presses, and the steps are taken in order:
// something done early counts when its turn comes, so a city that already
// has a well does not wait for a second one.
export const STEPS = ['house', 'well', 'road', 'ship', 'choice', 'petition', 'festival', 'night', 'paper'];

// `happened` holds what the city does not remember: night fell on the
// screen, a festival card was seen. The rest is read off the city.
const DONE = {
  house: ({ city }) => city.built.housing >= 1,
  well: ({ city }) => city.built.well >= 1,
  road: ({ city }) => city.built.road >= 1,
  // The ship has been and gone, and the trade is settled (#42).
  ship: ({ city }) => city.harbour.last !== null,
  // Either one is right (#164).
  choice: ({ city }) => city.built.school + city.built.bathhouse >= 1,
  petition: ({ city }) => city.petitions.asked.length > 0,
  festival: ({ city, happened }) => Boolean(happened.festival) || city.events.held.length > 0
    || city.events.card?.type === 'festival',
  night: ({ happened }) => Boolean(happened.night),
  // The next issue after this step is reached, not one from earlier:
  // `paperFrom` is how many issues there were when the step came up.
  paper: ({ city, tutorial }) => (city.chronicle?.issues.length ?? 0) > (tutorial.paperFrom ?? 0)
};

export const newTutorial = (city) => ({ status: 'on', done: [], speed: city.speedScale });

// What to do on opening: go on where it stopped, begin for someone new,
// and leave people alone who already have a city. A kept tutorial from
// the old five steps keeps only the steps that still exist (the house);
// done or skipped stays done or skipped, so an old save never sees the
// opening again.
export function openingTutorial({ kept, isNew, city }) {
  if (kept) return { ...kept, done: kept.done.filter((step) => STEPS.includes(step)) };
  return isNew ? newTutorial(city) : { ...newTutorial(city), status: 'skipped' };
}

export const currentStep = ({ status, done }) => (status === 'on' ? STEPS.find((step) => !done.includes(step)) ?? null : null);

// The tutorial after what has happened since; the same object when nothing
// changed. Steps finish in order, several at once if they already happened.
export function advanceTutorial(tutorial, city, happened = {}) {
  if (tutorial.status !== 'on') return tutorial;
  const done = tutorial.done.filter((step) => STEPS.includes(step));
  let { paperFrom } = tutorial;
  for (let step = STEPS.find((item) => !done.includes(item)); step; step = STEPS.find((item) => !done.includes(item))) {
    if (step === 'paper' && paperFrom === undefined) paperFrom = city.chronicle?.issues.length ?? 0;
    if (!DONE[step]({ city, tutorial: { ...tutorial, paperFrom }, happened })) break;
    done.push(step);
  }
  const status = done.length === STEPS.length ? 'done' : 'on';
  const changed = done.length !== tutorial.done.length || status !== 'on' || paperFrom !== tutorial.paperFrom;
  return changed ? { ...tutorial, done, status, ...(paperFrom === undefined ? {} : { paperFrom }) } : tutorial;
}

export const skipTutorial = (tutorial) => ({ ...tutorial, status: 'skipped' });

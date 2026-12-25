// What the city may call itself, and how the first game ends (#45). The
// titles hang on the goals in src/guidance.js, so nothing is judged
// twice. Pure rules; the screen is src/ending-view.js.
import { GOALS } from './guidance.js';

const FIRST_TITLE = 'hamlet';
const STEPS = GOALS.filter(({ title }) => title); // lowest first
export const TITLES = [FIRST_TITLE, ...STEPS.map(({ title }) => title)];

// The highest title among these goals, or null.
export const titleReached = (ids) => STEPS.filter(({ id }) => ids.includes(id)).at(-1)?.title ?? null;
export const titleOf = (city) => titleReached(city.goalsMet) ?? FIRST_TITLE;

// The goal that brings the next title, or null at the top.
export const nextTitleGoal = (city) => STEPS[TITLES.indexOf(titleOf(city))] ?? null;

export function cityFacts(city) {
  const days = city.gameDay - 1;
  return {
    years: Math.floor(days / 360),
    months: Math.floor((days % 360) / 30),
    people: city.population,
    // Roads are counted by the piece, which says little.
    built: Object.entries(city.built).reduce((sum, [kind, count]) => sum + (kind === 'road' ? 0 : count), 0)
  };
}

// The arch stands: the first game is over, once. Returns what the ending
// tells, or null. The day goes into the save, so it never comes back.
export function takeEnding(city) {
  if (!city.built.arch || city.endingDay !== null) return null;
  city.endingDay = city.gameDay;
  return cityFacts(city);
}

// After the last goal there is always a next record to go for.
const RECORD_STEP = 250;
export function nextRecord(city) {
  if (city.endingDay === null) return null;
  return { now: city.population, target: (Math.floor(city.population / RECORD_STEP) + 1) * RECORD_STEP };
}

// What the city may call itself, and how the first game ends (#45). The
// title is about people alone: the most the city ever had, so nobody
// loses one and no unbuilt school holds one back. Pure rules; the screen
// is src/ending-view.js.
import { hasWon } from './scenarios.js';

const STEPS = [['hamlet', 0], ['village', 500], ['town', 1000], ['roman', 1150]]; // lowest first
export const TITLES = STEPS.map(([title]) => title);
const stepOf = (people) => STEPS.filter(([, needed]) => people >= needed).length - 1;
export const titleOf = ({ mostPeople }) => STEPS[stepOf(mostPeople)][0];

// Count the people. Returns the title if that brought a new one, or null.
export function advanceTitle(city) {
  const before = titleOf(city);
  city.mostPeople = Math.max(city.mostPeople, city.population);
  const title = titleOf(city);
  return title === before ? null : title;
}

// People needed for the next title, or null at the top.
export const nextTitleAt = ({ mostPeople }) => STEPS[stepOf(mostPeople) + 1]?.[1] ?? null;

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

// The arch stands, or the last goal of another start is met: the game is over, once. Returns what the ending
// tells, or null. The day goes into the save, so it never comes back.
export function takeEnding(city) {
  if (!hasWon(city) || city.endingDay !== null) return null;
  city.endingDay = city.gameDay;
  return cityFacts(city);
}

// After the last goal there is always a next record to go for.
const RECORD_STEP = 250;
export function nextRecord(city) {
  if (city.endingDay === null) return null;
  return { now: city.population, target: (Math.floor(city.population / RECORD_STEP) + 1) * RECORD_STEP };
}

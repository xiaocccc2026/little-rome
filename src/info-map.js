// The city seen through one question at a time (#128): who has water, a
// doctor, a school, who sleeps next to a fire station, who is content. Pure
// rules; the colours are drawn by src/main.js, the bar is src/info-view.js.
import { fireRisks } from './events.js';
import { moodOf, surveyMood } from './mood.js';
import { homesReached, servicesOf } from './services.js';
import { orderChoices } from './orders.js';

export const MAP_VIEWS = ['water', 'health', 'education', 'fire', 'mood'];
export const LEVELS = ['good', 'fair', 'poor'];
// The buildings each question is about; they stay bright on the map.
const HELPERS = {
  water: ['well', 'fountain'], health: ['clinic', 'bathhouse'], education: ['school', 'library'],
  fire: ['prefecture', 'well', 'fountain'], mood: []
};
// What to build for homes that are not well off, the first that finds a place.
const REMEDIES = { water: ['well'], health: ['clinic', 'bathhouse'], education: ['school', 'library'], fire: ['prefecture', 'well'], mood: [] };
// For a home that lacks this, build that (src/mood.js).
const MOOD_REMEDY = {
  food: ['farm', 'vegetable-farm'], water: ['well'], faith: ['small-temple'], health: ['clinic', 'bathhouse'], learning: ['school', 'library'], shows: ['arena', 'circus']
};
export const levelOfMood = (score) => (score >= 65 ? 'good' : score >= 40 ? 'fair' : 'poor');
const both = (has, one, other) => (has.has(one) && has.has(other) ? 'good' : has.has(one) || has.has(other) ? 'fair' : 'poor');

const JUDGE = {
  water: (has) => (has.has('fountain') ? 'good' : has.has('well') ? 'fair' : 'poor'),
  health: (has) => both(has, 'clinic', 'bathhouse'),
  education: (has) => both(has, 'school', 'library')
};

// { levels: Map of house or building -> level, helpers, counts, mood }.
// Empty houses have no answer; for fire the buildings that burn have one too.
export function infoMap(city, view) {
  const levels = new Map();
  const homes = city.residences.filter(({ residents }) => residents > 0);
  let mood = null;
  if (view === 'fire') {
    fireRisks(city).forEach((risk, item) => levels.set(item, risk <= 0.25 ? 'good' : risk < 1 ? 'fair' : 'poor'));
    [...homes, ...city.buildings].filter(({ fire }) => fire).forEach((item) => levels.set(item, 'poor'));
  } else if (view === 'mood') {
    const survey = surveyMood(city);
    let sum = 0;
    let people = 0;
    for (const home of homes) {
      const { score } = moodOf(city, home, survey);
      levels.set(home, levelOfMood(score));
      sum += score * home.residents;
      people += home.residents;
    }
    mood = people ? Math.round(sum / people) : 0;
  } else {
    const served = servicesOf(city);
    homes.forEach((home) => levels.set(home, JUDGE[view](served.get(home))));
  }
  const counts = { good: 0, fair: 0, poor: 0 };
  levels.forEach((level) => { counts[level] += 1; });
  return { levels, counts, mood, helpers: city.buildings.filter(({ kind }) => HELPERS[view].includes(kind)) };
}

// Where a building of this kind reaches the most of these homes:
// { order, turn, count }, or null when no spot reaches any.
export function spotFor(city, kind, homes) {
  if (!homes.length) return null;
  return orderChoices(city, kind).reduce((best, { tiles }, turn) => {
    const count = homesReached(homes, kind, tiles).length;
    return count > (best?.count ?? 0) ? { order: kind, turn, count } : best;
  }, null);
}

// What to build next for this question. Homes with nothing come first; what
// is on its way already counts as there.
export function stepForView(city, view) {
  if (view === 'mood') return stepForMood(city);
  const served = servicesOf(city, { planned: true });
  const homes = city.residences.filter(({ residents }) => residents > 0);
  const without = (kind) => homes.filter((home) => !served.get(home).has(kind));
  for (const kind of REMEDIES[view]) {
    const found = spotFor(city, kind, without(kind));
    if (found) return found;
  }
  return null;
}
// What most people miss, weighed by how much it matters to them.
function stepForMood(city) {
  const survey = surveyMood(city);
  const missed = new Map();
  for (const home of city.residences.filter(({ residents }) => residents > 0)) {
    moodOf(city, home, survey).lacks.forEach((key, index) => missed.set(key, (missed.get(key) ?? 0) + home.residents / (index + 1)));
  }
  for (const [key] of [...missed].sort((a, b) => b[1] - a[1])) {
    if (key === 'food') return { order: MOOD_REMEDY.food[0], turn: 0 };
    if (key === 'shows') continue; // an arena is a goal of its own
    for (const kind of MOOD_REMEDY[key] ?? []) {
      const planned = servicesOf(city, { planned: true });
      const need = kind === 'small-temple' ? 'temple' : kind;
      const found = spotFor(city, kind, city.residences.filter((home) => home.residents > 0 && !planned.get(home).has(need)));
      if (found) return found;
    }
  }
  return null;
}

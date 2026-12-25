// "Rome Today" (#55): three lines at the end of each month, made by
// comparing the city now with the city a month ago. Pure rules; the words
// are in src/i18n.js under `news_<key>_<variant>`.
import { foodPerMonth, unemploymentRate } from './game-state.js';
import { goalsDone } from './guidance.js';
import { missingServices, surveyHomes } from './housing.js';
import { takeFamilyReport } from './families.js';
import { rumourOf } from './visitors.js';

export const ISSUES_KEPT = 12;
export const VARIANTS = 3;
const MONTH = 30;

const countKinds = (city) => city.buildings.filter(({ complete }) => complete !== false)
  .reduce((counts, { kind }) => ({ ...counts, [kind]: (counts[kind] ?? 0) + 1 }), {});
const levels = (city) => city.residences.reduce((sum, { level }) => sum + level, 0);
const snapshot = (city) => ({
  day: city.gameDay, population: city.population, homes: city.residences.length, roads: city.roads.length,
  levels: levels(city), kinds: countKinds(city), goals: goalsDone(city)
});

// `city` in it tells one city's pictures in the album from another's.
export function startChronicle(city, id) {
  city.chronicle = { city: id, from: snapshot(city), issues: [] };
}

function peopleLine(before, now) {
  const change = now.population - before.population;
  return change > 0 ? ['came', { count: change }] : change < 0 ? ['left', { count: -change }] : ['nobodyCame', { count: now.population }];
}

function builtLine(before, now) {
  const built = Object.entries(now.kinds)
    .map(([kind, count]) => [kind, count - (before.kinds[kind] ?? 0)]).filter(([, count]) => count > 0);
  if (built.length) return ['built', { kinds: built.map(([kind]) => kind) }];
  if (now.homes > before.homes) return ['homes', { count: now.homes - before.homes }];
  if (now.levels > before.levels) return ['improved', { count: now.levels - before.levels }];
  if (now.roads > before.roads) return ['roads', { count: now.roads - before.roads }];
  if (now.goals > before.goals) return ['goals', { count: now.goals }];
  return ['nothingBuilt', {}];
}

// The most pressing thing that is true right now.
function careLine(city) {
  const burnt = [...city.residences, ...city.buildings].filter(({ fire }) => fire).length;
  if (burnt) return ['fire', { count: burnt }];
  const { produced, eaten } = foodPerMonth(city);
  if (eaten > produced) return ['food', { months: Math.max(1, Math.ceil(city.foodStock / (eaten - produced))) }];
  const jobless = unemploymentRate(city);
  if (jobless > 0.1) return ['jobs', { percent: Math.round(jobless * 100) }];
  const survey = surveyHomes(city);
  const lacking = {};
  city.residences.filter(({ residents, level }) => residents > 0 && level < 7)
    .forEach((home) => missingServices(home, survey).forEach((kind) => { lacking[kind] = (lacking[kind] ?? 0) + 1; }));
  const [worst] = Object.entries(lacking).sort((a, b) => b[1] - a[1]);
  if (worst) return ['service', { count: worst[1], kinds: [worst[0]] }];
  return ['calm', {}];
}

// Close the month: writes the issue and starts comparing from today.
export function writeIssue(city) {
  const { chronicle } = city;
  const now = snapshot(city);
  const month = Math.floor((city.gameDay - 1) / MONTH) - 1; // the month that ended, from 0
  const last = chronicle.issues.at(-1);
  const facts = [peopleLine(chronicle.from, now), builtLine(chronicle.from, now), careLine(city)];
  // Someone special is on the way (#56). Fire and hunger stay on the page.
  const rumour = rumourOf(city);
  const urgent = ['fire', 'food'].includes(facts[2][0]);
  if (rumour) facts[urgent ? 1 : 2] = [rumour, {}];
  // How a wish ended (#74), on whichever line is left; else next month.
  const { report } = city.petitions;
  if (report && !(rumour && urgent)) {
    facts[rumour || urgent ? 1 : 2] = [report.key, { person: report.person }];
    city.petitions.report = null;
  }
  // News of a family (#114), unless people are leaving.
  if (facts[0][0] !== 'left') {
    const { key, ...who } = takeFamilyReport(city) ?? {};
    if (key) facts[0] = [key, who];
  }
  const lines = facts.map(([key, params], index) => {
    const before = last?.lines[index];
    // Never the same sentence two months running.
    const variant = before?.key === key ? (before.variant + 1) % VARIANTS : month % VARIANTS;
    return { key, variant, params };
  });
  const issue = { month, lines };
  chronicle.issues = [...chronicle.issues, issue].slice(-ISSUES_KEPT);
  chronicle.from = now;
  return issue;
}

// The red dot (#108): `read` is city -> the last month that was opened,
// kept with the settings.
export const hasNews = ({ chronicle }, read) => Boolean(chronicle?.issues.length)
  && read[chronicle.city] !== chronicle.issues.at(-1).month;

export function isChronicle(chronicle) {
  const number = Number.isFinite;
  return chronicle === null || Boolean(chronicle && number(chronicle.city) && chronicle.from
    && ['day', 'population', 'homes', 'roads', 'levels', 'goals'].every((key) => number(chronicle.from[key]))
    && chronicle.from.kinds && typeof chronicle.from.kinds === 'object'
    && Array.isArray(chronicle.issues) && chronicle.issues.length <= ISSUES_KEPT
    && chronicle.issues.every(({ month, lines }) => number(month) && Array.isArray(lines) && lines.length === 3
      && lines.every(({ key, variant, params }) => typeof key === 'string' && variant >= 0 && variant < VARIANTS && params)));
}

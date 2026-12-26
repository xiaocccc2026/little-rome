// Plays whole games by the rules and prints how they went (#57).
//   node tools/playthrough.mjs            every player, one line each
//   node tools/playthrough.mjs advisor    one player, with every goal
//   node tools/playthrough.mjs advisor port   the same from another start (#110)
// Minutes are minutes at 1x: a day is two seconds, a year twelve minutes.
import { pathToFileURL } from 'node:url';
import { demolish, thingOn } from '../src/demolish.js';
import { DISTRICT_KINDS } from '../src/districts.js';
import { SECONDS_PER_DAY, createGameState, unemploymentRate } from '../src/game-state.js';
import { adviceFor, goalsOf } from '../src/guidance.js';
import { ORDER_COSTS, ORDER_KINDS, advanceProject, completeProject, placeOrder, planOrder } from '../src/orders.js';
import { SCENARIO_IDS, hasWon } from '../src/scenarios.js';
import { playCity } from '../tests/play-city.mjs';

const YEARS = 6;
const CHECK = 5; // days between two looks at "is there anything to do?"
export const minuteOf = (day) => day * SECONDS_PER_DAY / 60;

// The same numbers every time, so two runs can be compared.
export function dice(seed) {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

// Builds whatever comes to mind and now and then pulls something down.
// The landmarks (#73) and the theater (#107) stay out of the draw: every new kind would change all
// the rolls after it, and the numbers could not be compared with older ones.
const WILD_KINDS = ORDER_KINDS.filter((kind) => !['arena', 'lighthouse', 'fountain', 'aqueduct', 'theater'].includes(kind));
export function wild(seed) {
  const roll = dice(seed);
  const pick = (list) => list[Math.floor(roll() * list.length)];
  return (city) => {
    if (roll() < 0.12) {
      const { x, y } = pick([...city.residences, ...city.buildings]);
      demolish(city, [thingOn(city, x, y)].filter(Boolean));
      return true;
    }
    const kind = pick(WILD_KINDS);
    const { plan, choices } = planOrder(city, kind, Math.floor(roll() * 50));
    if (plan && choices) placeOrder(city, plan);
    return true;
  };
}

// Twenty houses before anything else.
function homesFirst(scenario) {
  const city = createGameState(scenario);
  for (let count = 0; count < 20; count += 1) {
    city.denarii += ORDER_COSTS.housing;
    const { plan } = planOrder(city, 'housing');
    if (!plan) break;
    const { project } = placeOrder(city, plan);
    while (!advanceProject(project, 3, 10, city));
    completeProject(city, project);
  }
  return city;
}

const payFirst = (card) => card.options[0].id;
export const PLAYERS = {
  advisor: { name: '照顧問，每 15 天', play: {} },
  'advisor-oldest': { name: '照顧問，舊屋先住滿', play: { movingIn: 'oldest' } },
  'advisor-cards': { name: '照顧問，卡片都付錢', play: { answer: payFirst } },
  homes: { name: '先蓋 20 間房再照顧問', start: homesFirst, play: { movingIn: 'oldest', answer: payFirst } },
  lazy: { name: '懶的，每 60 天', play: { every: 60 } },
  wild: { name: '亂蓋四年，再照顧問', play: { every: 10 }, wildYears: 4, seed: 7 }
};

// The dearest thing the city could order now. The arch is left out until
// the goals save for it: it is dear so that people save.
const dearest = (city) => Math.max(...ORDER_KINDS.filter((kind) => kind !== 'arch' || city.goalsMet.includes('money7500'))
  .filter((kind) => !DISTRICT_KINDS.includes(kind) || !city.built[kind]).map((kind) => ORDER_COSTS[kind]));

export function playthrough(id, { years = YEARS, look = true, seed = PLAYERS[id].seed, scenario = 'road' } = {}) {
  const { start = createGameState, play, wildYears = 0 } = PLAYERS[id];
  const city = start(scenario);
  const report = {
    id, goals: [], ending: null, idle: 0, idleAt: 0, gap: 0, gapBefore: null, richMonths: 0, richAt: 0,
    leastMoney: city.denarii, mostUnemployed: 0, hungryDays: 0, city
  };
  let [met, last, quiet, rich] = [0, 0, 0, 0];
  const wildAct = wildYears ? wild(seed) : null;
  const { seen } = playCity({
    city, years, ...play,
    act: wildAct && ((now, day) => day <= wildYears * 360 && wildAct(now)),
    onDay(now, day) {
      for (; met < now.goalsMet.length; met += 1) {
        const goal = now.goalsMet[met];
        report.goals.push({
          goal, day, denarii: now.denarii, population: now.population, unemployment: unemploymentRate(now), food: Math.round(now.foodStock)
        });
        if (day - last > report.gap && report.ending === null) [report.gap, report.gapBefore] = [day - last, goal];
        last = day;
      }
      if (hasWon(now) && report.ending === null) report.ending = day;
      report.leastMoney = Math.min(report.leastMoney, now.denarii);
      report.mostUnemployed = Math.max(report.mostUnemployed, unemploymentRate(now));
      if (now.foodStock <= 0) report.hungryDays += 1;
      if (day % 30 === 0) {
        rich = now.denarii > 3 * dearest(now) ? rich + 1 : 0;
        if (rich > report.richMonths) [report.richMonths, report.richAt] = [rich, day];
      }
      if (look && day % CHECK === 0 && report.ending === null) {
        const { order, trade, route, guild, demolish: clear } = adviceFor(now);
        quiet = order || trade || route || guild || clear || now.projects.length ? 0 : quiet + CHECK;
        if (quiet > report.idle) [report.idle, report.idleAt] = [quiet, day];
      }
    }
  });
  report.badAdvice = seen.unbuildableAdvice.length;
  report.last = seen.yearEnds.at(-1);
  return report;
}

const percent = (share) => `${(share * 100).toFixed(1)}%`;
const minutes = (day) => (day === null ? '—' : minuteOf(day).toFixed(1));
function row(report) {
  const { goals, ending, idle, city, gap, gapBefore, richMonths, leastMoney, mostUnemployed, hungryDays, last } = report;
  return `| ${PLAYERS[report.id].name} | ${minutes(goals[0]?.day ?? null)} | ${minutes(ending)} | ${minutes(gap)}（${gapBefore}） | ${minutes(idle)} | `
    + `${richMonths} | ${leastMoney} | ${percent(mostUnemployed)} | ${hungryDays} | ${last.population} | ${last.goalsDone}/${goalsOf(city).length} |`;
}
const head = (scenario) => `| 玩家 | 第一個目標（分） | ${scenario === 'road' ? '凱旋門' : '結局'}（分） | 目標最長間隔（分） | 最長沒事做（分） | 錢太多（連續月） | 最少的錢 | 失業最高 | 斷糧天數 | 第 ${YEARS} 年人口 | 目標 |
|---|---|---|---|---|---|---|---|---|---|---|`;

function goalTable({ goals }) {
  return ['| 目標 | 第幾分鐘 | 錢 | 人口 | 失業 | 存糧 |', '|---|---|---|---|---|---|',
    ...goals.map(({ goal, day, denarii, population, unemployment, food }) => `| ${goal} | ${minutes(day)} | ${denarii} | ${population} | ${percent(unemployment)} | ${food} |`)
  ].join('\n');
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [only, scenario = 'road'] = process.argv.slice(2);
  if (only && !PLAYERS[only]) throw new Error(`Players: ${Object.keys(PLAYERS).join(', ')}`);
  if (!SCENARIO_IDS.includes(scenario)) throw new Error(`Starts: ${SCENARIO_IDS.join(', ')}`);
  const reports = (only ? [only] : Object.keys(PLAYERS)).map((id) => playthrough(id, { scenario }));
  console.log([head(scenario), ...reports.map(row)].join('\n'));
  if (only) console.log(`\n${goalTable(reports[0])}`);
}

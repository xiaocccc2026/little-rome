// What the craftsmen's academy (#150) would do to a whole game, before it is
// in the game: the advisor plays, and every effect is added by hand.
//   node tools/guild-years.mjs
import { createGameState, foodPerMonth } from '../src/game-state.js';
import { CRAFTS, CRAFT_IDS, beginCraft, craftOf, guildDay, refusal } from '../src/guild.js';
import { ORDER_COSTS, advanceProject } from '../src/orders.js';
import { GOODS } from '../src/trade.js';
import { advanceWorkshops } from '../src/workshops.js';
import { playCity } from '../tests/play-city.mjs';

const PLANS = { 不學: [], 糧食: ['mill', 'pickling'], 工地: ['mortar', 'vault'], 買賣: ['kiln', 'seal'], 全部: CRAFT_IDS };
export function play(plan, { years = 6, spare = 1500 } = {}) {
  let [arch, hungry, paidMonth, sales, saved] = [null, 0, -1, 0, 0];
  const learnt = [];
  const { city } = playCity({ city: createGameState(), years, onDay(now, day) {
    const next = plan.find((id) => !refusal(now, id));
    if (next && now.denarii >= CRAFTS[next].cost + spare) beginCraft(now, next);
    const id = guildDay(now);
    if (id) learnt.push(`${id} ${(day / 30).toFixed(0)}`);
    for (const project of now.projects) if (ORDER_COSTS[project.kind]) advanceProject(project, 3, 2 * (craftOf(now, 'building') - 1), now);
    advanceWorkshops(now, craftOf(now, 'workshops') - 1);
    if (day % 30 === 0) {
      const { produced, eaten } = foodPerMonth(now);
      now.foodStock += produced * (craftOf(now, 'harvest') - 1) + eaten * (1 - craftOf(now, 'eaten'));
      const less = Math.round(now.lastSettlement.maintenance * (1 - craftOf(now, 'upkeep')));
      saved += less;
      now.denarii += less;
    }
    if (now.harbour.paidMonth !== paidMonth) {
      paidMonth = now.harbour.paidMonth;
      const income = Object.entries(now.harbour.last?.amounts ?? {}).reduce((sum, [good, amount]) => sum + (GOODS[good].way === 'sell' ? amount * GOODS[good].price : 0), 0);
      const more = Math.round(income * (craftOf(now, 'price') - 1));
      sales += more;
      now.denarii += more;
    }
    if (now.built.arch) arch ??= day;
    if (now.foodStock <= 0) hungry += 1;
  } });
  return { arch, hungry, learnt, sales, saved, people: city.population, denarii: city.denarii };
}

if (process.argv[1]?.endsWith('guild-years.mjs')) {
  const only = process.argv[2];
  for (const [name, plan] of Object.entries(PLANS).filter(([name]) => !only || name === only)) {
    const { arch, hungry, learnt, sales, saved, people, denarii } = play(plan);
    console.log(`${name}：凱旋門 ${arch ? (arch / 30).toFixed(1) : '沒蓋'} 分，斷糧 ${hungry} 天，第 6 年 ${people} 人、${denarii} 第納里，貨多賣 ${sales}，維護省 ${saved}｜${learnt.join('、')}`);
  }
}

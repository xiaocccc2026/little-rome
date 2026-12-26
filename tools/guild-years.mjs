// What the craftsmen's academy (#150) does to a whole game: the advisor
// plays, and the city learns the crafts of one plan whenever 1,500 denarii
// would still be left after paying. The effects are the game's own now
// (food, upkeep, sites, the ship, the carts, the workshops), so this only
// begins a craft and lets a day of teaching pass.
//   node tools/guild-years.mjs
import { createGameState } from '../src/game-state.js';
import { CRAFTS, CRAFT_IDS, beginCraft, guildDay, refusal } from '../src/guild.js';
import { playCity } from '../tests/play-city.mjs';

const PLANS = { 不學: [], 糧食: ['mill', 'pickling'], 工地: ['mortar', 'vault'], 買賣: ['kiln', 'seal'], 全部: CRAFT_IDS };
export function play(plan, { years = 6, spare = 1500 } = {}) {
  let [arch, hungry] = [null, 0];
  const learnt = [];
  const { city } = playCity({ city: createGameState(), years, onDay(now, day) {
    const next = plan.find((id) => !refusal(now, id));
    if (next && now.denarii >= CRAFTS[next].cost + spare) beginCraft(now, next);
    const id = guildDay(now);
    if (id) learnt.push(`${id} ${(day / 30).toFixed(0)}`);
    if (now.built.arch) arch ??= day;
    if (now.foodStock <= 0) hungry += 1;
  } });
  return { arch, hungry, learnt, people: city.population, denarii: city.denarii };
}

if (process.argv[1]?.endsWith('guild-years.mjs')) {
  const only = process.argv[2];
  for (const [name, plan] of Object.entries(PLANS).filter(([name]) => !only || name === only)) {
    const { arch, hungry, learnt, people, denarii } = play(plan);
    console.log(`${name}：凱旋門 ${arch ? (arch / 30).toFixed(1) : '沒蓋'} 分，斷糧 ${hungry} 天，第 6 年 ${people} 人、${denarii} 第納里｜${learnt.join('、')}`);
  }
}

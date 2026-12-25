// Finding an order by typing (#157): names in all three languages and the
// words people think of instead. The box is src/find-order-view.js.
const WORDS = {
  road: '路 街 走 street path 道',
  housing: '房子 家 住 人口 移民 house people population 家 人口',
  farm: '吃 食物 糧食 小麥 麵包 food eat grain bread 食べ物 食料 小麦 パン',
  'vegetable-farm': '吃 食物 菜 food eat greens 食べ物 食料',
  school: '讀書 教育 小孩 education children 教育 子ども',
  bathhouse: '水 洗澡 健康 water bath health 風呂 健康',
  library: '書 教育 book education 本 教育',
  prefecture: '火 失火 安全 fire safety 火事 安全',
  'small-temple': '神 拜拜 宗教 god religion pray 神 宗教',
  clinic: '醫生 生病 健康 doctor health sick 医者 病気 健康',
  theater: '玩 娛樂 看戲 theater play fun 娯楽 芝居',
  well: '水 喝 water drink 水',
  'clay-pit': '土 陶器 clay pottery 土 陶器',
  workshop: '陶器 工作 貨 pottery work goods 陶器 仕事',
  'olive-farm': '橄欖 油 oil food 油',
  'oil-press': '橄欖 油 貨 oil olive goods オリーブ 油',
  vineyard: '酒 葡萄 wine grapes 酒 ワイン',
  winery: '酒 葡萄 貨 wine grapes goods 酒 ぶどう',
  arch: '大理石 勝利 marble triumph 大理石',
  statue: '詩 裝飾 poet decoration 飾り',
  arena: '玩 娛樂 格鬥 colosseum games fun 娯楽',
  lighthouse: '燈塔 河 船 夜 光 lighthouse river ship night light 灯台 川 船 夜',
  circus: '賽車 馬車 競速 節慶 玩 chariot race circus festival games 戦車 競走 祭り',
  fountain: '水 喝 water drink 水',
  aqueduct: '水 water 水',
  'city-wall': '圍牆 防守 軍團 wall defence legion 守り 軍団',
  'district-north': '擴建 地 land expand more 土地 広げる',
  'district-south': '擴建 地 河 land expand river 土地 広げる 川'
};
export const hasWords = (kind) => Object.hasOwn(WORDS, kind);

// Full-width letters and capitals count as the plain ones.
const plain = (text) => String(text ?? '').normalize('NFKC').toLowerCase().trim();
const letters = (text) => new Set([...plain(text)].filter((letter) => letter.trim()));

function namesOf(kind, translations) {
  return Object.values(translations).map((words) => plain(words[`label_${kind}`])).filter(Boolean);
}

// 3 the name begins with it, 2 it is in the name, 1 it is one of the words.
function score(kind, wanted, translations) {
  const names = namesOf(kind, translations);
  if (names.some((name) => name.startsWith(wanted))) return 3;
  if (names.some((name) => name.includes(wanted))) return 2;
  return (WORDS[kind] ?? '').split(' ').some((word) => plain(word).startsWith(wanted)) ? 1 : 0;
}

// `found` has the kinds that fit, the best first. When none does, `near` has
// the three that share the most letters with what was typed.
export function findOrders(text, kinds, translations) {
  const wanted = plain(text);
  if (!wanted) return { found: [], near: [] };
  const ranked = (rate) => kinds.map((kind, at) => ({ kind, at, points: rate(kind) }))
    .sort((a, b) => b.points - a.points || a.at - b.at);
  const found = ranked((kind) => score(kind, wanted, translations)).filter(({ points }) => points > 0);
  if (found.length) return { found: found.map(({ kind }) => kind), near: [] };
  const typed = letters(wanted);
  const shared = (name) => {
    const own = letters(name);
    const same = [...own].filter((letter) => typed.has(letter)).length;
    return same / (own.size + typed.size - same || 1);
  };
  const near = ranked((kind) => Math.max(0, ...namesOf(kind, translations).map(shared))).slice(0, 3);
  return { found: [], near: near.map(({ kind }) => kind) };
}

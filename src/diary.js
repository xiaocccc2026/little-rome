// Diaries (#160): the last few things that really happened to each of the
// people in the streets. src/main.js hands `writeDiary` all the news; the page
// is src/diary-sheet.js and the words are in src/diary-words.js.
//
// Their own news comes from src/families.js; what the whole city saw is
// written down by three people only, or twelve diaries would read the same.
// Pure rules; a line is kept as facts and put into words when it is read.
import { festivalOn, roll } from './events.js';
import { storyParams } from './families.js';
import { citizenOf, citizens, isChild, isElder } from './townspeople.js';

export const PEOPLE = 12; // citizens() asks for a new city, and a new city for this
export const PAGES = 8; // lines a person keeps
export const WRITERS = 3; // of what everybody saw
export const WAYS = 2;

// Everybody's news -> what the diary calls it.
const CITY = {
  harvest_dry: 'dry', harvest_good: 'good', raid_held: 'held', raid_took: 'took', raid_tookMoney: 'took', fire: 'fire'
};
const OWN = ['family_wedding', 'family_birth', 'family_school', 'family_work', 'family_workChild', 'family_job'];
export const SEEN = [...new Set(Object.values(CITY)), 'festival', 'arch'];
export const WHATS = [...OWN, ...SEEN];
const isOwn = (what) => OWN.includes(what);

export const startingDiary = () => ({
  seed: null, // dice of its own
  festival: null, // the first day of the last feast that was written down
  arch: false, // whether the arch was
  pages: Array.from({ length: PEOPLE }, () => []) // for each of them: { day, what, way, ...who }, the oldest first
});

// Adds a line. When the book is full what everybody saw goes first.
function add(page, line) {
  if (page.some(({ day }) => day === line.day)) return;
  const before = page.findLast(({ what }) => what === line.what);
  page.push({ ...line, way: before ? (before.way + 1) % WAYS : line.day % WAYS });
  if (page.length <= PAGES) return;
  const seen = page.findIndex(({ what }) => !isOwn(what));
  page.splice(seen >= 0 && seen < page.length - 1 ? seen : 0, 1);
}

// `news` is what advanceEvents returned. Call it every time, also when
// there was none: feasts and the arch are read from the city.
export function writeDiary(city, news = []) {
  const { diary, events: { day, seed } } = city;
  diary.seed ??= seed ^ 0x3C6EF372;
  for (const { type, what, person, other, child, at } of news) {
    if (type !== 'story' || !isOwn(what)) continue;
    const who = { ...(child ? { child } : {}), ...(at ? { at } : {}) };
    add(diary.pages[person], { day, what, ...(other === undefined ? {} : { other }), ...who });
    if (other !== undefined) add(diary.pages[other], { day, what, other: person, ...who });
  }
  const seen = news.map(({ type, what }) => CITY[type === 'story' ? what : type]).filter(Boolean);
  const festival = festivalOn(city);
  if (festival && festival.from !== diary.festival) {
    diary.festival = festival.from;
    seen.push('festival');
  }
  if (city.built.arch > 0 && !diary.arch) {
    diary.arch = true;
    seen.push('arch');
  }
  for (const what of new Set(seen)) {
    // Out of the four who have written the least, so that no book stays empty.
    const here = citizens().map((_, index) => index).filter((index) => citizenOf(city, index))
      .sort((a, b) => diary.pages[a].length - diary.pages[b].length || a - b).slice(0, WRITERS + 1);
    for (let count = 0; count < WRITERS && here.length; count += 1) {
      const [index] = here.splice(Math.floor(roll(diary) * here.length), 1);
      add(diary.pages[index], { day, what });
    }
  }
}

const ageOf = (index) => {
  const { look } = citizens()[index];
  return isChild(look) ? '_kid' : isElder(look) ? '_elder' : '';
};

// What the page shows, the newest first: [{ day, text }].
export const diaryOf = ({ diary }, index, { t, fill, locale }) => [...diary.pages[index]].reverse().map(({ day, what, way, ...who }) => ({
  day, text: fill(`diary_${what}${isOwn(what) ? '' : ageOf(index)}_${way}`, storyParams(who, { t, locale }))
}));

const isDay = Number.isInteger;
export function isDiary(diary) {
  const { seed, festival, arch, pages } = diary ?? {};
  const isPerson = (index) => isDay(index) && index >= 0 && index < citizens().length;
  return Boolean(diary) && [seed, festival].every((value) => value === null || isDay(value)) && typeof arch === 'boolean'
    && Array.isArray(pages) && pages.length === citizens().length
    && pages.every((page) => Array.isArray(page) && page.length <= PAGES && page.every((line) => isDay(line?.day) && WHATS.includes(line.what)
      && isDay(line.way) && line.way >= 0 && line.way < WAYS && (line.other === undefined || isPerson(line.other))));
}

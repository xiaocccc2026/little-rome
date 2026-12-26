// What the player chose, kept in the browser under one key (#68): the
// language, the sound, the map labels and how far the tutorial got. A
// browser that keeps nothing, or keeps nonsense, gives the defaults.
import { isStory } from './story.js';

export const SETTINGS_KEY = 'little-rome-settings';
export const LOCALES = ['zh-TW', 'en', 'ja'];

// The first language of the browser that the game speaks. English for
// everyone else, the original when the browser does not say.
export function localeFor(languages = []) {
  const wanted = [...languages].filter((language) => typeof language === 'string' && language);
  for (const language of wanted) {
    const [name] = language.toLowerCase().split('-');
    if (name === 'zh') return 'zh-TW';
    if (LOCALES.includes(name)) return name;
  }
  return wanted.length ? 'en' : 'zh-TW';
}

const isPlain = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);
const GOOD = {
  locale: (value) => LOCALES.includes(value),
  sound: (value) => typeof value === 'boolean',
  effects: (value) => typeof value === 'boolean',
  music: (value) => typeof value === 'boolean',
  // How loud each line is when it is on (#71); `sound` is the ambience.
  levels: (value) => isPlain(value) && ['ambience', 'effects', 'music'].every((line) => value[line] > 0 && value[line] <= 1),
  labels: (value) => typeof value === 'boolean',
  night: (value) => typeof value === 'boolean',
  weather: (value) => typeof value === 'boolean',
  bigText: (value) => typeof value === 'boolean', // (#127)
  saver: (value) => typeof value === 'boolean', // spare the battery (#127)
  seenSounds: (value) => ['auto', 'on', 'off'].includes(value), // pictures for sounds (#155)
  starts: (value) => typeof value === 'boolean', // are the other starts open (#58)?
  recent: (value) => Array.isArray(value) && value.length <= 4 && value.every((kind) => typeof kind === 'string'), // kinds built last (#157)
  pinned: (value) => Array.isArray(value) && value.length <= 4 && value.every((kind) => typeof kind === 'string'), // kinds pinned in that row (#157)
  legacy: (value) => ['ready', 'used'].includes(value), // a gift for the next city (#126)
  badges: (value) => isPlain(value) && Object.values(value).every((at) => Number.isFinite(at)), // id -> when won (#75)
  newsRead: (value) => isPlain(value) && Object.values(value).every((month) => Number.isFinite(month)), // city -> the last paper opened (#108)
  badgesNew: (value) => typeof value === 'boolean', // won since the codex was last opened
  story: (value) => value === null || isStory(value), // story mode progress (#198); no city place
  tutorial: (value) => isPlain(value) && ['on', 'done', 'skipped'].includes(value.status)
    && Array.isArray(value.done) && Number.isFinite(value.speed)
};

// Only the values that make sense; one bad value does not spoil the rest.
export function parseSettings(text) {
  let kept;
  try {
    kept = JSON.parse(text);
  } catch (error) {
    return {};
  }
  if (!isPlain(kept)) return {};
  return Object.fromEntries(Object.entries(GOOD)
    .filter(([name, good]) => Object.hasOwn(kept, name) && good(kept[name]))
    .map(([name]) => [name, kept[name]]));
}

// Two pages may be open at once (#108). A badge, once won, stays and keeps
// its first date; each city has its own line in `newsRead`.
const allBadges = (some, others) => Object.fromEntries(Object.keys({ ...some, ...others })
  .map((id) => [id, Math.min(some?.[id] ?? Infinity, others[id] ?? Infinity)]));
const merge = (kept, changes) => ({
  ...kept,
  ...changes,
  ...(changes.badges && { badges: allBadges(kept.badges, changes.badges) }),
  ...(changes.newsRead && { newsRead: { ...kept.newsRead, ...changes.newsRead } })
});

// `storage` is a function: just asking for localStorage can throw. `calm`
// is the system's wish for less movement: no rain or snow unless asked.
export function createSettings({ storage, languages, calm = false }) {
  const defaults = {
    locale: localeFor(languages), sound: false, effects: true, music: true, levels: { ambience: 0.7, effects: 0.7, music: 0.7 },
    labels: false, night: true, weather: !calm, bigText: false, saver: false, seenSounds: 'auto', starts: false, recent: [], pinned: [], legacy: null, badges: {}, newsRead: {}, badgesNew: false, tutorial: null, story: null
  };
  const read = () => parseSettings(storage().getItem(SETTINGS_KEY));
  let kept = {};
  let unsaved = {}; // what the browser did not take
  try {
    kept = read();
  } catch (error) {
    console.info('Settings are not kept in this browser.');
  }
  return {
    get: (name) => kept[name] ?? defaults[name],
    set(changes) {
      kept = merge(kept, changes);
      unsaved = merge(unsaved, changes);
      try {
        // On top of what another page wrote meanwhile, not over it (#108).
        kept = merge(merge(kept, read()), unsaved);
        storage().setItem(SETTINGS_KEY, JSON.stringify(kept));
        unsaved = {};
      } catch (error) { /* full or blocked: they last until the page closes */ }
    }
  };
}

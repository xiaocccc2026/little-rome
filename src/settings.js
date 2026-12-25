// What the player chose, kept in the browser under one key (#68): the
// language, the sound, the map labels and how far the tutorial got. A
// browser that keeps nothing, or keeps nonsense, gives the defaults.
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
  starts: (value) => typeof value === 'boolean', // are the other starts open (#58)?
  badges: (value) => isPlain(value) && Object.values(value).every((at) => Number.isFinite(at)), // id -> when won (#75)
  badgesNew: (value) => typeof value === 'boolean', // won since the codex was last opened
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

// `storage` is a function: just asking for localStorage can throw. `calm`
// is the system's wish for less movement: no rain or snow unless asked.
export function createSettings({ storage, languages, calm = false }) {
  const defaults = {
    locale: localeFor(languages), sound: false, effects: true, music: false, levels: { ambience: 0.7, effects: 0.7, music: 0.7 },
    labels: false, night: true, weather: !calm, bigText: false, saver: false, starts: false, badges: {}, badgesNew: false, tutorial: null
  };
  let kept = {};
  try {
    kept = parseSettings(storage().getItem(SETTINGS_KEY));
  } catch (error) {
    console.info('Settings are not kept in this browser.');
  }
  return {
    get: (name) => kept[name] ?? defaults[name],
    set(changes) {
      kept = { ...kept, ...changes };
      try {
        storage().setItem(SETTINGS_KEY, JSON.stringify(kept));
      } catch (error) { /* full or blocked: they last until the page closes */ }
    }
  };
}

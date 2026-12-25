// Three cities side by side (#69). Each has a place with two saves: the
// player's own and the one the game keeps up to date. Places 0, 1 and 2 use
// slots 0-1, 2-3 and 4-5 of src/save.js, so the city from before there were
// places is the first one, exactly where it always was. No DOM.
import { createSaveStore } from './save.js';

export const PLACES = [0, 1, 2];
export const MAX_IMPORT = 5 * 1024 * 1024; // characters
export const slotsOf = (place) => ({ manual: place * 2, auto: place * 2 + 1 });
export const placeOf = (slot) => Math.floor(slot / 2);

const newest = (records) => records.reduce((best, record) => (!best || record.updatedAt > best.updatedAt ? record : best), null);
const inPlace = (records, place) => newest(records.filter(({ slot }) => placeOf(slot) === place));
// The save to carry on with when the page opens.
export const lastPlayed = (records) => newest(records.filter(({ slot }) => PLACES.includes(placeOf(slot))));

const older = (version, than) => {
  const [a, b] = [version, than].map((text) => text.split('.').map(Number));
  const at = a.findIndex((part, index) => part !== b[index]);
  return at >= 0 && a[at] < b[at];
};

const PATIENCE = 3000; // ms another page has to save and let go

// `restore` is restoreCity: it throws when a city is not valid. Another page
// may take the city over: `onAsked` saves it one last time and stops, and
// `onLost` only stops, because the other page would not wait.
export function createPlaces({
  store, album, restore, appVersion, onAsked = async () => {}, onLost = () => {},
  locks = globalThis.navigator?.locks,
  channel = globalThis.BroadcastChannel && locks ? new BroadcastChannel('little-rome-places') : null
}) {
  const lockName = (place) => `little-rome-place-${place}`;
  let mine = null; // { place, client, letGo } while this page has a city

  // The latest save of every place, or null.
  async function list() {
    const records = await store.list();
    return PLACES.map((place) => inPlace(records, place));
  }

  // Only one page may play a city; the browser takes the lock back by itself
  // when the page closes. Resolves to whether this page has it now.
  function request(place, options) {
    mine?.letGo();
    mine = null;
    return new Promise((resolve) => {
      let had = null;
      locks.request(lockName(place), options, async () => {
        const { held } = await locks.query();
        const client = held.find(({ name }) => name === lockName(place))?.clientId;
        return new Promise((letGo) => {
          had = mine = { place, client, letGo };
          resolve(true);
        });
      }).catch(() => {
        resolve(false);
        // Taken away while this page still had it.
        if (had && mine === had) {
          mine = null;
          onLost(place);
        }
      });
    });
  }
  // A page that is just reloading gives the city up a moment later, hence
  // the short wait.
  async function claim(place, wait = 800) {
    if (!locks) return true;
    const patience = new AbortController();
    const timer = setTimeout(() => patience.abort(), wait);
    const got = await request(place, { signal: patience.signal });
    clearTimeout(timer);
    return got;
  }
  // Play it here instead: ask the other page to save and let go. One that
  // does not answer, asleep on a phone, loses it all the same.
  async function takeOver(place, wait = PATIENCE) {
    if (!locks) return;
    channel?.postMessage({ give: place });
    if (await claim(place, channel ? wait : 0)) return;
    await request(place, { steal: true });
  }
  channel?.addEventListener('message', async ({ data }) => {
    const asked = mine;
    if (!asked || data?.give !== asked.place) return;
    await onAsked(asked.place).catch((error) => console.warn('Could not save before letting go:', error));
    if (mine === asked) mine = null;
    asked.letGo();
  });
  const holder = async (place) => (await locks.query()).held.find(({ name }) => name === lockName(place));
  const isElsewhere = async (place) => Boolean(locks) && Boolean(await holder(place)) && mine?.place !== place;
  // Asked before every save: a page that slept through the news of losing
  // its city must not write over it when it wakes up.
  async function isMine(place) {
    if (!locks) return true;
    return mine?.place === place && (await holder(place))?.clientId === mine?.client;
  }

  // A page that could not read the saves when it opened never got a place.
  // It gets one before its first save (#103): the preferred one, or a free one
  // when a city turns out to live there. Never over another city.
  async function findPlace(preferred) {
    const cities = await list();
    const free = [preferred, ...PLACES].find((place) => !cities[place]);
    if (free === undefined || !await claim(free)) throw new Error('No free place for this city');
    return free;
  }

  async function remove(place) {
    const { manual, auto } = slotsOf(place);
    await store.delete(manual);
    await store.delete(auto);
    await album.clear(place);
  }

  // A file for the player: { name, text }. `live` is the state of the city on
  // the screen: its file needs no storage at all (#103).
  async function exportFile(place, live = null) {
    const from = live ? createSaveStore({ appVersion, indexedDB: null }) : store;
    const record = live ? await from.save(slotsOf(place).manual, live) : (await list())[place];
    const year = Math.floor((record.state.gameDay - 1) / 360) + 1;
    return { name: `little-rome-${place + 1}-year-${year}.json`, text: await from.exportSave(record.slot) };
  }

  // Puts the city in the file into a place and returns its save. Whatever is
  // wrong with the file is found before anything is written; the error's
  // message is then one of importTooBig, importBad, importTooNew, importBroken.
  async function importFile(text, place) {
    if (text.length > MAX_IMPORT) throw new Error('importTooBig');
    let file;
    try {
      file = JSON.parse(text);
    } catch {
      throw new Error('importBad');
    }
    if (file?.format !== 'little-rome-save') throw new Error('importBad');
    const from = String(file.save?.appVersion ?? '');
    const isNewer = /^\d+\.\d+\.\d+$/.test(from) && older(appVersion, from);
    if (file.version > 1 || file.save?.saveSchemaVersion > 3) throw new Error('importTooNew');
    const { manual, auto } = slotsOf(place);
    let checked = false;
    try {
      const saved = await store.importSave(file, {
        slot: manual, overwrite: true, check: (state) => { restore(state); checked = true; }
      });
      // Only now does the old city go.
      await store.delete(auto);
      await album.clear(place);
      return saved;
    } catch (error) {
      if (checked) throw error; // the browser would not store it
      throw new Error(isNewer ? 'importTooNew' : 'importBroken', { cause: error });
    }
  }

  // Puts a friend's city (#165) into an empty place, and only there: it never
  // takes the place of another city.
  async function addCity(state, place) {
    if (await isElsewhere(place)) throw new Error('placeTaken');
    if ((await list())[place]) throw new Error('codeNoRoom');
    const from = createSaveStore({ appVersion, indexedDB: null });
    const { manual } = slotsOf(place);
    await from.save(manual, state);
    return store.importSave(await from.exportSave(manual), { slot: manual, overwrite: false, check: restore });
  }

  return { list, claim, findPlace, takeOver, isMine, isElsewhere, remove, exportFile, importFile, addCity };
}

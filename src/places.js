// Three cities side by side (#69). Each has a place with two saves: the
// player's own and the one the game keeps up to date. Places 0, 1 and 2 use
// slots 0-1, 2-3 and 4-5 of src/save.js, so the city from before there were
// places is the first one, exactly where it always was. No DOM.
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

// `restore` is restoreCity: it throws when a city is not valid.
export function createPlaces({ store, album, restore, appVersion, locks = globalThis.navigator?.locks }) {
  const lockName = (place) => `little-rome-place-${place}`;
  let letGo = null;

  // The latest save of every place, or null.
  async function list() {
    const records = await store.list();
    return PLACES.map((place) => inPlace(records, place));
  }

  // Only one page may play a city. True when this page is the one; the
  // browser takes the lock back by itself when the page closes. A page that
  // is just reloading gives it up a moment later, hence the short wait.
  function claim(place, wait = 800) {
    letGo?.();
    letGo = null;
    if (!locks) return Promise.resolve(true);
    return new Promise((resolve) => {
      const patience = new AbortController();
      const timer = setTimeout(() => patience.abort(), wait);
      locks.request(lockName(place), { signal: patience.signal }, () => {
        clearTimeout(timer);
        return new Promise((release) => {
          letGo = release;
          resolve(true);
        });
      }).catch(() => {
        clearTimeout(timer);
        resolve(false);
      });
    });
  }
  async function isElsewhere(place) {
    if (!locks) return false;
    const { held } = await locks.query();
    return held.some(({ name }) => name === lockName(place));
  }

  async function remove(place) {
    const { manual, auto } = slotsOf(place);
    await store.delete(manual);
    await store.delete(auto);
    await album.clear(place);
  }

  // A file for the player: { name, text }.
  async function exportFile(place) {
    const record = (await list())[place];
    const year = Math.floor((record.state.gameDay - 1) / 360) + 1;
    return { name: `little-rome-${place + 1}-year-${year}.json`, text: await store.exportSave(record.slot) };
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

  return { list, claim, isElsewhere, remove, exportFile, importFile };
}

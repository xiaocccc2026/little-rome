// The city album (#55): one picture of the whole city a season. Which
// pictures stay is decided here; the pictures themselves live in the
// browser's database next to the saves (src/save.js), never in a save.
export const PHOTOS_KEPT = 40;
export const PHOTO_WIDTH = 960;
export const COVER_WIDTH = 240; // the small picture in "My cities" (#69)
const RECENT = 8; // the newest ones are never thinned out

// Which picture to drop once there are too many: the one whose neighbours
// are closest together, never the first and never a recent one.
export function photoToDrop(photos) {
  if (photos.length <= PHOTOS_KEPT) return null;
  let drop = null;
  let least = Infinity;
  for (let index = 1; index < photos.length - RECENT; index += 1) {
    const [before, after] = [photos[index - 1], photos[index + 1]];
    // Where one city ends and the next begins there is always a gap.
    const gap = before.city === after.city ? after.day - before.day : 1e6;
    if (gap < least) [least, drop] = [gap, photos[index]];
  }
  return drop;
}

const inOrder = (photos) => photos.sort((a, b) => a.at - b.at || a.day - b.day);

// Every place (src/places.js) has an album of its own; `playing` says which
// one is open. Pictures from before there were places belong to the first.
// The cover of a place lies among the pictures, marked `cover`.
export function createAlbum(store, playing = () => 0) {
  let everything = null;
  let refused = false; // the browser would not store one, for want of space
  const load = async () => {
    everything ??= await store.all();
    return everything;
  };
  const of = async (place) => (await load()).filter((item) => (item.place ?? 0) === place);
  const photosOf = async (place) => inOrder((await of(place)).filter(({ cover }) => !cover));
  const put = async (item) => {
    await load();
    await store.put(item).catch((error) => {
      refused = true;
      console.warn('Could not store a picture:', error);
    });
    everything = [...everything.filter(({ id }) => id !== item.id), item];
  };
  const drop = async (id) => {
    await store.remove(id);
    everything = everything.filter((item) => item.id !== id);
  };
  return {
    list: () => photosOf(playing()),
    // Reopening the city on the same day replaces the picture.
    async add({ city, day, population, image, at = Date.now(), place = playing() }) {
      // The same city may stand in two places, brought in from a file.
      const photo = { id: `${place ? `place-${place}-` : ''}${city}-${day}`, place, city, day, population, image, at };
      await put(photo);
      for (let spare = photoToDrop(await photosOf(place)); spare; spare = photoToDrop(await photosOf(place))) {
        await drop(spare.id);
      }
      return photo;
    },
    setCover: (place, image) => put({ id: `cover-${place}`, cover: true, place, image }),
    // The cover, or the newest picture there is.
    async cover(place) {
      const all = await of(place);
      return (all.find(({ cover }) => cover) ?? inOrder(all).at(-1))?.image ?? null;
    },
    async clear(place = playing()) {
      for (const { id } of await of(place)) await drop(id);
    },
    get kept() { return store.kept && !refused; }
  };
}

// The part of the world a picture shows: all that stands, from corner to
// corner. `spots` are its front corners in world pixels.
export function photoArea(spots, world) {
  const left = Math.max(0, Math.min(...spots.map(({ x }) => x)) - 72);
  const right = Math.min(world.width, Math.max(...spots.map(({ x }) => x)) + 72);
  const top = Math.max(0, Math.min(...spots.map(({ y }) => y)) - 96);
  const bottom = Math.min(world.height, Math.max(...spots.map(({ y }) => y)) + 84);
  return { left, top, width: right - left, height: bottom - top };
}

// Draw the city onto a canvas of its own from the pictures the map is made
// of, back to front. The game's own screen and camera are not touched.
export function takePhoto({ area, ground, sprites, canvas, width: across = PHOTO_WIDTH }) {
  const scale = across / area.width;
  canvas.width = across;
  canvas.height = Math.round(area.height * scale);
  const context = canvas.getContext('2d');
  context.imageSmoothingEnabled = scale !== 1;
  context.scale(scale, scale);
  context.drawImage(ground, area.left, area.top, area.width, area.height, 0, 0, area.width, area.height);
  for (const { x, y, alpha, flipX, frame } of [...sprites].sort((a, b) => a.depth - b.depth)) {
    const { cutX, cutY, cutWidth: width, cutHeight: height, source } = frame;
    context.save();
    context.globalAlpha = alpha;
    context.translate(x - area.left + (flipX ? width : 0), y - area.top);
    if (flipX) context.scale(-1, 1);
    context.drawImage(source.image, cutX, cutY, width, height, 0, 0, width, height);
    context.restore();
  }
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('No picture'))), 'image/png');
  });
}

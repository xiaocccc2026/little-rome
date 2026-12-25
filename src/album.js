// The city album (#55): one picture of the whole city a season. Which
// pictures stay is decided here; the pictures themselves live in the
// browser's database next to the saves (src/save.js), never in a save.
export const PHOTOS_KEPT = 40;
export const PHOTO_WIDTH = 960;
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

export function createAlbum(store) {
  let photos = null;
  let refused = false; // the browser would not store one, for want of space
  const load = async () => {
    photos ??= inOrder(await store.all());
    return photos;
  };
  return {
    list: load,
    // Reopening the city on the same day replaces the picture.
    async add({ city, day, population, image, at = Date.now() }) {
      await load();
      const photo = { id: `${city}-${day}`, city, day, population, image, at };
      await store.put(photo).catch((error) => {
        refused = true;
        console.warn('Could not store a picture:', error);
      });
      photos = inOrder([...photos.filter(({ id }) => id !== photo.id), photo]);
      for (let drop = photoToDrop(photos); drop; drop = photoToDrop(photos)) {
        const { id } = drop;
        await store.remove(id);
        photos = photos.filter((item) => item.id !== id);
      }
      return photo;
    },
    async clear() {
      await store.clear();
      photos = [];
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
export function takePhoto({ area, ground, sprites, canvas }) {
  const scale = PHOTO_WIDTH / area.width;
  canvas.width = PHOTO_WIDTH;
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

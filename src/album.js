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
      // Another page may have added some since this one looked (#108).
      const all = [...await store.all(), ...await load()].filter((item) => (item.place ?? 0) === place);
      for (const id of new Set(all.map((item) => item.id))) await drop(id);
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
export function takePhoto({ canvas, ...rest }) {
  drawPhoto({ canvas, ...rest });
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('No picture'))), 'image/png');
  });
}

// `meadow`: { image, x, y }, grass to repeat where the map ends (#76).
// `night`: { colour, alpha, torches }; a sprite with a `light` shines in it.
export function drawPhoto({ area, ground, sprites, canvas, width: across = PHOTO_WIDTH, meadow, night }) {
  const scale = across / area.width;
  canvas.width = across;
  canvas.height = Math.round(area.height * scale);
  const context = canvas.getContext('2d');
  context.imageSmoothingEnabled = scale !== 1;
  context.scale(scale, scale);
  if (meadow) {
    const { image, x, y } = meadow;
    const start = (at, origin, size) => origin + Math.floor((at - origin) / size) * size;
    for (let py = start(area.top, y, image.height); py < area.top + area.height; py += image.height) {
      for (let px = start(area.left, x, image.width); px < area.left + area.width; px += image.width) {
        context.drawImage(image, px - area.left, py - area.top);
      }
    }
  }
  // Only the part there is; the picture may reach past the map.
  const [left, top] = [Math.max(0, area.left), Math.max(0, area.top)];
  const [width, height] = [Math.min(ground.width, area.left + area.width) - left, Math.min(ground.height, area.top + area.height) - top];
  if (width > 0 && height > 0) context.drawImage(ground, left, top, width, height, left - area.left, top - area.top, width, height);
  const place = (paper, { x, y, alpha = 1, flipX, frame }) => {
    const { cutX, cutY, cutWidth, cutHeight, source } = frame;
    paper.save();
    paper.globalAlpha = alpha;
    paper.translate(x - area.left + (flipX ? cutWidth : 0), y - area.top);
    if (flipX) paper.scale(-1, 1);
    paper.drawImage(source.image, cutX, cutY, cutWidth, cutHeight, 0, 0, cutWidth, cutHeight);
    paper.restore();
  };
  const inOrderOfDepth = [...sprites, ...(night?.torches ?? [])].sort((a, b) => a.depth - b.depth);
  inOrderOfDepth.filter(({ frame }) => frame).forEach((sprite) => place(context, sprite));
  if (!night) return;
  // The lights on a sheet of their own: whatever stands in front wipes out
  // the light behind it. Then the dark, and the lights over the dark.
  const sheet = canvas.ownerDocument.createElement('canvas');
  [sheet.width, sheet.height] = [canvas.width, canvas.height];
  const paper = sheet.getContext('2d');
  paper.imageSmoothingEnabled = context.imageSmoothingEnabled;
  paper.scale(scale, scale);
  let lit = false;
  for (const { frame, light, x, y, ...rest } of inOrderOfDepth) {
    if (frame && lit) {
      paper.globalCompositeOperation = 'destination-out';
      place(paper, { frame, x, y, ...rest });
      paper.globalCompositeOperation = 'source-over';
    }
    if (light) {
      if (light.image) paper.drawImage(light.image, x - area.left + (light.x ?? 0), y - area.top + (light.y ?? 0));
      if (light.frame) place(paper, { frame: light.frame, x, y });
      lit = true;
    }
  }
  context.save();
  context.globalAlpha = night.alpha;
  context.fillStyle = night.colour;
  context.fillRect(0, 0, area.width, area.height);
  context.restore();
  context.drawImage(sheet, 0, 0, area.width, area.height);
  sheet.width = sheet.height = 0;
}

// A picture of the city to keep or to send (#76). Pure layout first: where
// the photograph, the words and the stamp go, and which part of the map to
// show. Drawing the city itself is src/album.js. Nothing is ever uploaded.
export const NAME_LENGTH = 12;
const ZOOM = 5; // the frames are drawn at a fifth of the size
// From docs/art/pixel-sample/grand/grand.json, before enlarging.
const FRAMES = {
  wide: { size: [320, 200], window: [9, 9, 302, 151], text: [12, 166, 244, 23], stamp: [262, 146] },
  tall: { size: [216, 270], window: [9, 9, 198, 199], text: [12, 214, 140, 45], stamp: [158, 200] }
};
const STAMP = 48;
const NIGHT = { colour: '#1f3a5c', alpha: 0.54 }; // as in src/sky-view.js
const larger = (numbers) => numbers.map((number) => number * ZOOM);

export function cardFrame(shape) {
  const { size, window, text, stamp } = FRAMES[shape];
  return {
    art: `assets/ui/postcard-${shape}.png`, size: larger(size), window: larger(window),
    text: larger(text), stamp: [...larger(stamp), STAMP * ZOOM, STAMP * ZOOM]
  };
}

export const cleanName = (name) => [...String(name ?? '').replace(/\s+/g, ' ').trimStart()].slice(0, NAME_LENGTH).join('');
export const fileName = ({ year, season }) => `little-rome-${year}-${season}.png`;

// The piece of the world behind the window. Enlarging only by whole
// numbers, so pixels stay square; a city too big for the window is made
// smaller instead. `box` is all of the city, `view` what is on screen.
export function cardArea({ shape, whole, box, view }) {
  const [, , width, height] = cardFrame(shape).window;
  const fit = Math.min(width / box.width, height / box.height);
  const scale = whole ? (fit >= 1 ? Math.min(3, Math.floor(fit)) : fit)
    : Math.min(4, Math.max(1, Math.round(width / view.width)));
  const middle = whole ? box : view;
  const size = { width: width / scale, height: height / scale };
  return {
    scale, ...size,
    left: Math.round(middle.left + middle.width / 2 - size.width / 2),
    top: Math.round(middle.top + middle.height / 2 - size.height / 2)
  };
}

// Make a line fit: a little smaller first, then shorter. `measure(text,
// size)` gives its width.
export function fitLine(text, { width, size, smallest, measure }) {
  for (let now = size; now >= smallest; now -= 2) {
    if (measure(text, now) <= width) return { text, size: now };
  }
  const letters = [...text];
  while (letters.length > 1 && measure(`${letters.join('').trimEnd()}…`, smallest) > width) letters.pop();
  return { text: `${letters.join('').trimEnd()}…`, size: smallest };
}

// The lines on the card: { text, size, x, y, bold, right }, y in the middle
// of the line. Without a name the facts move up and grow.
export function cardWords({ shape, name, facts, game, measure }) {
  const [x, y, width, height] = cardFrame(shape).text;
  const gameSize = 22;
  const gameWidth = measure(game, gameSize) + 24;
  const wide = shape === 'wide';
  const named = Boolean(name.trim());
  const line = (text, options) => ({ ...fitLine(text, { ...options, smallest: 24, measure }), x });
  const lines = [];
  if (named) lines.push({ ...line(name.trim(), { width, size: 54 }), y: y + (wide ? 32 : 48), bold: true });
  // On the wide card the game's name shares the lower line.
  lines.push({
    ...line(facts, { width: width - (wide ? gameWidth : 0), size: named ? 34 : 44 }),
    y: y + (named ? (wide ? 84 : 118) : height / 2 - (wide ? 0 : 20))
  });
  lines.push({ text: game, size: gameSize, x: x + width, y: y + height - (wide ? 24 : 18), right: true });
  return lines;
}

// Put it all together on a canvas. `photo` is a canvas the size of the window.
export function drawCard({ canvas, shape, photo, frame, stamp, words, font, ink }) {
  const { size, window, stamp: at } = cardFrame(shape);
  [canvas.width, canvas.height] = size;
  const context = canvas.getContext('2d');
  context.imageSmoothingEnabled = false;
  context.drawImage(photo, window[0], window[1]);
  context.drawImage(frame, 0, 0, ...size);
  context.drawImage(stamp, ...at);
  context.textBaseline = 'middle';
  context.fillStyle = ink;
  for (const { text, size: px, x, y, bold, right } of words) {
    context.font = `${bold ? 'bold ' : ''}${px}px ${font}`;
    context.textAlign = right ? 'right' : 'left';
    context.fillText(text, x, y);
  }
}

export { NIGHT as CARD_NIGHT };

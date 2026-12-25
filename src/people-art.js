// Pixel people and carts (#18). Pure, like pixel-art.js: the generator
// (tools/generate-people.mjs) writes one PNG sheet per character, the
// game loads the sheets and the tests check them.
//
// A sheet has 4 walk frames across and 2 rows: facing the viewer
// (walking +x, screen down-right) and facing away (walking -y, screen
// up-right). The other two diagonals are the same rows mirrored.
import { PALETTE } from './pixel-art.js';

export const WALK_FRAMES = 4;
// Distance on screen, in map pixels, that one frame of walking covers.
// Frames follow distance, not time, so feet do not slide at any speed.
export const PIXELS_PER_FRAME = 3;

// Letters: h hair, s skin, q skin in shade (far leg), c cloth, C cloth
// in shade, b belt, e sandal. Each row is 6 wide; light from the left.
const BODIES = {
  man: {
    front: ['..hh..', '.hhhh.', '.hsss.', '..ss..', '.cccc.', 'cCccCc', 'scCcCs', '.cccc.', '.bbbb.', '.cCcc.', '.cccc.'],
    back: ['..hh..', '.hhhh.', '.hhhh.', '..hs..', '.cccc.', 'cccccC', 'sccccs', '.cccC.', '.bbbb.', '.cccC.', '.cccC.']
  },
  woman: {
    front: ['..hh..', '.hhhh.', '.hsss.', '.hss..', '.cccc.', 'cCcCcc', 'scccCs', '.bbbb.', '.cCcc.', '.cCcC.', 'ccCccC'],
    back: ['..hh..', '.hhhh.', '.hhhh.', '..hh..', '.chhc.', 'cccccC', 'sccccs', '.bbbb.', '.cccC.', '.cccC.', 'ccccCC']
  },
  elder: {
    front: ['......', '..hh..', '.hhss.', '..hhh.', '.cchc.', 'cCccCc', 'ccCcCs', '.cCcc.', '.cCcC.', '.cCcC.', '.cccC.'],
    back: ['......', '..hh..', '.hhhh.', '..hh..', '.cccc.', 'cccccC', 'ccccCs', '.cccC.', '.cccC.', '.cccC.', '.cccC.']
  },
  child: {
    front: ['......', '......', '......', '......', '..hh..', '.hhhh.', '.hsss.', '..ss..', '.cccc.', 'sbbbbs', '.cccc.'],
    back: ['......', '......', '......', '......', '..hh..', '.hhhh.', '.hhhh.', '..hs..', '.cccc.', 'sbbbbs', '.cccC.']
  },
  soldier: {
    front: ['.RRR..', '.yyyy.', '.ysss.', '..ss..', '.RYYR.', 'RYyYyR', 'sYyYys', '.YYYY.', '.bbbb.', '.RbRb.', '.RRRR.'],
    back: ['.RRR..', '.yyyy.', '.yyyy.', '..ys..', '.RRRR.', 'RRRRrR', 'sRRRrs', '.RRRr.', '.bbbb.', '.RbRb.', '.RRRR.']
  }
};

// Two leg rows per frame: contact, passing, other contact, passing. On
// a contact the body drops one row, which gives the walk its bounce.
const LEGS = [
  ['.s..q.', 'e....e'],
  ['..sq..', '..ee..'],
  ['.q..s.', 'e....e'],
  ['..qs..', '..ee..']
];

const CARRIED = {
  basket: { x: 0, y: -4, rows: ['.Yy.Y.', '222222', '.1111.'], palette: { Y: 'Y1', y: 'Y0', 2: 'E2', 1: 'E1' } },
  bundle: { x: -2, y: 3, rows: ['.PP.', 'PPPp', 'PPpp', '.pp.'], palette: { P: 'P2', p: 'P1' } },
  plank: { x: -4, y: 3, rows: ['22222222222222', '11111111111111'], palette: { 2: 'E2', 1: 'E1' } },
  scroll: { x: 5, y: 5, rows: ['P', 'P', 'p'], palette: { P: 'P3', p: 'P2' } },
  stick: { x: 7, y: 5, rows: ['E', 'E', 'E', 'E', 'E', 'E', 'E', 'E'], palette: { E: 'E1' } },
  bucket: { x: 5, y: 6, rows: ['S..S', 'SWWS', '2221', '.21.'], palette: { S: 'S2', W: 'W2', 2: 'E2', 1: 'E1' } },
  spear: { x: 7, y: -3, rows: ['S', 'S', 'E', 'E', 'E', 'E', 'E', 'E', 'E', 'E', 'E', 'E', 'E', 'E', 'E', 'E'], palette: { S: 'S3', E: 'E1' } }
};

const person = (body, cloth, shade, { belt = 'Y0', hair = 'E0', carry = null } = {}) =>
  ({ body, colours: { h: hair, s: 'T4', q: 'T3', c: cloth, C: shade, b: belt, e: 'E0', y: 'S2', Y: 'S3', R: 'R', r: 'T0' }, carry });

export const PEOPLE = {
  'man-red': person('man', 'R', 'T0'),
  'man-white': person('man', 'S4', 'S2', { belt: 'R' }),
  'man-blue': person('man', 'W1', 'W0', { carry: 'basket' }),
  'man-yellow': person('man', 'Y1', 'Y0', { belt: 'E0' }),
  'woman-violet': person('woman', 'V', 'K', { belt: 'Y1' }),
  'woman-teal': person('woman', 'W2', 'W1', { hair: 'E1' }),
  'woman-white': person('woman', 'S4', 'S2', { belt: 'V', carry: 'basket' }),
  'elder-man': person('elder', 'P2', 'P1', { hair: 'S3', carry: 'stick' }),
  'elder-woman': person('elder', 'T2', 'T1', { hair: 'S3' }),
  'child-orange': person('child', 'T3', 'T2'),
  'child-green': person('child', 'G4', 'G3', { hair: 'E1' }),
  architect: person('man', 'S4', 'S2', { belt: 'W1', hair: 'E1', carry: 'scroll' }), // (#114)
  engineer: person('man', 'G2', 'G1', { belt: 'Y0', hair: 'S1', carry: 'stick' }),
  recruiter: person('man', 'V', 'K', { belt: 'Y1', carry: 'scroll' }),
  immigrant: person('man', 'G3', 'G1', { belt: 'E0', carry: 'bundle' }),
  builder: person('man', 'E3', 'E2', { belt: 'E0', carry: 'plank' }),
  soldier: person('soldier', 'R', 'T0', { belt: 'E1', carry: 'spear' }),
  prefect: person('man', 'T2', 'T1', { belt: 'Y0', carry: 'bucket' }),
  'cart-amphora': { cart: 'amphora' },
  'cart-grain': { cart: 'grain' },
  'cart-wine': { cart: 'wine' },
  'cart-marble': { cart: 'marble' },
  'cart-empty': { cart: null },
  // Drawn by docs/art/pixel-sample/expansion.py, not by the code below (#53).
  'cart-clay': { cart: 'clay', drawn: true },
  'cart-olives': { cart: 'olives', drawn: true },
  'cart-grapes': { cart: 'grapes', drawn: true },
  'cart-oil': { cart: 'oil', drawn: true },
  // The three who are not like the others (#56).
  poet: { drawn: true },
  trader: { drawn: true },
  veteran: { drawn: true }
};

const PERSON_FRAME = { width: 17, height: 22, anchorX: 8, anchorY: 20 };
const CART_FRAME = { width: 44, height: 32, anchorX: 22, anchorY: 22 };

export function frameOf(name) {
  return 'cart' in PEOPLE[name] ? CART_FRAME : PERSON_FRAME;
}

const grid = (width, height) => Array.from({ length: height }, () => Array(width).fill(null));

function stamp(target, x, y, rows, palette) {
  rows.forEach((row, dy) => [...row].forEach((letter, dx) => {
    if (letter === '.' || !target[y + dy] || x + dx < 0 || x + dx >= target[0].length) return;
    target[y + dy][x + dx] = palette[letter];
  }));
}

function outline(target) {
  const filled = target.map((row) => row.map(Boolean));
  return target.map((row, y) => row.map((key, x) => {
    if (key) return key;
    const touches = filled[y][x - 1] || filled[y][x + 1] || filled[y - 1]?.[x] || filled[y + 1]?.[x];
    return touches ? 'K' : null;
  }));
}

// Draw a walker whose feet touch the ground at (footX, footY).
function drawPerson(target, { body, colours, carry }, facing, frame, footX, footY) {
  const contact = frame % 2 === 0;
  const left = footX - 3;
  const legsTop = footY - 2;
  let torso = BODIES[body][facing];
  // Arms swing with the opposite leg.
  if (body === 'man' && contact) {
    torso = [...torso];
    torso[6] = frame === 0 ? `.${torso[6].slice(1)}` : `${torso[6].slice(0, 5)}.`;
  }
  const top = legsTop - torso.length + (contact ? 1 : 0);
  const item = carry && CARRIED[carry];
  const behind = facing === 'front' ? carry === 'bundle' : false;
  if (item && behind) stamp(target, left + item.x, top + item.y, item.rows, item.palette);
  stamp(target, left, legsTop, LEGS[frame], colours);
  stamp(target, left, top, contact ? torso.slice(0, -1) : torso, colours);
  if (item && !behind) stamp(target, left + item.x, top + item.y, item.rows, item.palette);
}

// Handcart as a small 2:1 box: `u` runs +x (right-down), `v` runs +y
// (left-down). It lies along the way it is pushed.
function drawCart(target, cx, cy, alongX, load, frame) {
  const lengthU = alongX ? 10 : 6;
  const lengthV = alongX ? 6 : 10;
  const wall = 3;
  const lift = 3;
  for (let y = 0; y < target.length; y += 1) {
    for (let x = 0; x < target[0].length; x += 1) {
      const dx = x - cx;
      const at = (height) => {
        const dy = y - cy + height;
        return { u: dy + dx / 2 + lengthU / 2, v: dy - dx / 2 + lengthV / 2 };
      };
      const inside = ({ u, v }) => u >= 0 && u < lengthU && v >= 0 && v < lengthV;
      const top = at(lift + wall);
      if (inside(top)) {
        const rim = top.u < 1.5 || top.v < 1.5 || top.u >= lengthU - 1.5 || top.v >= lengthV - 1.5;
        target[y][x] = rim ? 'E3' : 'E0';
        continue;
      }
      for (let height = lift; height < lift + wall; height += 1) {
        if (!inside(at(height))) continue;
        // Left face lit, right face shaded; plank seam halfway up.
        const { u, v } = at(height);
        const rightFace = lengthU - u < lengthV - v;
        target[y][x] = height === lift + 1 ? (rightFace ? 'E0' : 'E1') : (rightFace ? 'E1' : 'E2');
        break;
      }
    }
  }
  const spokes = frame % 2 === 0
    ? ['.111.', '1.2.1', '12221', '1.2.1', '.111.']
    : ['.111.', '12.21', '1.2.1', '12.21', '.111.'];
  stamp(target, alongX ? cx - 5 : cx + 1, cy - 1, spokes.map((row) => row.replace(/\./g, (_, i) => (i > 0 && i < 4 ? '0' : '.'))),
    { 1: 'E0', 2: 'E2', 0: 'E1' });
  const topY = cy - lift - wall;
  if (load === 'amphora' || load === 'wine') {
    const jar = ['.t.', 'T.T', 'TTt', 'TTt', '.T.'];
    const spots = alongX ? [[-4, -4], [0, -2], [4, 0]] : [[4, -4], [0, -2], [-4, 0]];
    for (const [x, y] of spots) stamp(target, cx + x - 1, topY + y - 2, jar, load === 'wine' ? { T: 'V', t: 'K' } : { T: 'T3', t: 'T1' });
  }
  if (load === 'marble') {
    const block = ['...44...', '.444444.', '44444444', '33444422', '33334222', '33332222', '.333222.', '...32...'];
    stamp(target, cx - 4, topY - 6, block, { 4: 'S4', 3: 'S3', 2: 'S2' });
  }
  if (load === 'grain') {
    const heap = ['...YYy...', '..YYyYYy.', '.YYYYYyYy', 'YYyYYYYy.', '.yYYYyy..', '...yy....']
      .map((row) => (alongX ? row : [...row].reverse().join('')));
    stamp(target, cx - 4, topY - 4, heap, { Y: 'Y1', y: 'Y0' });
  }
}

// One frame as rows of palette keys (null = transparent).
export function personPixels(name, facing, frame) {
  const look = PEOPLE[name];
  const { width, height, anchorX, anchorY } = frameOf(name);
  const target = grid(width, height);
  if (!('cart' in look)) {
    drawPerson(target, look, facing, frame, anchorX, anchorY);
    return outline(target);
  }
  const porter = PEOPLE['man-white'];
  const pusher = { ...porter, colours: { ...porter.colours, c: 'P3', C: 'P1', b: 'E1' } };
  if (facing === 'front') {
    // The cart leads, nearer the viewer, so it goes over the porter.
    drawPerson(target, pusher, facing, frame, anchorX - 9, anchorY - 4);
    drawCart(target, anchorX + 3, anchorY + 2, true, look.cart, frame);
  } else {
    drawCart(target, anchorX + 3, anchorY - 2, false, look.cart, frame);
    drawPerson(target, pusher, facing, frame, anchorX - 8, anchorY + 4);
  }
  return outline(target);
}

export function sheetRgba(name) {
  const { width, height } = frameOf(name);
  const sheet = { width: width * WALK_FRAMES, height: height * 2 };
  const data = new Uint8ClampedArray(sheet.width * sheet.height * 4);
  ['front', 'back'].forEach((facing, row) => {
    for (let frame = 0; frame < WALK_FRAMES; frame += 1) {
      personPixels(name, facing, frame).forEach((line, y) => line.forEach((key, x) => {
        if (!key) return;
        const offset = ((row * height + y) * sheet.width + frame * width + x) * 4;
        const hex = PALETTE[key];
        data.set([1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)), offset);
        data[offset + 3] = 255;
      }));
    }
  });
  return { ...sheet, data };
}

// Which row, and whether to mirror it, for a step in city coordinates.
export function facingFor(dx, dy) {
  if (dx > 0) return { row: 0, flip: false };
  if (dy > 0) return { row: 0, flip: true };
  if (dx < 0) return { row: 1, flip: true };
  return { row: 1, flip: false };
}

export function walkFrame(distance) {
  return Math.floor(distance / PIXELS_PER_FRAME) % WALK_FRAMES;
}

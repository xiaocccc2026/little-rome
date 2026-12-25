// Draw first, build later (#156). A blueprint is a list of what the player
// drew, in that order: { kind, x, y } or, for a street, { kind, x, y, tiles }.
// Drawing costs nothing and changes nothing: each piece is checked against a
// city in which everything drawn before it already stands. Pure rules; not
// on the screen yet.
import { ORDER_SPECS, costOf, placeOrder, planAt, reachableRoads, spotAt, takenTiles } from './orders.js';

export const BLUEPRINT_LIMIT = 60;

// What stands only once, is a gift or is paid in parts is ordered by itself.
// Aqueducts too: their way depends on the water that flows already.
export const canDraw = (kind) => {
  const spec = ORDER_SPECS[kind];
  return Boolean(spec) && kind !== 'aqueduct' && !spec.once && !spec.single && !spec.gift && !spec.stages;
};

const keyOf = ([x, y]) => `${x},${y}`;
const beside = ([x, y]) => [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]];

// A copy to try things in, with money for all of it.
const paper = (city) => ({ ...city, denarii: Infinity, roads: [...city.roads], projects: [...city.projects] });
// Streets that are being laid count as laid.
const laid = (city) => {
  const sheet = paper(city);
  for (const project of city.projects) if (project.kind === 'road') layDown(sheet, project);
  return sheet;
};
function layDown(sheet, { kind, x, y, tiles, access }) {
  if (kind === 'road') sheet.roads.push(...tiles.map(([a, b]) => ({ x: a, y: b })));
  else sheet.projects.push({ kind, x, y, tiles, access, progress: 0, cost: 0 });
}

// One piece that was drawn, on this city: { plan } or { reason, tiles }.
function fit(city, { kind, x, y, tiles }) {
  if (kind !== 'road') {
    const { plan, ...refusal } = spotAt(city, kind, x, y);
    if (!plan) return refusal;
    const { rank, ...found } = plan;
    return { plan: { ...found, cost: costOf(kind) } };
  }
  const taken = takenTiles(city, 'aqueducts');
  if (tiles.some((tile) => taken.has(keyOf(tile)))) return { reason: 'taken', tiles };
  const roads = reachableRoads(city);
  const access = beside(tiles[0]).find((tile) => roads.has(keyOf(tile)));
  return access ? { plan: { kind, x, y, tiles, access, cost: costOf(kind, tiles.length) } } : { reason: 'road', tiles };
}

// Every piece with its plan, or why it no longer fits, in the order drawn:
// [{ piece, plan } or { piece, reason, tiles }].
export function readBlueprint(city, pieces) {
  const sheet = laid(city);
  return pieces.map((piece) => {
    const found = fit(sheet, piece);
    if (found.plan) layDown(sheet, found.plan);
    return { piece, ...found };
  });
}

// The player points at a tile. Returns { pieces, plan } with the new piece at
// the end, or { reason, tiles }.
export function draw(city, pieces, kind, x, y) {
  if (!canDraw(kind)) return { reason: 'notDrawn', tiles: [[x, y]] };
  if (pieces.length >= BLUEPRINT_LIMIT) return { reason: 'fullPaper', tiles: [[x, y]] };
  const sheet = laid(city);
  for (const { plan } of readBlueprint(city, pieces)) if (plan) layDown(sheet, plan);
  const { plan, ...refusal } = planAt(sheet, kind, x, y);
  if (!plan) return refusal;
  const piece = { kind, x: plan.x, y: plan.y, ...(kind === 'road' ? { tiles: plan.tiles.map((tile) => [...tile]) } : {}) };
  return { pieces: [...pieces, piece], plan };
}

// The piece on a tile, the last one drawn first; -1 when there is none.
export function pieceAt(city, pieces, x, y) {
  return readBlueprint(city, pieces).findLastIndex(({ plan, tiles }) => (plan?.tiles ?? tiles).some(([a, b]) => a === x && b === y));
}

// For the line above the map: how many, what they cost, how many of them the
// treasury can pay now in the order drawn, and how many no longer fit.
export function sumUp(city, pieces) {
  const read = readBlueprint(city, pieces);
  let left = city.denarii;
  let payable = 0;
  const plans = read.filter(({ plan }) => plan).map(({ plan }) => plan);
  for (const { cost } of plans) {
    if (cost > left) break;
    left -= cost;
    payable += 1;
  }
  return { count: pieces.length, cost: plans.reduce((sum, { cost }) => sum + cost, 0), payable, blocked: read.length - plans.length };
}

// Order it all, in the order drawn, until the money runs out. Changes the
// city. Returns { projects, left, waiting, dropped, stopped }: the sites that opened,
// the pieces still on paper, those that no longer fit with the reason, and
// 'noMoney' when that is why it ended. What waits for a street stays on
// paper until the street is there; call again when a street is finished.
export function orderBlueprint(city, pieces) {
  const projects = [];
  const left = [];
  const waiting = []; // left only because their street is not there yet
  const dropped = [];
  let stopped = null;
  for (const [index, piece] of pieces.entries()) {
    const now = fit(city, piece);
    if (now.plan) {
      const { project, reason } = placeOrder(city, now.plan);
      if (project) {
        projects.push(project);
        continue;
      }
      if (reason === 'noMoney') {
        stopped = reason;
        left.push(...pieces.slice(index));
        break;
      }
      dropped.push({ piece, reason });
      continue;
    }
    // With the streets that are on their way, drawn or being laid?
    const later = now.reason === 'road' && fit(withStreets(city, left), piece).plan;
    if (later) { left.push(piece); waiting.push(piece); }
    else dropped.push({ piece, reason: now.reason });
  }
  return { projects, left, waiting, dropped, stopped };
}
function withStreets(city, waiting) {
  const sheet = laid(city);
  for (const piece of waiting) {
    if (piece.kind !== 'road') continue;
    const { plan } = fit(sheet, piece);
    if (plan) layDown(sheet, plan);
  }
  return sheet;
}

// --- For the save

const isTile = (tile) => Array.isArray(tile) && tile.length === 2 && tile.every(Number.isInteger);
export const isBlueprint = (pieces) => Array.isArray(pieces) && pieces.length <= BLUEPRINT_LIMIT
  && pieces.every((piece) => piece && canDraw(piece.kind) && Number.isInteger(piece.x) && Number.isInteger(piece.y)
    && (piece.kind === 'road' ? Array.isArray(piece.tiles) && piece.tiles.length > 0 && piece.tiles.every(isTile) : piece.tiles === undefined));
// What still fits when a city is opened.
export const keepFitting = (city, pieces) => readBlueprint(city, pieces).filter(({ plan }) => plan).map(({ piece }) => piece);

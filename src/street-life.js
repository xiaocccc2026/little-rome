// Who walks where (#18). Routes are corners in city coordinates; every
// leg follows the road network, and the last corner leads back to the
// first. Pure data, so the tests can check every step is on a road.
export const STROLLERS = [
  { look: 'man-red', route: [[5, 2], [5, 6], [2, 6], [5, 6]] },
  { look: 'woman-teal', route: [[5, 6], [14, 6]] },
  { look: 'child-orange', route: [[9, 5], [9, 8], [9, 5], [9, 6]] },
  { look: 'woman-violet', route: [[5, 8], [5, 2]] },
  { look: 'elder-man', route: [[8, 4], [9, 4], [9, 8], [9, 4]] },
  { look: 'woman-white', route: [[5, 9], [10, 9]] },
  { look: 'man-white', route: [[2, 6], [13, 6]] },
  { look: 'child-green', route: [[9, 8], [9, 6], [5, 6], [5, 3], [5, 6], [9, 6]] },
  { look: 'man-blue', route: [[5, 2], [5, 9], [10, 9], [5, 9]] },
  { look: 'elder-woman', route: [[8, 4], [9, 4], [9, 6], [5, 6], [9, 6], [9, 4]] },
  { look: 'man-yellow', route: [[10, 9], [5, 9], [5, 6], [9, 6], [9, 9]] },
  { look: 'woman-teal', route: [[3, 6], [5, 6], [5, 9], [9, 9], [9, 6]] }
];

// Carts go out loaded along `out` and come back empty the same way:
// pottery from the workshop to the warehouse, wheat from the farm
// through the east gate to the granary, wine from the vineyard side and
// marble from the lane by the south gate to the warehouse (#42).
export const CARTS = [
  { look: 'cart-amphora', good: 'pottery', out: [[17, 6], [9, 6], [9, 9], [5, 9]] },
  { look: 'cart-grain', good: 'wheat', out: [[19, 3], [19, 6], [5, 6], [5, 2]] },
  { look: 'cart-wine', good: 'wine', out: [[-2, 6], [5, 6], [5, 9]] },
  { look: 'cart-marble', good: 'marble', out: [[10, 9], [5, 9]] }
];

export function cartRoute({ out }) {
  return [...out, ...out.slice(1, -1).reverse()];
}

// `target` is the index of the corner the cart is heading for. With
// nothing to fetch the cart makes the trip empty (cartHasLoad, harbour.js).
export function cartLook({ look, out }, target, hasLoad = true) {
  return hasLoad && target >= 1 && target < out.length ? look : 'cart-empty';
}

// Every tile a closed route passes, corner to corner. Throws on a leg
// that would cut diagonally across the blocks.
export function routeTiles(route) {
  const tiles = [];
  route.forEach(([x, y], index) => {
    const [toX, toY] = route[(index + 1) % route.length];
    if (x !== toX && y !== toY) throw new Error(`diagonal leg ${x},${y} -> ${toX},${toY}`);
    const steps = Math.abs(toX - x) + Math.abs(toY - y);
    for (let i = 0; i < steps; i += 1) {
      tiles.push([x + Math.sign(toX - x) * i, y + Math.sign(toY - y) * i]);
    }
  });
  return tiles;
}

// The starting temple and theater send their recruiters the same way for
// ever: every tile of the round trip.
export const RECRUITER_ROUTES = {
  temple: [[5,2],[5,3],[5,4],[5,5],[5,6],[4,6],[3,6],[2,6],[3,6],[4,6],[5,6],[6,6],[7,6],[8,6],[9,6],[9,5],[9,4],[8,4],[9,4],[9,5],[9,6],[8,6],[7,6],[6,6],[5,6],[5,5],[5,4],[5,3],[5,2]],
  theater: [[-2,6],[-1,6],[0,6],[1,6],[2,6],[3,6],[4,6],[5,6],[6,6],[7,6],[8,6],[9,6],[9,7],[9,8],[9,7],[9,6],[8,6],[7,6],[6,6],[5,6],[4,6],[3,6],[2,6],[1,6],[0,6],[-1,6]]
};

// Roads that must stay, because somebody walks them for ever (#41).
export const FIXED_ROUTE_TILES = new Set([
  ...STROLLERS.flatMap(({ route }) => routeTiles(route)),
  ...CARTS.flatMap((cart) => routeTiles(cartRoute(cart))),
  ...Object.values(RECRUITER_ROUTES).flat()
].map(([x, y]) => `${x},${y}`));

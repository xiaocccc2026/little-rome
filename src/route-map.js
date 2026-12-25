// The little map over the neighbours on the trade sheet (#106): the city in
// the middle, the river, and a road to each town: dotted until it is open,
// brown while carts use it, white once it is paved. The rows below say the
// same in words, so readers of the page aloud skip it.
const SVG = 'http://www.w3.org/2000/svg';
const [WIDTH, HEIGHT] = [320, 132];
const CITY = [152, 62];
const TOWNS = { grain: { at: [44, 34], bend: 34 }, hills: { at: [270, 30], bend: 30 }, quarry: { at: [262, 100], bend: 100 } };
const INK = '#2a1c22';

export function createRouteMap({ parent, t }) {
  const add = (tag, attributes, into) => {
    const made = document.createElementNS(SVG, tag);
    for (const [name, value] of Object.entries(attributes)) made.setAttribute(name, value);
    into.append(made);
    return made;
  };
  const box = (x, y, width, height, fill, into) => add('rect', { x, y, width, height, fill }, into);
  const map = add('svg', { class: 'route-map', viewBox: `0 0 ${WIDTH} ${HEIGHT}`, 'aria-hidden': 'true', 'shape-rendering': 'crispEdges' }, parent);
  box(0, 0, WIDTH, HEIGHT, '#7f9f4a', map);
  for (const [x, y] of [[20, 70], [96, 18], [206, 14], [300, 62], [214, 118], [110, 30], [290, 120]]) box(x, y, 6, 4, '#5c8a3a', map);
  add('polyline', { points: '0,104 60,104 60,96 128,96 128,112 196,112 196,132', fill: 'none', stroke: '#3f7c9c', 'stroke-width': 12 }, map);

  const roads = Object.fromEntries(Object.entries(TOWNS).map(([id, { at: [x], bend }]) => {
    const points = `${CITY[0]},${CITY[1]} ${x > CITY[0] ? 206 : 100},${CITY[1]} ${x > CITY[0] ? 206 : 100},${bend} ${x},${bend}`;
    return [id, { edge: add('polyline', { points, fill: 'none' }, map), top: add('polyline', { points, fill: 'none' }, map) }];
  }));
  const house = (x, y, wall, roof) => {
    box(x - 1, y - 1, 12, 12, INK, map);
    box(x, y, 10, 4, roof, map);
    box(x, y + 4, 10, 6, wall, map);
  };
  // Fields, a hill and a cut in the rock say what each town lives by.
  for (let row = 0; row < 3; row += 1) box(20, 24 + row * 7, 16, 4, '#ecc049', map);
  add('path', { d: 'M284 40 l14 -22 14 22 z', fill: '#84644f', stroke: INK, 'stroke-width': 2 }, map);
  box(276, 88, 26, 16, INK, map);
  box(278, 90, 22, 12, '#dcd8d0', map);
  box(278, 96, 10, 6, '#a8a29a', map);
  for (const { at: [x, y] } of Object.values(TOWNS)) {
    house(x - 12, y - 6, '#f6e8c6', '#c8553d');
    house(x + 1, y - 3, '#dfc495', '#c8553d');
  }
  box(CITY[0] - 23, CITY[1] - 15, 46, 30, INK, map);
  box(CITY[0] - 21, CITY[1] - 13, 42, 26, '#dcd8d0', map);
  box(CITY[0] - 17, CITY[1] - 9, 34, 18, '#7f9f4a', map);
  house(CITY[0] - 14, CITY[1] - 6, '#f6e8c6', '#c8553d');
  house(CITY[0] + 3, CITY[1] - 4, '#f6e8c6', '#a52a38');

  const names = Object.entries(TOWNS).map(([id, { at: [x, y] }]) => [`town_${id}`, add('text', { x, y: y + 22 }, map)]);
  names.push(['mapCity', add('text', { x: CITY[0], y: CITY[1] + 28 }, map)]);

  return {
    render(towns) {
      for (const [key, text] of names) text.textContent = t(key);
      for (const [id, { edge, top }] of Object.entries(roads)) {
        const { open, on, paved } = towns[id];
        edge.setAttribute('stroke', open ? INK : 'none');
        edge.setAttribute('stroke-width', paved ? 10 : 8);
        top.setAttribute('stroke', !open ? INK : paved ? '#f6e8c6' : '#dfc495');
        top.setAttribute('stroke-width', !open ? 2 : paved ? 6 : 4);
        top.setAttribute('stroke-dasharray', open && on ? 'none' : '4 4');
      }
    }
  };
}

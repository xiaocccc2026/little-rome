// The blueprint on the map (#156): what was drawn, see-through and blue,
// fainter once planning is done so it never hides the city or a tap.
// The rules are src/blueprint.js; `projectImages` is the scene's own way
// of picturing a plan, so a drawn house looks like the house it will be.
// `update` is called when something changed, never once a frame:
// reading the blueprint checks every piece against the city again.
import { readBlueprint } from './blueprint.js';

const BLUE = 0x3a7bd5;

export function createBlueprintView({ city, projectImages, placeArt, markDepth }) {
  let images = [];
  let shown = ''; // what the pictures on the map are of

  function clear() {
    images.forEach((image) => image.destroy());
    images = [];
    shown = '';
  }

  // `planning`: still drawing (stronger), or left on the ground (fainter).
  // `picked`: the piece the player tapped, or -1.
  function update(planning, picked = -1, force = false) {
    const pieces = city.blueprint ?? [];
    // The city under the paper counts too: a finished street or a new
    // building can make a piece fit, or stop it fitting.
    const signature = JSON.stringify([pieces, planning, picked,
      city.roads.length, city.residences.length, city.buildings.length, city.projects.length]);
    if (!force && signature === shown) return;
    clear();
    shown = signature;
    if (!pieces.length) return;
    const alpha = planning ? 0.45 : 0.28;
    readBlueprint(city, pieces).forEach(({ plan, tiles }, index) => {
      const mine = index === picked;
      if (!plan) {
        // It no longer fits: red marks where it was drawn.
        for (const [x, y] of tiles ?? []) {
          images.push(placeArt('mark-no', x, y).setAlpha(alpha).setDepth(markDepth));
        }
        return;
      }
      // A blue diamond on every tile it will stand on, so the paper
      // reads as a plan even where the picture is pale.
      for (const [x, y] of plan.tiles) {
        images.push(placeArt('mark-ok', x, y).setAlpha(planning ? 0.35 : 0.22).setTint(0x2f6fb4).setDepth(markDepth - 2));
      }
      for (const image of projectImages(plan)) {
        image.setAlpha(mine ? 0.8 : alpha).setTint(BLUE);
        if (plan.kind === 'road') image.setDepth(-0.35); // over the ground, under the roofs
        images.push(image);
      }
      if (mine) {
        for (const [x, y] of plan.tiles) {
          images.push(placeArt('mark-ok', x, y).setAlpha(0.9).setDepth(markDepth));
        }
      }
    });
  }

  return { update, clear };
}

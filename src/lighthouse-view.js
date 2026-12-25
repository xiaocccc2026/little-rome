// The fire on the lighthouse (#173): burning from dusk to dawn, with a glow
// above the dark layer of the night. `cityIso` belongs to main.js. The numbers
// are from docs/art/pixel-sample/monuments/monuments.json.
import { pictureUrl } from './picture-url.js';

const FIRE = { width: 9, height: 9, up: 107 }; // pixels above the lower corner of the plot
const LIT = { anchor: [46, 133] }; // the lit windows, same anchor as the tower
const HALO = { size: 72, up: 111 };
const DUSK = 0.15;

export function loadLighthouse(load) {
  load.spritesheet('lighthouse-fire', pictureUrl('assets/effects/lighthouse-fire.png'), { frameWidth: FIRE.width, frameHeight: FIRE.height });
  load.image('lighthouse-halo', pictureUrl('assets/effects/lighthouse-halo.png'));
  load.image('lit-lighthouse', pictureUrl('assets/sky/lit-lighthouse.png'));
}

export function createLighthouseView({ scene, city, cityIso, depth, calm }) {
  let shown = null; // { item, at, fire, halo }
  const clear = () => {
    shown?.fire.destroy();
    shown?.halo.destroy();
    shown?.lit.destroy();
    shown = null;
  };
  return {
    update(time, darkness) {
      const item = city.buildings.find(({ kind }) => kind === 'lighthouse');
      const at = item && `${item.x},${item.y}`; // it can be moved
      if (shown && (shown.item !== item || shown.at !== at)) clear();
      if (!item || !scene.textures.exists('lighthouse-fire') || !scene.textures.exists('lighthouse-halo') || !scene.textures.exists('lit-lighthouse')) return;
      if (!shown) {
        const { x, y } = cityIso(item.x, item.y);
        const foot = y + 12;
        shown = {
          item, at,
          halo: scene.add.image(x - HALO.size / 2, foot - HALO.up - HALO.size / 2, 'lighthouse-halo').setOrigin(0, 0).setDepth(depth),
          lit: scene.add.image(x - LIT.anchor[0], foot - LIT.anchor[1], 'lit-lighthouse').setOrigin(0, 0).setDepth(depth),
          fire: scene.add.sprite(x - Math.floor(FIRE.width / 2), foot - FIRE.up - FIRE.height, 'lighthouse-fire', 0).setOrigin(0, 0).setDepth(depth + 1)
        };
      }
      const on = darkness > DUSK;
      shown.fire.setVisible(on);
      shown.halo.setVisible(on);
      shown.lit.setVisible(on);
      if (!on) return;
      if (!calm) shown.fire.setFrame(Math.floor(time / 170) % 4);
      shown.halo.setAlpha(Math.min(1, darkness) * (calm || Math.floor(time / 340) % 2 ? 0.8 : 0.7));
    }
  };
}

// The row of kinds built last, on top of the orders (#157). The rules are in
// src/recent.js; `kinds()` says what to show, `onPick(kind)` starts the order,
// and holding a button down pins it (or unpins it) through `onPin(kind)`.
const HOLD_MS = 500;

export function createRecentView({ row, heading, t, fill, kinds, pinned, headingKey, costOf, onPick, onPin }) {
  let shown = '';
  return {
    render(anew = false) {
      const list = kinds();
      const pins = pinned();
      const key = `${headingKey()}:${list.join()}:${pins.join()}`;
      if (!anew && shown === key) return;
      shown = key;
      heading.textContent = t(headingKey());
      heading.hidden = row.hidden = !list.length;
      row.setAttribute('aria-label', t(headingKey()));
      row.replaceChildren(...list.map((kind) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.recent = kind;
        const isPinned = pins.includes(kind);
        button.classList.toggle('pinned', isPinned);
        button.setAttribute('aria-pressed', String(isPinned));
        button.title = t(isPinned ? 'unpinHint' : 'pinHint');
        if (isPinned) {
          const mark = document.createElement('span');
          mark.className = 'pin-mark';
          mark.setAttribute('aria-hidden', 'true');
          mark.textContent = '📌';
          button.append(mark);
        }
        button.append(t(`label_${kind}`));
        // A road or an aqueduct costs by the tile: the preview says how much.
        if (costOf(kind)) {
          const price = document.createElement('small');
          price.textContent = fill('cost', { cost: costOf(kind) });
          button.append(price);
        }
        let timer = null;
        let held = false;
        const stop = () => { clearTimeout(timer); timer = null; };
        button.addEventListener('pointerdown', () => {
          held = false;
          stop();
          timer = setTimeout(() => { held = true; onPin(kind); }, HOLD_MS);
        });
        for (const event of ['pointerup', 'pointerleave', 'pointercancel']) {
          button.addEventListener(event, stop);
        }
        button.addEventListener('contextmenu', (event) => event.preventDefault());
        button.addEventListener('click', () => { if (!held) onPick(kind); held = false; });
        return button;
      }));
    }
  };
}

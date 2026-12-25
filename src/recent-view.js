// The row of kinds built last, on top of the orders (#157). The rules are in
// src/recent.js; `kinds()` says what to show, `onPick(kind)` starts the order.
export function createRecentView({ row, heading, t, fill, kinds, headingKey, costOf, onPick }) {
  let shown = '';
  return {
    render(anew = false) {
      const list = kinds();
      const key = `${headingKey()}:${list.join()}`;
      if (!anew && shown === key) return;
      shown = key;
      heading.textContent = t(headingKey());
      heading.hidden = row.hidden = !list.length;
      row.setAttribute('aria-label', t(headingKey()));
      row.replaceChildren(...list.map((kind) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.recent = kind;
        button.append(t(`label_${kind}`));
        // A road or an aqueduct costs by the tile: the preview says how much.
        if (costOf(kind)) {
          const price = document.createElement('small');
          price.textContent = fill('cost', { cost: costOf(kind) });
          button.append(price);
        }
        button.addEventListener('click', () => onPick(kind));
        return button;
      }));
    }
  };
}

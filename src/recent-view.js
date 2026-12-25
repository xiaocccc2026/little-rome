// The row of kinds built last, on top of the orders (#157). The rules are in
// src/recent.js; `kinds()` says what to show, `onPick(kind)` starts the order.
export function createRecentView({ row, heading, t, fill, kinds, costOf, onPick }) {
  let shown = '';
  return {
    render(anew = false) {
      const list = kinds();
      if (!anew && shown === list.join()) return;
      shown = list.join();
      heading.textContent = t('recentBuilt');
      heading.hidden = row.hidden = !list.length;
      row.setAttribute('aria-label', t('recentBuilt'));
      row.replaceChildren(...list.map((kind) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.recent = kind;
        const price = document.createElement('small');
        price.textContent = fill('cost', { cost: costOf(kind) });
        button.append(t(`label_${kind}`), price);
        button.addEventListener('click', () => onPick(kind));
        return button;
      }));
    }
  };
}

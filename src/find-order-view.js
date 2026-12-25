// The search box on top of the orders (#157). The rules are in
// src/find-order.js; `lineOf(kind)` says the price (and whether the city
// can pay), `onPick(kind)` starts the order.
import { findOrders } from './find-order.js';

export function createFindOrderView({ input, results, t, fill, kinds, translations, lineOf, onPick }) {
  let composing = false;
  let shown = []; // the kinds on show, best first
  let picked = 0; // which of them Enter takes

  function render() {
    const { found, near } = findOrders(input.value, kinds(), translations);
    shown = found.length ? found : near;
    picked = Math.min(picked, Math.max(0, shown.length - 1));
    results.hidden = !input.value.trim();
    const rows = shown.map((kind, at) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.find = kind;
      button.setAttribute('role', 'option');
      button.setAttribute('aria-selected', String(at === picked));
      const { text, short } = lineOf(kind);
      button.classList.toggle('cant', short > 0);
      button.append(t(`label_${kind}`));
      const price = document.createElement('small');
      price.textContent = short > 0 ? `${text} · ${fill('findShort', { left: short })}` : text;
      button.append(price);
      button.addEventListener('click', () => onPick(kind));
      return button;
    });
    if (near.length) {
      const note = document.createElement('p');
      note.className = 'find-none';
      note.textContent = t('findNone');
      rows.unshift(note);
    }
    results.replaceChildren(...rows);
  }

  input.addEventListener('compositionstart', () => { composing = true; });
  input.addEventListener('compositionend', () => { composing = false; picked = 0; render(); });
  input.addEventListener('input', () => { if (!composing) { picked = 0; render(); } });
  input.addEventListener('keydown', (event) => {
    if (composing || event.isComposing) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (!shown.length) return;
      event.preventDefault();
      picked = (picked + (event.key === 'ArrowDown' ? 1 : -1) + shown.length) % shown.length;
      render();
    } else if (event.key === 'Enter' && shown.length) {
      event.preventDefault();
      onPick(shown[picked]);
    }
  });

  return {
    render,
    // Words changed, or the purse did: the placeholder and prices follow.
    refresh() {
      input.placeholder = t('findOrder');
      input.setAttribute('aria-label', t('findOrder'));
      if (input.value.trim()) render();
    },
    focus() { input.focus(); input.select(); }
  };
}

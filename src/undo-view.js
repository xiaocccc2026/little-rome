// The button that takes the last order back (#129), and ctrl+z for it. The
// rules are in src/undo.js; `onUndone` redraws the city.
export function createUndoView({ button, undo, t, fill, nameOf, say, onUndone }) {
  // The keys do what the button does, so only while it can be pressed.
  const isShown = () => button.getClientRects().length > 0 && getComputedStyle(button).visibility !== 'hidden';
  const isTyping = ({ target }) => Boolean(target?.closest?.('input, textarea, [contenteditable]'));

  function render() {
    button.hidden = !undo.available();
    button.title = t('undo');
    button.setAttribute('aria-label', t('undo'));
  }
  function press() {
    const done = undo.undo();
    if (!done) say('undoNothing');
    else if (done.reason) say(`undoNot_${done.reason}`, done.params);
    else {
      onUndone(done);
      const { things, count, marble } = done.params;
      const key = { order: count > 1 ? 'undoneOrders' : marble ? 'undoneOrderMarble' : 'undoneOrder', move: 'undoneMove', demolish: count > 1 ? 'undoneDemolishMany' : 'undoneDemolish' }[done.kind];
      say(key, { ...done.params, thing: nameOf(things[0]) });
    }
    render();
  }

  button.addEventListener('click', press);
  document.addEventListener('keydown', (event) => {
    if (!(event.ctrlKey || event.metaKey) || event.shiftKey || event.altKey || event.key.toLowerCase() !== 'z') return;
    if (isTyping(event) || !isShown() || document.querySelector('[aria-modal="true"]:not([hidden])')) return;
    event.preventDefault();
    press();
  });
  return { render };
}

// The settings page (#68). Its buttons stand in index.html and keep their
// own wiring; this opens and closes the page and gives it its words.
export function createSettingsSheet({ sheet, button, t, onOpen, onReplay }) {
  const find = (id) => sheet.querySelector(`#${id}`);
  const closeButton = find('settings-close');
  const replayButton = find('tutorial-replay');

  function render() {
    const name = t('settings');
    find('settings-title').textContent = name;
    button.setAttribute('aria-label', name);
    button.title = name;
    closeButton.setAttribute('aria-label', t('settingsClose'));
    find('settings-look-heading').textContent = t('settingsLook');
    find('settings-game-heading').textContent = t('settingsGame');
    replayButton.textContent = t('tutorialReplay');
  }
  function show(open) {
    sheet.hidden = !open;
    button.setAttribute('aria-expanded', String(open));
  }
  function close() {
    show(false);
  }
  function open() {
    onOpen();
    show(true);
    closeButton.focus();
  }
  button.addEventListener('click', () => (sheet.hidden ? open() : close()));
  closeButton.addEventListener('click', () => {
    close();
    button.focus();
  });
  replayButton.addEventListener('click', () => {
    close();
    onReplay();
  });
  return { open, close, render };
}

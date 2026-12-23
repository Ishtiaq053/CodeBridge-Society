/** Fills every [data-theme-menu] element with a button and a list of themes. */
const OPTIONS = [['day', 'Day'], ['dusk', 'Dusk'], ['night', 'Night'], ['auto', 'Match device']];

document.querySelectorAll('[data-theme-menu]').forEach(host => {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'iconbtn theme-button';
  button.setAttribute('aria-label', 'Choose theme');
  button.setAttribute('aria-expanded', 'false');
  button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
  const list = document.createElement('div');
  list.className = 'theme-list';
  list.hidden = true;
  const choices = OPTIONS.map(([value, label]) => {
    const choice = document.createElement('button');
    choice.type = 'button';
    choice.dataset.value = value;
    const swatch = document.createElement('span');
    swatch.className = `swatch ${value}`;
    choice.append(swatch, label);
    choice.addEventListener('click', () => { window.CodeBridgeTheme.set(value); mark(); });
    return choice;
  });
  list.append(...choices);
  host.append(button, list);

  function mark() { choices.forEach(choice => choice.setAttribute('aria-pressed', String(choice.dataset.value === window.CodeBridgeTheme.get()))); }
  function toggle(open) { list.hidden = !open; button.setAttribute('aria-expanded', String(open)); }
  button.addEventListener('click', () => toggle(list.hidden));
  document.addEventListener('click', event => { if (!host.contains(event.target)) toggle(false); });
  host.addEventListener('keydown', event => { if (event.key === 'Escape' && !list.hidden) { toggle(false); button.focus(); } });
  mark();
});

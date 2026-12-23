/** Fills every [data-theme-menu] element with a button and a list of themes. */
const OPTIONS = [['day', 'Day'], ['dusk', 'Dusk'], ['night', 'Night'], ['auto', 'Match device']];
const ICONS = {
  day: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  dusk: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 10V4M5.6 10.6 7 12M18.4 10.6 17 12M3 16h18M6 20h12M8 16a4 4 0 0 1 8 0"/></svg>',
  night: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/></svg>'
};

const systemScheme = window.matchMedia('(prefers-color-scheme: dark)');

document.querySelectorAll('[data-theme-menu]').forEach(host => {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'iconbtn theme-button';
  button.setAttribute('aria-label', 'Choose theme');
  button.setAttribute('aria-expanded', 'false');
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
    choice.addEventListener('click', () => {
      window.CodeBridgeTheme.set(value);
      mark();
      toggle(false);
    });
    return choice;
  });
  list.append(...choices);
  host.append(button, list);

  function currentResolved() {
    if (window.CodeBridgeTheme && typeof window.CodeBridgeTheme.resolved === 'function') {
      return window.CodeBridgeTheme.resolved();
    }
    return document.documentElement.getAttribute('data-theme') || 'day';
  }

  function syncIcon() {
    const resolved = currentResolved();
    button.innerHTML = ICONS[resolved] || ICONS.day;
    const selected = window.CodeBridgeTheme ? window.CodeBridgeTheme.get() : 'auto';
    const label = OPTIONS.find(([v]) => v === selected)?.[1] || 'Match device';
    button.setAttribute('aria-label', `Theme: ${label}. Click to change theme`);
  }

  function mark() {
    choices.forEach(choice => choice.setAttribute('aria-pressed', String(choice.dataset.value === window.CodeBridgeTheme.get())));
    syncIcon();
  }
  function toggle(open) { list.hidden = !open; button.setAttribute('aria-expanded', String(open)); }
  button.addEventListener('click', () => toggle(list.hidden));
  document.addEventListener('click', event => { if (!host.contains(event.target)) toggle(false); });
  host.addEventListener('keydown', event => { if (event.key === 'Escape' && !list.hidden) { toggle(false); button.focus(); } });
  systemScheme.addEventListener('change', syncIcon);
  mark();
});

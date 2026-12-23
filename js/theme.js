/* Loaded in <head> before anything is painted, so the page never flashes the wrong theme. */
(function () {
  var KEY = 'cb-theme';
  var THEMES = ['day', 'dusk', 'night'];
  var LEGACY = { light: 'day', dark: 'night' };
  var system = window.matchMedia('(prefers-color-scheme: dark)');
  var root = document.documentElement;
  var choice = 'auto';
  try {
    var saved = localStorage.getItem(KEY);
    saved = LEGACY[saved] || saved;
    if (THEMES.indexOf(saved) !== -1) choice = saved;
  } catch (_) { /* Storage is blocked: follow the device. */ }

  function resolve() {
    return choice === 'auto' ? (system.matches ? 'night' : 'day') : choice;
  }
  function apply() {
    root.setAttribute('data-theme', resolve());
  }
  system.addEventListener('change', apply);
  apply();

  window.CodeBridgeTheme = {
    get: function () { return choice; },
    resolved: resolve,
    set: function (next) {
      choice = THEMES.indexOf(next) === -1 ? 'auto' : next;
      try { if (choice === 'auto') localStorage.removeItem(KEY); else localStorage.setItem(KEY, choice); } catch (_) { /* Lasts for this visit only. */ }
      root.classList.add('theme-shift');
      apply();
      window.setTimeout(function () { root.classList.remove('theme-shift'); }, 260);
    }
  };
})();

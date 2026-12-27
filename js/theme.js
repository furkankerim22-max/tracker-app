// Runs before anything is drawn, so the app never flashes the wrong colours.
(function () {
  const dark = matchMedia('(prefers-color-scheme: dark)');
  window.applyTheme = function () {
    let mode = 'auto'; try { mode = localStorage.getItem('look') || 'auto'; } catch (e) {}
    const d = mode === 'dark' || (mode === 'auto' && dark.matches);
    document.documentElement.dataset.theme = d ? 'dark' : 'light';
    document.querySelector('meta[name="theme-color"]').content = d ? '#0e0f11' : '#f1eee8';
  };
  applyTheme(); dark.addEventListener('change', applyTheme);
})();

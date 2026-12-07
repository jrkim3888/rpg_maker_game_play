(() => {
  if (window.parent === window || new URLSearchParams(location.search).get('source') === 'local') return;

  window.requestGameTurbo = () => {
    if (typeof FS !== 'undefined' && FS.analyzePath('/web-turbo.state').exists) {
      FS.writeFile('/web-turbo.request', '');
    }
  };
  setInterval(() => {
    if (typeof FS === 'undefined' || !FS.analyzePath('/web-turbo.state').exists) return;
    const state = FS.readFile('/web-turbo.state', { encoding: 'utf8' });
    window.parent.setLibraryTurboState?.(window, state);
  }, 200);
})();

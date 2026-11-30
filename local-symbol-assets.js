(() => {
  'use strict';

  const localHosts = ['127.0.0.1', 'localhost', '[::1]'];
  if (!localHosts.includes(location.hostname)) return;

  function loadLocalLibrary() {
    const catalog = document.createElement('script');
    catalog.src = './private-symbols/catalog.js';
    catalog.onload = () => {
      if (!Array.isArray(window.ChartAssets) || !window.ChartAssets.length) return;
      document.dispatchEvent(new Event('reference-assets-ready'));
      const library = document.createElement('script');
      library.src = './symbol-library.js';
      document.head.append(library);
    };
    document.head.append(catalog);
  }

  document.addEventListener('DOMContentLoaded', loadLocalLibrary, { once: true });
})();

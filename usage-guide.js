(() => {
  'use strict';

  const guide = document.querySelector('#usage-guide');
  const summary = guide.querySelector('summary');
  const fragment = '#' + guide.id;

  function openFromFragment() {
    if (location.hash === fragment) guide.open = true;
  }

  document.querySelector('#usage-guide-link').addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    guide.open = true;
    if (location.hash !== fragment) history.pushState(null, '', fragment);
    guide.scrollIntoView({block: 'start'});
    summary.focus({preventScroll: true});
  });
  window.addEventListener('hashchange', openFromFragment);
  openFromFragment();
})();

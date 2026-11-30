(() => {
  'use strict';

  const storageKey = 'written-chart-theme';
  const system = window.matchMedia('(prefers-color-scheme: dark)');
  let preference = null;
  let toggle = null;

  try {
    const saved = localStorage.getItem(storageKey);
    if (saved === 'light' || saved === 'dark') preference = saved;
  } catch {
    // 저장소가 제한된 브라우저의 임시 테마 사용
  }

  function apply() {
    const theme = preference || (system.matches ? 'dark' : 'light');
    document.documentElement.dataset.theme = theme;
    toggle?.setAttribute('aria-pressed', String(theme === 'dark'));
  }

  apply();
  system.addEventListener('change', apply);
  document.addEventListener('DOMContentLoaded', () => {
    toggle = document.querySelector('#theme-toggle');
    apply();
    toggle.addEventListener('click', () => {
      preference = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      try {
        localStorage.setItem(storageKey, preference);
      } catch {
        // 현재 탭에 테마 적용
      }
      apply();
    });
  });
})();

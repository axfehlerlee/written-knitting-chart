(() => {
  'use strict';

  // 차트 코드와 원본 대바늘 기호의 대응. 코수나 방향을 짐작하는 대체 기호 없음.
  const recommended = Object.freeze({
    knit: '대바늘/[1코] 겉뜨기',
    purl: '대바늘/[1코] 안뜨기',
    m1lk: '대바늘/[1코] ML',
    m1rk: '대바늘/[1코] MR',
    m1lp: '대바늘/[1코] M1LP',
    m1rp: '대바늘/[1코] M1RP',
    k2tog: '대바늘/[1코] k2tog',
    skp: '대바늘/[1코] ssk',
    cdd: '대바늘/[1코] 중심3코 모아뜨기',
    pfb: '대바늘/[1코] kfb&pfb',
    ktbl: '대바늘/[1코] 꼬아뜨기',
    C2F: '대바늘/[2코] 일본식)오른코 교차뜨기',
    C2B: '대바늘/[2코] 일본식)왼코 위 교차뜨기',
    C4F: '대바늘/[4코] 일본식)오른코 2코 교차뜨기',
    C4B: '대바늘/[4코] 일본식)왼코 2코 교차뜨기',
  });

  function lookup(code, entries) {
    if (typeof code !== 'string' || !Object.hasOwn(recommended, code) || !Array.isArray(entries)) return null;
    const id = recommended[code];
    const filename = './private-symbols/' + id + '.svg';
    return entries.find(entry => {
      if (typeof entry?.id !== 'string' || entry.id.normalize('NFC') !== id || typeof entry.path !== 'string') return false;
      try { return decodeURIComponent(entry.path).normalize('NFC') === filename; }
      catch { return false; }
    }) ?? null;
  }

  const api = { recommended, lookup };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else window.ReferenceGlyphs = api;
})();

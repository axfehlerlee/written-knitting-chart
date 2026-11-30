(() => {
  'use strict';

  // 차트 코드와 대바늘 SVG 기호의 대응.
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

  function validAssetPath(path, craft) {
    if ((craft !== 'knit' && craft !== 'crochet') || typeof path !== 'string') return false;
    const directory = './symbol-assets/' + craft + '/';
    if (!path.startsWith(directory) || !path.endsWith('.svg') || /%2f|%5c/i.test(path)) return false;
    try {
      const file = decodeURIComponent(path.slice(directory.length));
      return !/[\\?#\u0000-\u001f]/u.test(file)
        && file.split('/').every(part => part && part !== '.' && part !== '..');
    } catch {
      return false;
    }
  }

  function lookup(code, entries) {
    if (typeof code !== 'string' || !Object.hasOwn(recommended, code) || !Array.isArray(entries)) return null;
    const id = recommended[code];
    return entries.find(entry => entry?.craft === 'knit' && typeof entry.id === 'string'
      && entry.id.normalize('NFC') === id && validAssetPath(entry.path, entry.craft)) ?? null;
  }

  const api = { recommended, lookup, validAssetPath };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else window.ReferenceGlyphs = api;
})();

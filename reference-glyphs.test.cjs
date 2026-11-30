const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { lookup, recommended, validAssetPath } = require('./reference-glyphs.js');
const catalog = require('./symbol-assets/catalog.js');
const symbols = require('./symbols.js');
const cable = require('./written-cable.js');

function entry(id) {
  return { id, path: './symbol-assets/knit/' + id.split('/')[1] + '.svg', name: id.split('/')[1], craft: 'knit', group: '' };
}

test('기본 기호 목록의 SVG 파일과 제작자 표기', () => {
  assert.deepEqual(new Set(catalog.map(glyph => glyph.craft)), new Set(['knit', 'crochet']));
  assert.equal(new Set(catalog.map(glyph => glyph.id)).size, catalog.length);
  assert.equal(new Set(catalog.map(glyph => glyph.path)).size, catalog.length);

  for (const glyph of catalog) {
    assert.ok(validAssetPath(glyph.path, glyph.craft), glyph.id);
    const file = decodeURIComponent(glyph.path);
    assert.equal(file, file.normalize('NFC'));
    const svg = fs.readFileSync(path.resolve(__dirname, file), 'utf8');
    const title = glyph.name.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
    assert.ok(svg.includes('<title id="symbol-title">' + title + '</title>'), glyph.id);
    assert.ok(svg.includes('<dc:creator>axfehlerlee</dc:creator>'), glyph.id);
  }

  for (const code of Object.keys(recommended)) {
    assert.ok(lookup(code, catalog), code);
  }
});

test('대응이 명확한 차트 기호와 방향별 SVG 기호 ID', () => {
  for (const [code, id] of Object.entries(recommended)) {
    const glyph = entry(id);
    assert.equal(lookup(code, [glyph]), glyph);
    const width = id.match(/\[(\d+)코\]/)?.[1];
    assert.ok(width);
    if (code.startsWith('C')) assert.equal(cable.parse(code).width, Number(width));
    else assert.ok(Object.hasOwn(symbols, code));
  }
  assert.equal(recommended.knit, '대바늘/[1코] 겉뜨기');
  assert.equal(recommended.purl, '대바늘/[1코] 안뜨기');
  assert.equal(recommended.k2tog, '대바늘/[1코] k2tog');
  assert.equal(recommended.skp, '대바늘/[1코] ssk');
  assert.match(recommended.C2F, /오른코/);
  assert.match(recommended.C4F, /오른코/);
  assert.match(recommended.C2B, /왼코/);
  assert.match(recommended.C4B, /왼코/);
});

test('한글 ID 정규화와 공개 SVG 경로 검증', () => {
  const glyph = entry(recommended.pfb);
  const encoded = {
    ...glyph,
    id: glyph.id.normalize('NFD'),
    path: glyph.path.normalize('NFD').split('/').map(encodeURIComponent).join('/'),
  };
  assert.equal(lookup('pfb', [encoded]), encoded);
  const renamed = { ...glyph, path: './symbol-assets/knit/renamed.svg' };
  assert.equal(lookup('pfb', [renamed]), renamed);
  assert.equal(validAssetPath('./symbol-assets/crochet/%EC%82%AC%EC%8A%AC.svg', 'crochet'), true);
  for (const path of ['./symbol-assets/knit/', './symbol-assets/crochet/other.svg',
    'https://example.test/symbol-assets/knit/external.svg', './symbol-assets/knit/%.svg',
    './symbol-assets/knit/%2e%2e/other.svg', './symbol-assets/knit/%2fother.svg', glyph.path + '?x=1']) {
    assert.equal(lookup('pfb', [{ ...glyph, path }]), null);
  }
  assert.equal(lookup('pfb', [{ ...glyph, craft: 'crochet' }]), null);
});

test('실패한 연결이나 서술에 의존하는 기호의 원래 표기 유지', () => {
  const entries = Object.values(recommended).map(entry);
  for (const code of ['double', 'slip', 'slipOver', 'slipBK', 'brk', 'brp', 'C2F-TBL',
    'X2/1F-P1K2', '__proto__', 'constructor', null]) assert.equal(lookup(code, entries), null);
  assert.equal(lookup('knit', [{ id: recommended.knit, path: '/other.svg' }]), null);
  assert.equal(lookup('knit', []), null);
  assert.equal(lookup('knit', null), null);
});

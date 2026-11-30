const test = require('node:test');
const assert = require('node:assert/strict');
const { lookup, recommended } = require('./reference-glyphs.js');
const symbols = require('./symbols.js');
const cable = require('./written-cable.js');

function entry(id) {
  return { id, path: './private-symbols/' + id + '.svg', name: id.split('/')[1], craft: '대바늘', group: '' };
}

test('대응이 명확한 차트 기호와 방향별 원본 기호 ID', () => {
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

test('주소 디코딩과 한글 정규화 이후 실제 기호의 경로 일치', () => {
  const glyph = entry(recommended.pfb);
  const encoded = {
    ...glyph,
    id: glyph.id.normalize('NFD'),
    path: glyph.path.normalize('NFD').split('/').map(encodeURIComponent).join('/'),
  };
  assert.equal(lookup('pfb', [encoded]), encoded);
  for (const path of ['./private-symbols/', './private-symbols/' + recommended.knit + '.svg',
    'https://example.test/private-symbols/' + glyph.id + '.svg', './private-symbols/%', glyph.path + '?x=1']) {
    assert.equal(lookup('pfb', [{ ...glyph, path }]), null);
  }
});

test('실패한 연결이나 서술에 의존하는 기호의 원래 표기 유지', () => {
  const entries = Object.values(recommended).map(entry);
  for (const code of ['double', 'slip', 'slipOver', 'slipBK', 'brk', 'brp', 'C2F-TBL',
    'X2/1F-P1K2', '__proto__', 'constructor', null]) assert.equal(lookup(code, entries), null);
  assert.equal(lookup('knit', [{ id: recommended.knit, path: '/other.svg' }]), null);
  assert.equal(lookup('knit', []), null);
  assert.equal(lookup('knit', null), null);
});

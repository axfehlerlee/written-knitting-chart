const test = require('node:test');
const assert = require('node:assert/strict');
const { parse } = require('./written-cable.js');

test('겉뜨기 교차 너비와 앞뒤 보류 방향', () => {
  for (const [token, width, side] of [['c2f', 2, '앞'], ['C2B', 2, '뒤'], ['C4F', 4, '앞'], ['c4b', 4, '뒤']]) {
    const cable = parse(token);
    assert.equal(cable.code, token.toUpperCase());
    assert.equal(cable.symbol, cable.code);
    assert.equal(cable.width, width);
    assert.ok(cable.label.includes(`${width / 2}코를 보조바늘에 옮겨 편물 ${side}에 두기`));
    assert.ok(cable.label.includes(`다음 ${width / 2}코`));
  }
});

test('명시적 교차의 바탕 코와 보조바늘 코 구분', () => {
  assert.deepEqual(parse('x1/3b-p2k1p1'), {
    code: 'X1/3B-P2K1P1',
    symbol: 'X1/3B-P2K1P1',
    label: '1코를 보조바늘에 옮겨 편물 뒤에 두기, 다음 3코를 안2 겉1로 뜬 뒤 보조바늘의 1코를 안1로 뜨기',
    width: 4,
  });
  assert.equal(parse('X1/1F-K1K1').width, 2);
  assert.equal(parse('X1/11F-K11P1').width, 12);
});

test('잘못된 총 코수, 경계, 약어, 범위 거부', () => {
  const unsupported = [
    null, '', 'knit', ' C2F', 'C2F\n', 'C2', 'C6F', 'C4X',
    'X0/3B-P3', 'X1/3B-P2K1', 'X1/3B-P2K1P2', 'X1/3B-P2K2',
    'X1/3B-P3 K1', 'X1/3B-P03K1', 'X1/3B-P3K0', 'X1/3B-P3K1K0', 'X1/3B-P3YO1',
    'X1/12F-K12P1', 'X1/99F-K99K1', 'X1/3B-[P3K1]2',
  ];
  for (const token of unsupported) assert.equal(parse(token), null, String(token));
});

test('두 코를 모두 뒤 고리로 뜨는 왼쪽 교차의 기호와 순서', () => {
  const cable = parse('C2F-TBL');
  assert.equal(cable.width, 2);
  assert.match(cable.label, /두 번째 코의 뒤 고리.*첫 번째 코의 뒤 고리/);
  assert.equal(parse('C4F-TBL'), null);
});

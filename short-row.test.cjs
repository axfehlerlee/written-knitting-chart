const test = require('node:test');
const assert = require('node:assert/strict');
const { build } = require('./short-row.js');

const knit = count => ({ kind: 'stitch', code: 'knit', count });
const purl = count => ({ kind: 'stitch', code: 'purl', count });
const makeDouble = { kind: 'makeDouble', count: 1 };
const resolveDouble = { kind: 'resolveDouble', code: 'knit', count: 1 };

test('두 방향 경사뜨기의 위치와 자연스러운 단 끝의 출발 열', () => {
  const first = build({ width: 8, face: 'RS', steps: [knit(5)], turn: true });
  assert.deepEqual(first, {
    cells: [null, null, null, 'knit', 'knit', 'knit', 'knit', 'knit'],
    worked: 5, next: 3, turnAt: 3, face: 'RS', doubles: [], turns: { RS: 3 },
  });
  const second = build({ width: 8, face: 'WS', previous: first, steps: [purl(3)], turn: true });
  assert.deepEqual(second.cells, [null, null, null, 'purl', 'purl', 'purl', null, null]);
  assert.equal(second.turnAt, 5);
  const third = build({ width: 8, face: 'RS', previous: second, steps: [knit(6)] });
  assert.deepEqual(third.cells, ['knit', 'knit', 'knit', 'knit', 'knit', 'knit', null, null]);
  assert.equal(third.next, 0);
  assert.equal(third.turnAt, null);
  const fourth = build({ width: 8, face: 'WS', previous: third, steps: [purl(8)] });
  assert.deepEqual(fourth.cells, Array(8).fill('purl'));
});

test('더블 스티치의 생성과 한 코로 뜨는 위치 대조', () => {
  const first = build({ width: 8, face: 'RS', steps: [knit(5)], turn: true });
  const second = build({ width: 8, face: 'WS', previous: first, steps: [makeDouble, knit(2)], turn: true });
  assert.deepEqual(second.cells, [null, null, null, 'double', 'knit', 'knit', null, null]);
  assert.deepEqual(second.doubles, [3]);

  const third = build({
    width: 8, face: 'RS', previous: second, steps: [makeDouble, knit(1), resolveDouble, knit(3)],
  });
  assert.deepEqual(third.cells, ['knit', 'knit', 'knit', 'knit', 'knit', 'double', null, null]);
  assert.deepEqual(third.doubles, [5]);
  assert.deepEqual(second.doubles, [3]);

  const fourth = build({ width: 8, face: 'WS', previous: third, steps: [knit(5), resolveDouble, knit(2)] });
  assert.deepEqual(fourth.cells, Array(8).fill('knit'));
  assert.deepEqual(fourth.doubles, []);
  assert.throws(() => build({
    width: 8, face: 'WS', previous: third, steps: [knit(5), resolveDouble, resolveDouble, knit(1)],
  }), /더블 스티치 위치/);
  assert.throws(() => build({ width: 8, face: 'WS', previous: third, steps: [knit(8)] }), /더블 스티치를 한 코로/);
});

test('독일식 옵션의 더블 스티치 추가와 진행 방향 바늘 끝 기준 남은 코수', () => {
  const first = build({ width: 8, face: 'RS', steps: [knit(5)], turn: true, method: 'german' });
  const second = build({
    width: 8, face: 'WS', previous: first, steps: [{ kind: 'last', code: 'knit', count: 2 }],
    turn: true, method: 'german',
  });
  assert.deepEqual(second.cells, [null, null, null, 'double', 'knit', 'knit', null, null]);
  assert.equal(second.worked, 3);
  const third = build({ width: 8, face: 'RS', previous: second, steps: [knit(5)], method: 'german' });
  assert.deepEqual(third.cells, ['knit', 'knit', 'knit', 'knit', 'knit', 'double', null, null]);
  assert.deepEqual(third.doubles, [5]);
  const fourth = build({ width: 8, face: 'WS', previous: third, steps: [purl(8)], method: 'german' });
  assert.deepEqual(fourth.cells, Array(8).fill('purl'));
  assert.deepEqual(fourth.doubles, []);
});

test('코수가 없거나 모르는 위치에서 시작하거나 중간에서 끝나는 단의 거부', () => {
  const previous = build({ width: 8, face: 'RS', steps: [knit(5)], turn: true });
  assert.throws(() => build({ face: 'RS', steps: [knit(1)] }), /시작 코수/);
  assert.throws(() => build({ width: 8, face: 'RS', previous, steps: [knit(1)] }), /반대로 작업/);
  assert.throws(() => build({ width: 8, face: 'WS', previous: { ...previous, next: 4 }, steps: [knit(1)] }), /위치/);
  assert.throws(() => build({ width: 8, face: 'WS', previous, steps: [knit(1)] }), /되돌리라는 지시/);
  assert.throws(() => build({ width: 8, face: 'WS', previous, steps: [knit(6)], turn: true }), /범위를 벗어나요/);
  assert.throws(() => build({ width: 8, face: 'RS', steps: [makeDouble, knit(7)] }), /첫 더블 스티치 위치/);
  assert.throws(() => build({ width: 8, face: 'RS', steps: [{ kind: 'increase', code: 'knit', count: 8 }] }), /지원하는 뜨기 순서/);
});

test('일반 단 이후 이전 겉면 되돌림을 기준으로 더 뜨는 위치', () => {
  const first = build({ width: 12, face: 'RS', steps: [knit(4)], turn: true, method: 'german' });
  const second = build({
    width: 12, face: 'WS', previous: first, steps: [{ kind: 'last', code: 'knit', count: 0 }], method: 'german',
  });
  assert.equal(second.turnAt, null);
  assert.deepEqual(second.turns, { RS: 8 });
  const third = build({
    width: 12, face: 'RS', previous: second, steps: [{ kind: 'pastTurn', code: 'knit', count: 4 }],
    turn: true, method: 'german',
  });
  assert.deepEqual(third.cells, [...Array(4).fill(null), ...Array(8).fill('knit')]);
  assert.equal(third.worked, 8);
  assert.equal(third.turnAt, 4);
  assert.deepEqual(third.doubles, []);
  assert.deepEqual(third.turns, { RS: 4 });
  assert.deepEqual(second.turns, { RS: 8 });
});

test('두 면의 되돌림 이력과 다음 단의 더블 스티치 처리', () => {
  const first = build({ width: 12, face: 'RS', steps: [knit(5)], turn: true, method: 'german' });
  const second = build({ width: 12, face: 'WS', previous: first, steps: [knit(1)], turn: true, method: 'german' });
  assert.deepEqual(second.turns, { RS: 7, WS: 8 });
  const third = build({
    width: 12, face: 'RS', previous: second, steps: [{ kind: 'pastTurn', code: 'knit', count: 2 }],
    turn: true, method: 'german',
  });
  assert.deepEqual(third.cells.slice(5, 9), ['knit', 'knit', 'knit', 'double']);
  assert.deepEqual(third.doubles, [8]);
  assert.deepEqual(third.turns, { RS: 5, WS: 8 });
  const fourth = build({
    width: 12, face: 'WS', previous: third, steps: [{ kind: 'pastTurn', code: 'knit', count: 4, targetFace: 'RS' }],
    turn: true, method: 'german',
  });
  assert.deepEqual(fourth.cells.slice(5, 10), ['double', 'knit', 'knit', 'knit', 'knit']);
  assert.deepEqual(fourth.doubles, [5]);
  assert.deepEqual(fourth.turns, { RS: 5, WS: 9 });
});

test('되돌림 이력이 없거나 현재 위치 뒤의 코를 가리키는 경우 검출', () => {
  const step = { kind: 'pastTurn', code: 'knit', count: 1, targetFace: 'RS' };
  assert.throws(() => build({ width: 8, face: 'WS', steps: [step], turn: true }), /이전 되돌림 위치/);
  const oldState = { face: 'RS', next: 3, turnAt: 3, doubles: [] };
  const valid = build({ width: 8, face: 'WS', previous: oldState, steps: [step], turn: true });
  assert.deepEqual(valid.turns, { RS: 3, WS: 4 });
  assert.throws(() => build({
    width: 8, face: 'WS', previous: oldState, steps: [{ ...step, count: 0 }], turn: true, method: 'german',
  }), /이전 되돌림 위치/);
  assert.throws(() => build({
    width: 8, face: 'WS', previous: oldState, steps: [{ ...step, count: 5 }], turn: true,
  }), /이전 되돌림 위치/);
});

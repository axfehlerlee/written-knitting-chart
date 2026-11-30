const test = require('node:test');
const assert = require('node:assert/strict');
const { parse } = require('./written-repeat.js');

test('별표 반복의 시작·반복·끝 지시와 남겨둘 코수 분리', () => {
  assert.deepEqual(parse('K2, *K1, P1, repeat from * to last 3 stitches, K3.'), {
    prefix: 'K2', body: 'K1, P1', suffix: 'K3.', times: null, reserve: 3,
  });
  assert.deepEqual(parse('*P1, K1, Repeat from * to the last stitch, P1'), {
    prefix: '', body: 'P1, K1', suffix: 'P1', times: null, reserve: 1,
  });
  assert.equal(parse('*K1, P1, repeat from * to the last 2 sts., K2').reserve, 2);
  assert.equal(parse('*K1, P1, repeat from * to last 2 st(s), K2').reserve, 2);
});

test('대괄호 반복의 횟수와 앞뒤 지시 분리', () => {
  assert.deepEqual(parse('K1， [K1, P1] 4 times， P2'), {
    prefix: 'K1', body: 'K1, P1', suffix: 'P2', times: 4, reserve: null,
  });
  assert.deepEqual(parse('[P1, K1] 3 times.'), {
    prefix: '', body: 'P1, K1', suffix: '', times: 3, reserve: null,
  });
  assert.deepEqual(parse('겉1, [안1, 겉1] 3번 반복, 안2'), {
    prefix: '겉1', body: '안1, 겉1', suffix: '안2', times: 3, reserve: null,
  });
});

test('별표 사이 무늬를 단 또는 라운드 끝까지 반복', () => {
  assert.deepEqual(parse('With CC2 *P1, Sl1yo* repeat between the “* *”s until the end of the round'), {
    prefix: 'With CC2', body: 'P1, Sl1yo', suffix: '', times: null, reserve: 0,
  });
  assert.deepEqual(parse('*K1, P1* repeat to the end of the row'), {
    prefix: '', body: 'K1, P1', suffix: '', times: null, reserve: 0,
  });
  assert.deepEqual(parse('K2, *K2, P2*, Repeat between the "* *"s to end of row.'), {
    prefix: 'K2', body: 'K2, P2', suffix: '', times: null, reserve: 0,
  });
});

test('범위가 불명확한 반복, 중첩·복수 반복, 잘못된 수 검출', () => {
  for (const input of [
    'K2, P2',
    '[K1, P1] to end',
    '[K1, P1] 0 times',
    '[K1, P1] 9007199254740993 times',
    '[ ] 1 times',
    '[K1, [P1] 2 times] 4 times',
    '[K1] 4 times, [P1] 4 times',
    '[K1] 4 times,, P1',
    'K2, *K1, P1, repeat from * to last 2 stitches, K2, repeat it',
    'K2, *K1, P1, repeat from * to last 2 stitches',
    '*K1, P1, repeat from * to last sts, K2',
    '*K1, P1, repeat from * to last 0 stitches, K2',
    '*K1, P1, repeat from * to last 2 stitches, K2,',
    '*K1, P1* repeat',
    '*K1, P1* repeat to end',
    '*K1, P1* repeat to end of round, K1',
    '*K1, *P1*, K1* repeat to end of round',
    '*[K1, P1] 2 times* repeat to end of round',
    '*K1* repeat to end of row and *P1* repeat to end of row',
    '*K1, P1* repeat between the “*”s until the end of the round',
    '*K1, P1* repeat between the "* *”s until the end of the round',
    '* * repeat to end of round',
  ]) assert.equal(parse(input), null, input);
});

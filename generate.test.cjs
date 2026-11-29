const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {generate} = require('./generate.cjs');
const source = fs.readFileSync(__dirname + '/examples/swatch.txt', 'utf8');
test('사이즈별 코수와 겉면·안면 읽는 방향', () => {
  const small = generate(source, 'S'), large = generate(source, 'L');
  assert.equal((large.match(/<td /g) || []).length, 26);
  assert.equal((small.match(/<td /g) || []).length, 18);
  assert.match(large, /4단 WS →/);
  assert.match(large, /3단 RS ←/);
  assert.throws(() => generate(source, 'XL'));
});
test('미해석 반복과 코수 불일치 검출', () => {
  assert.throws(() => generate(source + '\nRepeat until 10cm', 'S'));
  assert.throws(() => generate(source.replace('K2, P2 (4)', 'K10'), 'S'));
});

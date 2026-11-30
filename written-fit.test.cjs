const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('./chart-core.js');
const {identify, build} = require('./written-fit.js');

const sample = [
  [
    'A sample in the round',
    'Baby (Adult)',
    'To fit head circumference of 15 (23) inches',
    'Cuff',
    'Cast on 32 (40) sts.',
    'Place a marker and join for working in the round.',
    'Knit every round until the piece measures 4½ (5¾) inches from the cast-on edge.',
    'Body',
    'Flip the piece inside out so reverse stockinette side is facing you and working yarn is on left',
    'needle. This is now the right side.',
    'Remove the stitch marker, slip 1 purlwise with yarn in front from left needle to right needle,',
    'move yarn between needles to back of work, and replace the unique stitch marker on right',
    'needle for new end of round.',
  ].join('\n'),
  [
    'Knit every round for 2 (2¼) inches, until the piece measures 6½ (8) inches from the cast-on edge.',
    'Shape Crown',
    'Setup Round: [K8 (10), place removable stitch marker on previous stitch] 3 times,',
    'knit to end of round, remove unique marker and place it on previous stitch for new end of round.',
    'Round 1: [Knit to 1 stitch before the next marked stitch, remove stitch marker, CDD,',
    'place stitch marker on resulting stitch] 4 times. [8 stitches decreased]',
    'Round 2: [Knit to the next marked stitch, remove stitch marker, k1, replace stitch marker on',
    'previous stitch] 4 times.',
    'Repeat Rounds 1 and 2 two (3) more times. [8 (8) stitches remain]',
    'Finishing',
    'Cut yarn and thread tail onto a tapestry needle. Sew tail through remaining stitches, pull taut.',
    'Weave in all ends and gently wet block.',
    'Fold the cast-on edge up so that about 1 inch of reverse stockinette fabric remains visible,',
    'then fold the doubled fabric up one more time.',
  ].join('\n'),
];

test('제목과 관계없이 원형 모자의 사이즈, 길이, 시작 코수와 출처 인식', () => {
  assert.deepEqual(identify(sample), {sizes: ['Baby', 'Adult']});
  assert.equal(identify([sample[0]]), null);
  const doc = build(sample, 'Adult', {core});
  assert.equal(doc.complete, true);
  assert.equal(doc.sections.length, 5);
  assert.equal(doc.sections[0].rows[0].after, 40);
  assert.equal(doc.sections[0].repeat.lengthLabel, '5.75인치 (14.61cm)');
  assert.deepEqual(doc.sections[2].pages, [1,2]);
  assert.equal(doc.sections[2].repeat.lengthLabel, '2.25인치 (5.72cm)');
});

test('코에 걸린 마커 사이를 기준으로 원형 가운데 모아뜨기와 남은 코 확인', () => {
  const doc = build(sample, 'Baby', {core});
  const {rows} = doc.sections[3];
  assert.equal(doc.fixedRows, 7);
  assert.deepEqual(rows.map(row => row.after), [32,24,24,16,16,8,8]);
  assert.deepEqual(rows[0].markedStitches, [0,8,16,24]);
  assert.deepEqual(rows[1].markedStitches, [0,6,12,18]);
  assert.deepEqual(rows[1].cells.flatMap((code, column) => code === 'cdd' ? [column] : []), rows[1].markedStitches);
  assert.ok(rows.every(row => row.pages[0] === 2 && row.face === 'RND'));
});

test('원문에 맞지 않는 마커 수나 코수는 계산 중단', () => {
  const bad = [sample[0], sample[1].replace('8 (8) stitches remain', '10 (8) stitches remain')];
  assert.throws(() => build(bad, 'Baby', {core}), /2쪽.*남는 코수/);
});

test('정수리에 추가한 단을 조용히 생략한 채 전체 변환으로 처리하지 않음', () => {
  const extended = [sample[0], sample[1].replace('Finishing', 'Round 3: Purl across.\nFinishing')];
  assert.throws(() => build(extended, 'Baby', {core}), /2쪽.*추가 단/);
});

'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const core = require('./chart-core.js');
const {identify, build} = require('./written-special.js');

function body(knit = 'BRK', width = '12 (18)') {
  return [
    'Synthetic training swatch',
    'With MC1 cast on ' + width + ' stitches.',
    'Brioche Set-Up Round 1: *SL1YO, K1* repeat to end of round.',
    'Brioche Set-Up Round 2: With MC2 *BRP, SL1YO* repeat to end of round.',
    'Brioche Knit Round: With MC1 *SL1YO, ' + knit + '* repeat to end of round.',
    'Brioche Purl Round: With MC2 *BRP, SL1YO* repeat to end of round.',
    'Repeat Brioche Knit Round and Brioche Purl Round until the piece measures 5 inches from the edge.',
  ].join('\n');
}

const knitBelow = '*K1, knit into the stitch below* repeat to the end of the round.';
const faux = [
  'Rnd 1: With CC, knit.',
  'Rnd 2: ' + knitBelow,
  'Rnd 3: Knit.',
  'Repeat Rnds 2 and 3 one more time.',
  'Decrease Round 1: *Work 4 (7) sts in Faux Fisherman’s Rib pattern as established, K2tog*',
  'repeat to the end of round. (10 (16) stitches)',
  'Rnd 2: Knit.',
  'Rnd 3: ' + knitBelow,
  'Rnd 4: Knit.',
].join('\n');
const crown = [
  'Decrease Round 2: *Work 3 (6) stitches in Faux Fisherman’s Rib pattern as estab-',
  'lished, K2tog* repeat to end of round. (8 (14) stitches)',
  'Next Round: Knit.',
  'Bind off all stitches.',
  'Gather the opening.',
].join('\n');

test('문서 제목과 상관없이 두 색 원형 브리오슈 구조로 사이즈와 반복을 확인', () => {
  assert.equal(identify([''] ), null);
  assert.equal(identify([body().split('\n').slice(0, -1).join('\n')]), null);
  const pages = [body('BRK'), 'Bind off all stitches.'];
  assert.deepEqual(identify(pages)?.sizes, ['작은 사이즈', '큰 사이즈']);
  const chart = build(pages, '큰 사이즈', {core});
  assert.equal(chart.complete, true);
  assert.equal(chart.fixedRows, 2);
  const [section, end] = chart.sections;
  assert.deepEqual(section.rows.map(row => [row.before, row.after]), [[0, 18], [18, 18], [18, 18]]);
  assert.equal(section.rows[0].face, null);
  assert.equal(section.repeat.lengthLabel, '5인치');
  assert.equal(section.repeat.prefixRows, 2);
  assert.equal(section.repeat.previewOnly, undefined);
  assert.deepEqual(section.repeat.templateRows.map(row => row.colors[0]), ['MC1', 'MC2']);
  assert.deepEqual(section.repeat.templateRows.map(row => row.cells.slice(0, 4)), [
    ['brk', 'slipOver', 'brk', 'slipOver'], ['slipOver', 'brp', 'slipOver', 'brp'],
  ]);
  assert.deepEqual(end.rows.map(row => [row.pages[0], row.before, row.after]), [[2, 18, 0]]);
});

test('겹코에서 일반 겉뜨기로 표기한 지시는 해석 미리보기와 별도 원문 확인 표시', () => {
  const chart = build([body('K1'), 'Bind off all stitches.'], '작은 사이즈', {core});
  const section = chart.sections[0];
  assert.equal(chart.complete, false);
  assert.equal(section.repeat.previewOnly, true);
  assert.equal(section.repeat.cycleLength, 2);
  assert.match(section.repeat.reviewLabel, /BRK/);
  assert.deepEqual(section.rows[1].cells.slice(0, 2), ['knit', 'slipOver']);
  assert.deepEqual(section.repeat.templateRows[0].cells.slice(0, 2), ['brk', 'slipOver']);
  assert.match(section.issues[0].message, /실이 얹힌 6코/);
});

test('피셔맨 리브의 정해진 뜨기와 줄임의 위치는 보존하고 확인이 필요한 열은 표시', () => {
  const chart = build([body(), faux, crown], '작은 사이즈', {core});
  assert.equal(chart.complete, false);
  assert.equal(chart.fixedRows, 11);
  const [, section, top, finish] = chart.sections;
  assert.equal(section.rows.length, 5);
  assert.deepEqual(section.rows[1].cells.slice(0, 4), ['knitBelow', 'knit', 'knitBelow', 'knit']);
  assert.deepEqual(top.pages, [2, 3]);
  assert.deepEqual(top.rows.filter(row => row.label === '줄임 위치').map(row => [row.before, row.after]), [[12, 10], [10, 8]]);
  assert.equal(top.rows[0].cells.filter(code => code === 'k2tog').length, 2);
  assert.equal(top.rows[0].cells.filter(code => code === 'document-established').length, 8);
  assert.equal(top.rows.at(-1).after, 0);
  assert.equal(finish.pages[0], 3);
});

test('원문 줄임 코수가 맞지 않을 때 추정 무늬를 만들지 않음', () => {
  const chart = build([body(), faux, crown.replace('(8 (14) stitches)', '(9 (14) stitches)')], '작은 사이즈', {core});
  assert.equal(chart.complete, false);
  assert.deepEqual(chart.sections.at(-1).rows, []);
  assert.match(chart.sections.at(-1).issues[0].message, /남은 코수/);
});

test('직전 무늬 열을 유지하라는 줄임 지시에서 홀수 반복의 열린 셀을 계산', () => {
  const instructions = faux.replace('Decrease Round 1:', 'Keep faux fisherman’s rib pattern as established throughout decreases.\nDecrease Round 1:');
  const chart = build([body(), instructions, crown], '작은 사이즈', {core});
  assert.equal(chart.complete, true);
  assert.equal(chart.fixedRows, 13);
  const [, , top] = chart.sections;
  const decrease = top.rows[4];
  assert.deepEqual([decrease.before, decrease.after], [10, 8]);
  assert.deepEqual([...decrease.cells].reverse(), ['knit','knitBelow','knit','k2tog','knitBelow','knit','knitBelow','k2tog']);
  assert.equal(top.issues, undefined);
});

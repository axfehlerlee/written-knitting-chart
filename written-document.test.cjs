const test = require('node:test');
const assert = require('node:assert/strict');
const { identify, build } = require('./written-document.js');

const sizes = ['9–18 Months', '2 Years', '4 Years', '6 Years'];

function swatch(yarn, alternateYarn) {
  return [
    `Row 1 (right side): With Yarn ${yarn}, knit to end of row.`,
    `Row 2 (wrong side): With Yarn ${yarn}, purl to end of row.`,
    `Rows 3 and 4: With Yarn ${alternateYarn}, repeat Rows 1 and 2.`,
  ].join('\n');
}

const pages = [
  'Crayon Stripes Pullover · Synthetic fixture\nSIZES\n9–18 Months (2 Years, 4 Years, 6 Years)',
  [
    'RIGHT SLEEVE',
    'With Yarn A, cast on 12 (14, 16, 20) stitches.',
    'Set-Up Row (wrong side): Purl to end of row.',
    'Continue in stockinette stitch, knitting right-side rows and purling wrong-side rows, until',
    'piece measures approximately 1.5 inches from cast-on edge, ending with a wrong-side row.',
    swatch('B', 'A'),
    'Repeat Rows 1–4 two (3, 4, 5) times, then repeat Rows 1 and 2 one more time.',
    'CAST ON FRONT + BACK',
    'Row 1 (right side): With Yarn A and using a Cable Cast On, cast on 6 (7, 8, 9)',
    'stitches for Front, knit to end of row. [18 (21, 24, 29) stitches]',
    'Row 2 (wrong side): Cable cast on 6 (7, 8, 9) stitches for Back, purl to end of row.',
    '[24 (28, 32, 38) stitches]',
    'WORK FRONT + BACK TOGETHER',
    swatch('B', 'A'),
    'Repeat Rows 1–4 one more time.',
    'DIVIDE FOR NECK OPENING',
    'Division Row (right side): With Yarn B, k12 (14, 16, 19), place remaining 12 (14, 16, 19)',
    'stitches onto stitch holders or scrap yarn for Back without working. [12 (14, 16, 19) stitches remain for Front]',
  ].join('\n'),
  [
    'Next Row (wrong side): With Yarn B, purl to end of row.',
    'WORK FRONT',
    swatch('A', 'B'),
    'Repeat Rows 1–4 one (2, 3, 4) more times.',
    'Place all stitches onto a holder.',
    'WORK BACK',
    'With right side facing you, return on-hold Back stitches to working needles. [12 (14, 16, 19) stitches]',
    swatch('B', 'A'),
    'Repeat Rows 1–4 one (2, 3, 4) more times.',
    'Repeat Rows 1 and 2 one more time.',
    'REJOIN FRONT + BACK AND CONTINUE',
    'With right side facing you, return on-hold Front stitches to working needles. [24 (28, 32, 38) stitches]',
    swatch('A', 'B'),
    'Repeat Rows 1–4 one more time, then repeat Row 1 one more time.',
  ].join('\n'),
  [
    'BIND OFF FRONT + BACK',
    'Bind Off Row (wrong side): With Yarn A, bind off 6 (7, 8, 9) stitches purlwise, p11',
    '(13, 15, 19), bind off 6 (7, 8, 9) stitches purlwise. [12 (14, 16, 20) stitches remain for',
    'Left Sleeve]',
    'LEFT SLEEVE',
    swatch('B', 'A'),
    'Repeat Rows 1–4 two (3, 4, 5) times, then repeat Rows 1 and 2 one more time.',
    'With Yarn A, continue in stockinette stitch for 1 inch, ending with a wrong-side row.',
    'With right side facing you, bind off all stitches knitwise.',
    'FINISHING',
    'SEAM',
    'Orient the piece so the wrong sides are together.',
    'Use Yarn A and work Stitches To Stitches for Body and Mattress',
    'Stitch for Sleeve.',
    'Repeat for other side.',
    'WORK COLLAR',
    'Use Yarn A to pick up and knit 20 (22, 24, 28) stitches evenly around Neck Opening.',
    'Place marker and join for working in the round.',
    'Knit every round until Collar measures 0.75 inches, unrolled.',
  ].join('\n'),
  [
    'Bind off all stitches loosely.',
    'WORK HEM',
    'Use Yarn A to pick up and knit 28 (34, 38, 42) stitches evenly around bottom edge.',
    'Place marker and join for working in the round.',
    'Knit every round until Hem measures 2 inches, unrolled.',
    'Bind off all stitches loosely.',
    'WEAVE + BLOCK',
    'Weave in all ends and machine wash and dry.',
  ].join('\n'),
];

const sectionKeys = [
  'right-cuff', 'right-sleeve', 'body-cast', 'right-shoulder', 'front-neck', 'back-neck',
  'left-shoulder', 'body-bind', 'left-sleeve', 'left-cuff', 'seam', 'collar', 'hem', 'finish',
];

function sectionMap(plan) {
  return Object.fromEntries(plan.sections.map(section => [section.key, section]));
}

function rowColors(section) {
  return section.rows.map(row => row.colors.find(Boolean)).join('');
}

test('도안 제목과 관계없이 전체 구조와 사이즈를 식별하고 부분 도안을 배제', () => {
  assert.deepEqual(identify(pages)?.sizes, sizes);
  assert.match(identify(pages)?.title, /Crayon Stripes Pullover/i);
  assert.equal(identify([pages[0], pages[1]]), null);
  const renamed = ['Other Pullover' + pages[0].slice(pages[0].indexOf('\n')), ...pages.slice(1)];
  assert.equal(identify(renamed)?.title, 'Other Pullover');
  assert.equal(build(renamed, sizes[0]).fixedRows, build(pages, sizes[0]).fixedRows);
  assert.equal(identify(renamed, {title: 'PDF 파일명'})?.title, 'PDF 파일명');
  const relabeled = [pages[0].replace('9–18 Months (2 Years, 4 Years, 6 Years)', 'XS (S, M, L)'), ...pages.slice(1)];
  assert.deepEqual(identify(relabeled)?.sizes, ['XS', 'S', 'M', 'L']);
  assert.equal(build(relabeled, 'L').fixedRows, build(pages, sizes[3]).fixedRows);
});

test('선택 사이즈의 코수와 고정 반복을 원문에 맞게 펼침', () => {
  for (const [index, size] of sizes.entries()) {
    const plan = build(pages, size);
    assert.equal(plan.size, size);
    assert.deepEqual(plan.sections.map(section => section.key), sectionKeys);
    assert.equal(plan.fixedRows, [68, 84, 100, 116][index]);
    const s = sectionMap(plan);
    const cuff = [12, 14, 16, 20][index];
    const side = [6, 7, 8, 9][index];
    const half = (cuff + side * 2) / 2;
    assert.equal(s['right-sleeve'].rows.length, 14 + 4 * index);
    assert.equal(s['left-sleeve'].rows.length, 14 + 4 * index);
    assert.equal(s['front-neck'].rows.length, 10 + 4 * index);
    assert.equal(s['back-neck'].rows.length, 10 + 4 * index);
    assert.deepEqual(s['body-cast'].rows.map(({before, after}) => [before, after]), [
      [cuff, cuff + side], [cuff + side, 2 * half],
    ]);
    assert.deepEqual(s['body-bind'].rows.map(({before, after}) => [before, after]), [[2 * half, cuff]]);
    assert.ok(s['back-neck'].rows.every(row => row.before === half && row.after === half));
    assert.ok(s['front-neck'].rows.every(row => row.after === half));
  }
});

test('배색과 겉면·안면, 앞뒤 목 양쪽, 단별 PDF 위치 보존', () => {
  const s = sectionMap(build(pages, sizes[0]));
  assert.equal(rowColors(s['right-sleeve']), 'BBAABBAABBAABB');
  assert.equal(rowColors(s['right-shoulder']), 'BBAABBAA');
  assert.equal(rowColors(s['front-neck']), 'BBAABBAABB');
  assert.equal(rowColors(s['back-neck']), 'BBAABBAABB');
  assert.equal(rowColors(s['left-shoulder']), 'AABBAABBA');
  assert.equal(rowColors(s['left-sleeve']), rowColors(s['right-sleeve']));
  assert.deepEqual(s['front-neck'].rows.map(row => row.face), ['RS', 'WS', 'RS', 'WS', 'RS', 'WS', 'RS', 'WS', 'RS', 'WS']);
  assert.deepEqual(s['front-neck'].rows.slice(0, 3).map(row => row.pages[0]), [2, 3, 3]);
  assert.deepEqual(s['body-bind'].rows[0].pages, [4]);
});

test('앞판과 뒤판의 코 만들기 및 코막음 방향과 코수 확인', () => {
  const s = sectionMap(build(pages, sizes[0]));
  const [front, back] = s['body-cast'].rows;
  assert.equal(front.face, 'RS');
  assert.equal(back.face, 'WS');
  assert.deepEqual(front.cells.slice(-6), Array(6).fill('document-cast-on'));
  assert.deepEqual(back.cells.slice(0, 6), Array(6).fill('document-cast-on'));
  const division = s['front-neck'].rows[0];
  assert.deepEqual(division.cells.slice(0, 12), Array(12).fill('document-hold'));
  assert.deepEqual(division.cells.slice(12), Array(12).fill('knit'));
  for (const row of s['front-neck'].rows.slice(1)) {
    assert.deepEqual(row.cells, [...Array(12).fill(null), ...Array(12).fill('knit')]);
  }
  for (const row of s['back-neck'].rows) {
    assert.deepEqual(row.cells, [...Array(12).fill('knit'), ...Array(12).fill(null)]);
  }
  const [bind] = s['body-bind'].rows;
  assert.equal(bind.face, 'WS');
  assert.deepEqual(bind.cells, [
    ...Array(6).fill('document-bind-off'), ...Array(12).fill('knit'), ...Array(6).fill('document-bind-off'),
  ]);
});

test('실측하는 부분은 길이와 코수 및 마무리 동작을 제공', () => {
  const s = sectionMap(build(pages, sizes[0]));
  for (const [key, mode, count, startFace, inches] of [
    ['right-cuff', 'flat', 12, 'RS', 1.5],
    ['left-cuff', 'flat', 12, 'RS', 1],
    ['collar', 'round', 20, 'RND', 0.75],
    ['hem', 'round', 28, 'RND', 2],
  ]) {
    const repeat = s[key].repeat;
    assert.equal(repeat.mode, mode);
    assert.equal(repeat.stitches, count);
    assert.equal(repeat.yarn, 'A');
    assert.equal(repeat.startFace, startFace);
    assert.equal(repeat.lengthLabel, inches + '인치 (' + Number((inches * 2.54).toFixed(2)) + 'cm)');
    if (mode === 'flat') assert.equal(repeat.endFace, 'WS');
  }
  assert.ok(s.seam.notes.length);
  assert.ok(s.finish.notes.length);
  assert.equal(s['right-cuff'].repeat.prefixRows, 1);
  assert.deepEqual(s['right-cuff'].rows.map(row => row.face), [null, 'WS']);
  for (const key of ['left-cuff', 'collar', 'hem']) {
    const [bind] = s[key].repeat.suffixRows;
    assert.equal(bind.after, 0);
    assert.ok(bind.cells.every(code => code === 'document-bind-off'));
  }
  for (const key of ['collar', 'hem']) {
    assert.ok(s[key].rows[0].cells.every(code => code === 'document-pick-up'));
  }
});

test('원문 코수 불일치 검출', () => {
  const inconsistent = pages.map(page => page.replace('stitches for Front, knit to end of row. [18', 'stitches for Front, knit to end of row. [17'));
  assert.throws(() => build(inconsistent, sizes[0]), /원문의 합계와 맞지 않아요/);
});

test('원문과 달라진 몸통·소매 봉합 지시 검출', () => {
  const inconsistent = pages.map(page => page.replace('wrong sides are together', 'right sides are together'));
  assert.throws(() => build(inconsistent, sizes[0]), /SEAM 구간/);
});

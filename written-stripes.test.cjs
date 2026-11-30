'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {identify,build} = require('./written-stripes.js');
const core = require('./chart-core.js');

const decreasing = (initial,yarn) => `With Color ${initial}, slip 1; with Color ${yarn}, knit to 3 stitches before marker,
S2KP, remove marker, K1, PM, knit to end of row. (2 stitches decreased)`;
const returnRow = yarn => `With Color ${yarn}, slip 1, knit to end of row, slipping the marker as you come to it.`;
const pages = [
  'An example without a project name\nSIZES\nLittle (Large)\nNOTES\nSlip all stitches purlwise with yarn in front.',
  [
    'With Color C, cast on 22 (26) stitches.',
    'Set-Up Row (wrong side): With Color C, slip 1, K6 (8), place marker, knit to end of row.',
    'Row 1 (right side): ' + decreasing('C','D'),
    'Row 2 (wrong side): ' + returnRow('D'),
    'Row 3: ' + decreasing('D','C'),
    'Row 4: ' + returnRow('C'),
    'Repeat Rows 1–4 until, with right side facing, 1 stitch remains to left of stitch marker, ending with Row 4. [10 (10) stitches remain]',
    'Next Row (right side): With Color C, slip 1; with Color D, knit to 3 stitches before marker, S2KP, remove marker, K1. [8 (8) stitches remain]',
    'Next Row (wrong side): With Color D, slip 1 wyif, knit to end of row.',
    'WORK BORDER',
    'Next Row (right side): With a new strand of Color C, pick up and knit 7 (9) stitches along first edge; knit across 8 (8) live stitches; pick up and knit 7 (9) stitches along second edge. [22 (26) total stitches]',
    'Next Row (wrong side): With Color C, slip 1, knit to end of row.',
  ].join('\n'),
  'With right side facing, bind off loosely.\n\nFINISHING\n\nWeave in ends, then block.',
];

test('가운데 줄임 반복을 마커 목표와 맞춰 펼치고 양쪽 코를 주워 막음', () => {
  assert.deepEqual(identify(pages),{sizes:['Little','Large']});
  for (const [size,width,rows,side] of [['Little',22,12,7],['Large',26,16,9]]) {
    const plan = build(pages,size,{core});
    assert.equal(plan.complete,true);
    assert.equal(plan.fixedRows,rows+6);
    const [start,stripe,corner,edge,finish] = plan.sections;
    assert.equal(start.rows[0].after,width);
    assert.equal(start.rows[1].cells[0],'slipFP');
    assert.equal(stripe.rows.length,rows);
    assert.equal(stripe.rows.at(-1).after,10);
    const first = stripe.rows[0];
    assert.equal(first.cells.length,width);
    assert.equal(first.cells.filter(code => code === 'cdd').length,1);
    const center = first.cells.indexOf('cdd');
    assert.ok(stripe.rows.filter(row => row.face === 'RS').every(row => row.cells.indexOf('cdd') === center));
    assert.equal(first.markers[0],center-1);
    assert.equal(corner.rows[0].after,8);
    assert.equal(corner.rows[1].cells[0],'slipFP');
    assert.deepEqual(edge.rows[0].cells,
      [...Array(side).fill('document-pick-up'),...Array(8).fill('knit'),...Array(side).fill('document-pick-up')]);
    assert.equal(edge.rows.at(-1).pages[0],3);
    assert.equal(edge.rows.at(-1).after,0);
    assert.deepEqual(finish.pages,[3]);
  }
});

test('가운데 줄임 반복의 마커 위치와 남은 코수가 맞지 않으면 앞 구간과 검토 위치 표시', () => {
  const inconsistent = pages.map(text => text.replace('[10 (10) stitches remain]', '[14 (10) stitches remain]'));
  const plan = build(inconsistent,'Little',{core});
  assert.equal(plan.complete,false);
  assert.equal(plan.fixedRows,1);
  assert.equal(plan.sections[0].rows.length,2);
  assert.match(plan.sections[1].issues[0].message,/마커 위치/);
});

test('가장자리의 일부 코만 막으라는 지시로 전체 코막음을 추정하지 않음', () => {
  const incomplete = pages.map(text => text.replace('bind off loosely', 'bind off 3 stitches'));
  const plan = build(incomplete,'Little',{core});
  assert.equal(plan.complete,false);
  assert.match(plan.sections.at(-1).issues[0].message,/마지막 코막음/);
});

test('손상된 배색 스캔에서 읽을 수 있는 작업 단위만 표시', () => {
  const scanned = ['', 'Stockinette st. Row 5: With CC K3. ME K7, repeat. On wrong side MC P7, repeat.'];
  assert.deepEqual(identify(scanned),{sizes:['공통']});
  const plan = build(scanned,'공통',{core});
  assert.equal(plan.complete,false);
  assert.equal(plan.fixedRows,0);
  const [section] = plan.sections;
  assert.equal(section.issues[0].page,2);
  assert.equal(section.rows[0].local,5);
  assert.deepEqual(section.rows[0].colors,[...Array(7).fill('MC'),...Array(3).fill('CC')]);
  assert.equal(identify(['Row 5: With CC K3. ME K7.']),null);
});

test('검토한 스캔에서 처음 두 배색 쌍과 몸통 성형, 각각의 고무단을 계산', () => {
  const reviewed = [
    'FINISHING: NECKBANDS: With MC, pick up and K 20 sts around back of neck. Work in K1, P1 ribbing for 4 rows. Bind off. Pick up 26 sts around front of neck and work as for back.',
    'SLEEVE BANDS: Pick up 22 sts across sleeve edge. Work as for neckbands.',
    'PATTERN: Stockinette. Row 9: MC K4, CC K2, MC K4. Row 10: MC P4, CC P2, MC P4.',
    'Row 19: MC K3, CC K2, MC K4, ending CC K2, MC K3. Row 20: MC P3, CC P2, MC P4, ending CC P2, MC P3. Repeat these 20 rows.',
    'BACK: With MC cast on 24 sts. Work K1, P1 ribbing for 4 rows. Change to pattern. On 5th pattern row, dec 1 st each end; then every 8th row 2 times more. Work 2 rows even. Inc 1 st each end once; then every 4th row 2 times, keeping pattern (dots). Work 2 rows even.',
  ].join('\n');
  const plan = build(['',reviewed],'공통',{core});
  assert.equal(plan.complete,false);
  assert.equal(plan.fixedRows,48);
  const [rib,body,neck,backBand,frontBand,sleeve] = plan.sections;
  assert.equal(rib.rows[0].after,24);
  assert.equal(body.rows.length,34);
  assert.deepEqual(body.rows.filter(row=>row.before!==row.after).map(row=>[row.local,row.after]),[
    [5,22],[13,20],[21,18],[24,20],[28,22],[32,24],
  ]);
  assert.deepEqual(body.rows[8].colors,body.rows[9].colors);
  assert.deepEqual(body.rows[18].colors,body.rows[19].colors);
  assert.equal(body.rows[8].colors.filter(yarn=>yarn==='CC').length,6);
  assert.equal(body.rows[28].provisional,true);
  assert.equal(body.rows[28].colors.filter(Boolean).length,0);
  assert.equal(neck.issues[0].page,2);
  assert.deepEqual([backBand,frontBand,sleeve].map(band=>[band.rows[0].after,band.rows.at(-1).after]),[[20,0],[26,0],[22,0]]);
  const withSleeve = build(['',reviewed+' SHAPE SLEEVES: Cast on 3 sts at beg of next 2 rows.'],'공통',{core});
  const join = withSleeve.sections.find(section=>section.key==='polka-sleeve-start');
  assert.deepEqual(join.rows.map(row=>[row.face,row.before,row.after]),[['RS',24,27],['WS',27,30]]);
  assert.ok(join.rows[0].cells.slice(-3).every(code=>code==='document-cast-on'));
  assert.ok(join.rows[1].cells.slice(0,3).every(code=>code==='document-cast-on'));
  assert.equal(identify(['',reviewed.replace('CC K2, MC K4.', 'CC K2, K1, MC K4.')]),null);
  const oversized = build(['',reviewed.replace('Work K1, P1 ribbing for 4 rows.', 'Work K1, P1 ribbing for 400000 rows.')],'공통',{core});
  assert.equal(oversized.fixedRows,0);
  assert.deepEqual(oversized.sections.map(section=>section.key),['color-motif']);
});

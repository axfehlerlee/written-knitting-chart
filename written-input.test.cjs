const test = require('node:test');
const assert = require('node:assert/strict');
const { draft, extract } = require('./chart-core.js');
const { generate } = require('./generate.cjs');

test('영문 겉면·안면 표기와 쉼표 뒤 줄바꿈 처리', () => {
  const pages = ['Pattern', 'Row 1 (Right Side): K2,\nP1，\nK1\nRow 2 (Wrong Side): P4'];
  const { rows, pending } = extract(pages, '공통');
  assert.deepEqual(pending, []);
  const { pieces } = draft({ rows, size: '공통', pageCount: pages.length });
  const [first, second] = pieces[0].rows;
  assert.deepEqual(first.pages, [2]);
  assert.equal(first.face, 'RS');
  assert.deepEqual(first.cells, ['knit', 'purl', 'knit', 'knit']);
  assert.equal(first.after, 4);
  assert.equal(second.face, 'WS');
  assert.deepEqual(second.cells, ['knit', 'knit', 'knit', 'knit']);
});

test('쉼표로 끝난 단과 다음 단이나 다른 페이지 사이의 경계 유지', () => {
  const pages = ['Row 1 (RS): K2,\nRow 2 (WS): P2\nRow 3 (RS): K2,', 'P2'];
  const { rows, pending } = extract(pages, '공통');
  assert.match(rows, /\| 2 \| WS \| P2$/);
  assert.equal(pending.length, 2);
  assert.ok(pending.every(line => line.includes('쉼표 뒤에')));
});

test('쉼표 뒤의 알 수 없는 지시와 미완성 입력 검출', () => {
  assert.throws(() => generate('Row 1 (RS): K2,\nChart notes', '공통'), /CHART/);
  assert.throws(() => generate('Row 1 (RS): K2,', '공통'), /쉼표 뒤에/);
  assert.throws(() => generate('Row 1 (RS): K2,.', '공통'), /쉼표 뒤에/);
});

test('선택한 부분의 원문 쪽과 앞선 사이즈·구간 유지', () => {
  const pages = [
    'Sizes: S (L)\nSize L\nBack',
    'Row 1 (WS): P2 (4)\nRow 2 (RS): K2 (4)\nRepeat until 15 cm',
  ];
  const selection = { page: 2, start: 0, end: pages[1].indexOf('\nRepeat') };
  const { rows, pending } = extract(pages, 'L', selection);
  assert.deepEqual(pending, []);
  assert.match(rows, /^Back \| 2 \| 1 \| WS \| P4/m);
  assert.match(rows, /^Back \| 2 \| 2 \| RS \| K4/m);
  assert.equal(extract(pages, 'S', selection).rows, '');
  assert.equal(extract(pages, 'L').pending.length, 1);
});

function makeDraft(pages, options={}) {
  const size=options.size??'공통';
  const {rows,pending}=extract(pages,size,options.selection);
  assert.deepEqual(pending,[]);
  return draft({rows,size,pageCount:pages.length,...options}).pieces[0].rows;
}

test('둘로 나뉜 단의 시작이나 끝만 선택하면 검토 필요', () => {
  const source='Row 1 (RS): K2\nP2\nRow 2 (WS): P2';
  const start=source.indexOf('\n')+1;
  for(const selection of [{page:1,start:0,end:start-1},{page:1,start,end:source.length}]) {
    const {pending}=extract([source],'공통',selection);
    assert.match(pending[0],/지시를 처음부터 끝까지/);
  }
});

test('사이즈 제목과 이어지는 겉면·안면 및 원형 방향', () => {
  const rows=makeDraft(['SIZES\nRow 4 (RS): K2\nRow 5: P2']);
  assert.deepEqual(rows.map(row=>row.face),['RS','WS']);
  const round=makeDraft(['Rnd 1: K1, P2'])[0];
  assert.equal(round.face,'RND');
  assert.deepEqual(round.cells,['purl','purl','knit']);
  assert.match(extract(['Row 1: K2'],'공통').pending[0],/첫 단의 겉면/);
});

test('시작 코수에서 전체 단과 양쪽 마커 위치 재계산', () => {
  const [every,increase,after]=makeDraft([
    'Row 1 (WS): Purl across.\nRow 2 (RS): K1, knit to marker, M1L, slip marker, knit to marker, slip marker, knit to end. (1 stitch increased).\nRow 3 (WS): 모두 안뜨기',
  ],{startStitches:7,markers:[2,4]});
  assert.deepEqual(every.markers,[2,4]);
  assert.deepEqual(increase.markers,[2,4]);
  assert.deepEqual(after.markers,[2,4]);
  assert.deepEqual([increase.before,increase.after],[7,8]);
  assert.throws(()=>makeDraft(['Row 1 (RS): K3, M1L (2 stitches increased)'],{startStitches:3}),/코수 증감/);
});

test('고정 반복과 끝 코를 남기는 반복에서 작업 실과 걸러뜨기 보존', () => {
  const [first,second]=makeDraft([
    'Row 1 (RS): With Yarn A, K1, *slip 1 wyib, K1,\nrepeat from * to last stitch, K1.\nRow 2 (WS): With Yarn B, [P1, K1] 3 times',
  ],{startStitches:6});
  assert.deepEqual(first.cells,['knit','knit','slipB','knit','slipB','knit']);
  assert.deepEqual(first.colors,Array(6).fill('A'));
  assert.deepEqual(second.colors,Array(6).fill('B'));
  assert.throws(()=>makeDraft(['Row 1 (RS): K1, *K2, repeat from * to last stitch, K1.'],{startStitches:5}),/반복 코수가 맞지/);
});

test('새 색으로 지시된 이전 두 단의 작업과 면 유지', () => {
  const rows=makeDraft([
    'Row 1 (RS): With Yarn B, Knit to end of row.\nRow 2 (WS): With Yarn B, Purl across.\nRows 3 and 4: With Yarn A, repeat Rows 1 and 2.',
  ],{startStitches:4});
  assert.deepEqual(rows.map(row=>[row.face,row.colors[0],row.cells.length]),[
    ['RS','B',4],['WS','B',4],['RS','A',4],['WS','A',4],
  ]);
});

test('여러 코의 교차가 차트에서 같은 너비 유지', () => {
  const [row]=makeDraft(['Row 1 (RS): K1, X2/4F-K2P2K2, P2'],{startStitches:9});
  assert.equal(row.after,9);
  assert.deepEqual(row.spans,[1,1,6,0,0,0,0,0,1]);
  assert.equal(row.cells[2],'X2/4F-K2P2K2');
  assert.match(generate('Row 1 (RS): K1, X2/4F-K2P2K2, P2','공통'),/colspan="6"/);
});

test('되돌린 뒤에는 반대 면으로 같은 열에서 출발하고 빈 열 유지', () => {
  const [first,second]=makeDraft([
    'Row 1 (RS): K4, turn.\nRow 2 (WS): Purl across.',
  ],{startStitches:7,shortRowMethod:'german'});
  assert.deepEqual(first.cells,[null,null,null,'knit','knit','knit','knit']);
  assert.deepEqual(second.cells,[null,null,null,'double','knit','knit','knit']);
  assert.deepEqual([first.short.turnAt,second.short.turnAt,second.short.worked],[3,null,4]);
  assert.throws(()=>makeDraft(['1단(겉면): 바늘에 2코 남을 때까지 3코 겉뜨기, 턴.'],{startStitches:6}),/남기는 코수/);
});

test('브리오슈의 바늘비우기는 다음 라운드 같은 열에서 한 코로 처리', () => {
  const setup='Rnd 1: With MC1, [Sl1yo, K1] 2 times\nRnd 2: With MC2, [Brp, Sl1yo] 2 times';
  const [first,second]=makeDraft([setup],{startStitches:4});
  assert.deepEqual(first.overs,[1,3]);
  assert.deepEqual(second.overs,[0,2]);
  assert.deepEqual(second.cells,['slipOver','brp','slipOver','brp']);
  assert.throws(()=>makeDraft([setup+'\nRnd 3: With MC1, [Sl1yo, K1] 2 times'],{startStitches:4}),/BRK·BRP 위치/);
});

test('경사뜨기에서 이미 뜬 같은 면의 되돌림 위치 참조', () => {
  const rows=makeDraft([
    'Row 1 (RS): K3, turn.\nRow 2 (WS): Purl to end.\nRow 3: Knit to 2 sts after last turn, turn.\nRow 4: Purl to end.',
  ],{startStitches:8,shortRowMethod:'german'});
  assert.deepEqual(rows.map(row=>row.short.turnAt),[5,null,3,null]);
  assert.deepEqual(rows.map(row=>row.short.worked),[3,3,5,5]);
  const korean=makeDraft(['1단 (겉면): 겉뜨기 3, 턴.\n2단 (안면): 끝까지 안뜨기.'],{startStitches:8,shortRowMethod:'german'});
  assert.deepEqual(korean.map(row=>row.cells),rows.slice(0,2).map(row=>row.cells));
});

test('한 코에서 만드는 두 안뜨기를 하나의 기호로 표시', () => {
  const [row]=makeDraft(['Row 1 (RS): K1, PFB, K1'],{startStitches:3});
  assert.deepEqual([row.before,row.after],[3,4]);
  assert.deepEqual(row.spans,[1,2,0,1]);
  assert.match(generate('Row 1 (RS): K1, PFB, K1','공통'),/colspan="2">PFB/);
});

test('남은 코에서 반복의 완전한 동작을 끝낼 수 있을 때만 해석을 제공', () => {
  const input=['Row 1 (WS): P1, *K2, P3, repeat from * to last 2 stitches, K2.'];
  assert.throws(()=>makeDraft(input,{startStitches:15}),error=>
    error.reviewKey==='partial-repeat:1:1:1'&&error.message.includes('앞 1코와 끝 2코를 빼면 12코'));
  const [row]=makeDraft(input,{startStitches:15,reviews:['partial-repeat:1:1:1']});
  assert.deepEqual([row.before,row.after],[15,15]);
  assert.deepEqual(row.cells.slice(-4),Array(4).fill('purl'));
  assert.match(row.notes[0],/앞 2코/);
  assert.throws(()=>makeDraft(input,{startStitches:14,reviews:['partial-repeat:1:1:1']}),
    error=>!error.review&&/1코가 남아요/.test(error.message));
  assert.throws(()=>makeDraft(['Row 1 (RS): *K2, C2F, repeat from * to last stitch, K1.'],
    {startStitches:7,reviews:['partial-repeat:1:1:1']}),error=>!error.review&&/2코가 남아요/.test(error.message));
});

test('이름이 있는 브리오슈 라운드에서 준비 코를 추적하고 명시적으로 해석', () => {
  const setup=[
    'With MAIN COLOR 7, cast on 6 stitches.',
    'Brioche Set Up Rnd 1: *Sl1yo, K1* repeat between the “* *”s until the end of',
    'the round. Drop MAIN COLOR 7, do not cut.',
    'Brioche Set up Rnd 2: Join on MAIN COLOR 8 and *Brp, Sl1yo* repeat',
    'between the “* *”s until the end of the round. Drop MAIN COLOR 8, do not',
    'cut.',
  ];
  const knit='Brioche Knit Rnd: With MC7 *Sl1yo, K1* repeat between the “* *”s until the end of the round.';
  const purl='Brioche Purl Rnd: With MC8 *Brp, Sl1yo* repeat between the “* *”s until the end of the round.';
  const text=[...setup,knit,purl].join('\n');
  assert.throws(()=>makeDraft([text],{startStitches:6}),error=>
    error.reviewKey==='brioche-knit:1:3:3'&&error.message.includes('실이 얹힌 3코'));
  const rows=makeDraft([text],{startStitches:6,reviews:['brioche-knit:1:3:3']});
  assert.deepEqual(rows.map(row=>[row.local,row.colors[0],row.overs]),[
    [1,'MC7',[1,3,5]],[2,'MC8',[0,2,4]],[3,'MC7',[1,3,5]],[4,'MC8',[0,2,4]],
  ]);
  assert.match(rows[2].notes[0],/3코의 K를 BRK/);
  assert.deepEqual(rows[2].cells,['brk','slipOver','brk','slipOver','brk','slipOver']);
  assert.equal(rows[0].cells[0],'knit');
  const thirdOnly={page:1,start:text.indexOf(knit),end:text.indexOf(knit)+knit.length};
  assert.throws(()=>makeDraft([text],{startStitches:6,selection:thirdOnly,reviews:['brioche-knit:1:3:3']}),/준비 라운드부터/);
  const unnamed=[...setup,'Rnd 3: With MC7, [Sl1yo, K1] 3 times'].join('\n');
  assert.throws(()=>makeDraft([unnamed],{startStitches:6,reviews:['brioche-knit:1:3:3']}),
    error=>!error.review&&/BRK·BRP 위치/.test(error.message));
});

test('차트 해석 승인은 단별로 적용하며 끝 코수가 틀린 경우 제안하지 않음', () => {
  const inputs=[
    'Row 1 (RS): P1, *K2, P3, repeat from * to last 2 stitches, K2.',
    'Row 2 (WS): K1, *P2, K3, repeat from * to last 2 stitches, P2.',
  ].join('\n');
  assert.throws(()=>makeDraft([inputs],{startStitches:15,reviews:['partial-repeat:1:1:1']}),
    error=>error.reviewKey==='partial-repeat:1:2:2');
  assert.throws(()=>makeDraft(['Row 1 (RS): P1, *K2, P3, repeat from * to last 2 stitches, K1.'],
    {startStitches:15}),error=>!error.review&&/2코가 남아요/.test(error.message));
});

test('다른 구간에서 코를 잡은 실을 브리오슈 시작 실로 가져오지 않음', () => {
  const [row]=makeDraft(['Back\nWith MC1 cast on 4 sts.\nFront\nBrioche Set Up Rnd 1: *Sl1yo, K1* repeat to end of round.'],
    {startStitches:4});
  assert.equal(row.colors,undefined);
});

test('한영 혼합 도안의 교차, 색과 제자리뜨기를 같은 열에 배치', () => {
  const korean = [
    '1단 (겉면): A색으로 겉뜨기 1코, 2코를 보조바늘에 옮겨 편물 앞에 두고 다음 2코를 겉뜨기한 뒤 보조바늘의 2코를 겉뜨기, B색실로 3코 안뜨기.',
    '2단 (안면): B색으로 3코 안뜨기, A색으로 5코 안뜨기.',
    '3단 (겉면): 겉뜨기 5코, 턴.',
    '4단 (안면): 안뜨기 2코, 턴.',
    '5단 (겉면): 끝까지 겉뜨기.',
    '6단 (안면): 끝까지 안뜨기.',
  ];
  const english = [
    'Row 1 (RS): With Color A, K1, C4F, with Color B, P3.',
    'Row 2 (WS): With Color B, P3, with Color A, P5.',
    'Row 3 (RS): K5, turn.',
    'Row 4 (WS): P2, turn.',
    'Row 5 (RS): Knit to end.',
    'Row 6 (WS): Purl to end.',
  ];
  const options = {startStitches:8, shortRowMethod:'german'};
  const rows = makeDraft([korean.join('\n')],options);
  const chart = ({cells,colors,spans,short,after}) => ({cells,colors,spans,short,after});
  assert.deepEqual(rows.map(chart),makeDraft([english.join('\n')],options).map(chart));
  assert.deepEqual(rows[0].spans,[1,1,1,4,0,0,0,1]);
  assert.deepEqual(rows[0].colors,['B','B','B','A','A','A','A','A']);
  assert.deepEqual(rows[1].colors,rows[0].colors);
  assert.deepEqual(rows.slice(2).map(row=>row.short.turnAt),[3,5,null,null]);
  assert.deepEqual(rows.slice(2).map(row=>row.short.doubles),[[],[3],[5],[]]);
});

test('불완전한 교차 지시와 잘못된 보조바늘 코수는 원문 단에서 확인', () => {
  for (const instruction of [
    '꽈배기 뜨기',
    '2코를 보조바늘에 옮겨 다음 2코를 겉뜨기한 뒤 보조바늘의 2코를 겉뜨기',
    '2코를 보조바늘에 옮겨 편물 뒤에 두고 다음 2코를 겉뜨기한 뒤 보조바늘의 3코를 겉뜨기',
  ]) {
    assert.throws(()=>makeDraft([`1단 (겉면): ${instruction}.`],{startStitches:4}),/1쪽 1단/);
  }
});

test('프랑스어·독일어·일본어 평면 단과 원형 라운드를 같은 차트로 해석', () => {
  const patterns = [
    ['Row 1 (RS): K3, P2.', 'Row 2 (WS): P5.', 'Row 3 (RS): K4, P1.'],
    ['Rang 1 (endroit) : 3 mailles endroit, 2 mailles envers.', 'Rang 2 (envers) : 5 mailles envers.', 'Rang 3 (endroit) : 4 endroit, 1 maille envers.'],
    ['Reihe 1 (Hinreihe): 3 M rechts, 2 M links.', 'Reihe 2 (Rückreihe): 5 Maschen links.', 'Reihe 3 (Hinreihe): 4 rechts, 1 Masche links.'],
    ['1段目（表側）：表編み3目、裏編み2目。', '2段目（裏側）：5目裏編み。', '3段（表）：4目表編み、1目裏編み。'],
  ];
  const chart = lines => makeDraft([lines.join('\n')]).map(({face, cells}) => [face,cells]);
  for (const lines of patterns.slice(1)) assert.deepEqual(chart(lines),chart(patterns[0]));
  for (const line of ['Tour 1 : 3 endroit, 2 envers.', 'Runde 1: 3 rechts, 2 links.', '1周目：表編み3目、裏編み2目。']) {
    assert.deepEqual(chart([line]),chart(['Rnd 1: K3, P2.']));
  }
});

test('지원하지 않는 외국어 단 지시와 겉면·안면 누락은 원문 확인', () => {
  assert.match(extract(['Reihe 1: 3 rechts.'],'공통').pending[0],/겉면·안면/);
  assert.throws(()=>makeDraft(['1段目（表）：右上2目一度。']),/1쪽 1단/);
});

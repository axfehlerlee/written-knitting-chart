const test = require('node:test');
const assert = require('node:assert/strict');
const {build, buildGeneric, identify, supportsPaste} = require('./written-whole.js');

test('번호 단의 반복, 실측, 코막음을 PDF 쪽에 연결', () => {
  const pages = [
    'A striped test piece\nPattern\nBody\nCast on 6 stitches.\nRow 1 (RS): K6\nRow 2 (WS): P6',
    'Repeat Rows 1–2 three more times.\nContinue in stockinette until the piece measures 4 inches, ending with a wrong-side row.\nBind off all stitches.',
  ];
  const model = build(pages,'공통',{title:'임의의 이름'});
  assert.equal(model.title,'임의의 이름');
  assert.equal(model.complete,true);
  assert.equal(model.fixedRows,8);
  const [body] = model.sections;
  assert.deepEqual(body.rows.map(row => row.pages[0]),[1,1,1,2,2,2,2,2,2]);
  assert.equal(body.rows[0].cells[0],'document-cast-on');
  assert.equal(body.repeat.stitches,6);
  assert.equal(body.repeat.startFace,'RS');
  assert.equal(body.repeat.endFace,'WS');
  assert.deepEqual(body.repeat.suffixRows[0].pages,[2]);
});

test('실측 원형 지시에서 겉뜨기와 안뜨기 구별', () => {
  const model = buildGeneric([
    'Directions\nCuff\nCast on 8 stitches.\nPlace marker and join in the round.\nPurl every round until 2 inches.\nBind off all stitches.',
  ],'공통','기호 시험');
  assert.equal(model.complete,true);
  const [section] = model.sections;
  assert.equal(section.repeat.mode,'round');
  assert.deepEqual(section.repeat.templateRows[0].cells,Array(8).fill('purl'));
});

test('해석이 실패한 단 전의 차트와 독립적인 다음 구간 유지', () => {
  const model = buildGeneric([
    'Pattern\nBody\nCast on 5 stitches.\nRow 1 (RS): K5\nRow 2 (WS): P9\nRow 3 (RS): K5',
    'Sleeve\nCast on 3 stitches.\nRow 1 (RS): K3\nBind off all stitches.',
  ],'공통','여러 구간');
  assert.equal(model.complete,false);
  assert.equal(model.fixedRows,2);
  const [body,sleeve] = model.sections;
  assert.deepEqual(body.rows.map(row => row.local),[0,1]);
  assert.equal(body.issues[0].page,1);
  assert.match(body.issues[0].message,/코수/);
  assert.deepEqual(sleeve.rows.map(row => row.local),[0,1,0]);
});

test('쉼표로 다음 페이지에 이어지는 지시의 두 원문 쪽 유지', () => {
  const model = buildGeneric([
    'Pattern\nCast on 5 stitches.\nRow 1 (RS): K2,', 'P3\nRow 2 (WS): P5\nBind off all stitches.',
  ], '공통','쪽 연결');
  const [section] = model.sections;
  assert.deepEqual(section.rows[1].pages,[1,2]);
  assert.equal(model.fixedRows,2);
});

test('번호가 있는 단의 줄바꿈된 짧은 뜨기 지시를 합침', () => {
  const model = buildGeneric([
    'Pattern\nCast on 4 stitches.\nRow 1 (RS): K2\nP2\nRow 2 (WS): P4\nBind off all stitches.',
  ], '공통','줄바꿈');
  assert.equal(model.complete,true);
  assert.deepEqual(model.sections[0].rows[1].cells,['purl','purl','knit','knit']);
});

test('번호 없는 성형 지시를 건너뛴 채 뒤의 단을 그리지 않음', () => {
  for (const period of ['', '.']) {
    const model = buildGeneric([
      'Pattern\nCast on 4 stitches.\nRow 1 (RS): K4' + period + '\nK2, K2tog.\nRow 2 (WS): P4.\nBind off all stitches.',
    ], '공통','성형 확인');
    assert.equal(model.complete,false);
    assert.deepEqual(model.sections[0].rows.map(row=>row.local),[0,1]);
    assert.match(model.sections[0].issues[0].message,/서술 지시/);
  }
});

test('읽지 못한 단에서 멈추고 뒤의 단에 별도 번호 오류를 붙이지 않음', () => {
  const model = buildGeneric([
    'Pattern\nCast on 4 stitches.\nRow 1 (RS): K4\nRow 2 (WS): P4,\nRow 3 (RS): K4',
  ], '공통','미완성 단');
  assert.deepEqual(model.sections[0].rows.map(row=>row.local),[0,1]);
  assert.deepEqual(model.sections[0].issues,[
    {page:1,message:'2단 · 쉼표 뒤에 이어지는 뜨기 지시를 확인해 주세요.'},
  ]);
});

test('세 쪽에 걸친 한 단의 모든 원문 쪽 유지', () => {
  const model = buildGeneric([
    'Pattern\nCast on 4 stitches.\nRow 1 (RS): K1,', 'P1,', 'K2\nBind off all stitches.',
  ], '공통','쪽 연결');
  assert.equal(model.complete,true);
  assert.deepEqual(model.sections[0].rows[1].pages,[1,2,3]);
});

test('once와 twice로 명시한 고정 단 반복을 펼침', () => {
  for (const [word,count] of [['once more',4],['twice',6]]) {
    const model = buildGeneric([
      'Pattern\nCast on 4 stitches.\nRow 1 (RS): K4\nRow 2 (WS): P4',
      'Repeat Rows 1–2 '+word+'.\nBind off all stitches.',
    ], '공통','횟수 반복');
    assert.equal(model.complete,true,word);
    assert.equal(model.fixedRows,count,word);
    assert.deepEqual(model.sections[0].rows.slice(3,-1).map(row=>row.pages[0]),Array(count-2).fill(2));
  }
});

test('고정 반복을 지시 위치에서 펼치고 이어지는 단의 작업면을 추적', () => {
  const model = buildGeneric([
    'Pattern\nCast on 4 stitches.\nRow 1 (RS): K4\nRow 2 (WS): P4',
    'Repeat Rows 1–2 twice.\nRow 7: K2\nP2\nNext Row: P4.\nBind off all stitches.',
  ], '공통','반복 뒤 번호 단');
  assert.equal(model.complete,true);
  assert.equal(model.fixedRows,8);
  assert.deepEqual(model.sections[0].rows.slice(1,-1).map(row=>[row.local,row.face,row.pages[0]]),[
    [1,'RS',1],[2,'WS',1],[3,'RS',2],[4,'WS',2],[5,'RS',2],[6,'WS',2],[7,'RS',2],[8,'WS',2],
  ]);
  assert.deepEqual(model.sections[0].rows[7].cells,['purl','purl','knit','knit']);
});

test('고정 반복 범위가 불명확하면 다음 번호 단을 추측하지 않음', () => {
  const model = buildGeneric([
    'Pattern\nCast on 4 stitches.\nRow 1 (RS): K4\nRow 2 (WS): P4',
    'Repeat Rows 1–3 twice.\nRow 9 (RS): K4\nBind off all stitches.',
  ], '공통','범위 확인');
  assert.equal(model.complete,false);
  assert.deepEqual(model.sections[0].rows.map(row=>row.local),[0,1,2]);
  assert.match(model.sections[0].issues[0].message,/반복할 단/);
});

test('평면 단과 원형 라운드의 반복 범위를 섞지 않음', () => {
  const model = buildGeneric([
    'Pattern\nCast on 4 stitches.\nRow 1 (RS): K4\nRow 2 (WS): P4\nRepeat rounds 1–2 twice.',
  ], '공통','반복 범위 확인');
  assert.deepEqual(model.sections[0].rows.map(row=>row.local),[0,1,2]);
  assert.match(model.sections[0].issues[0].message,/반복할 단/);
});

test('코잡기와 원형 연결이 같은 줄인 경우 길이 반복의 원형 방향 유지', () => {
  const model = buildGeneric([
    'Pattern\nCast on 4 stitches. Place a marker and join in the round, being careful not to twist stitches.\n' +
    'Continue in stockinette until 4 inches.\nBind off all stitches.',
  ], '공통','원형 연결');
  assert.equal(model.complete,true);
  assert.equal(model.sections[0].repeat.mode,'round');
  assert.match(model.sections[0].notes[0],/시작점을 표시/);
});

test('원형 연결 뒤에 뜨는 지시가 붙으면 확인할 단으로 유지', () => {
  const model = buildGeneric([
    'Pattern\nCast on 4 stitches.\nJoin in the round and knit 2 rounds.\nRnd 1: K4\nBind off all stitches.',
  ], '공통','원형 연결 확인');
  assert.equal(model.complete,false);
  assert.equal(model.fixedRows,0);
  assert.match(model.sections[0].issues[0].message,/서술 지시/);
});

test('빈 PDF와 짧은 반복 푸터만 있는 PDF에서 가짜 단을 생성하지 않음', () => {
  for (const pages of [['',''],['scanner footer','scanner footer']]) {
    const model = buildGeneric(pages,'공통','스캔');
    assert.equal(model.complete,false);
    assert.equal(model.fixedRows,0);
    assert.match(model.sections[0].issues[0].message,/텍스트가 부족/);
  }
  assert.equal(supportsPaste(['Row 1 (RS): K4']),false);
  assert.equal(supportsPaste(['Cast on 4 stitches.\nRow 1 (RS): K4']),true);
});

test('사이즈별로 나뉜 설명에서 선택한 구간만 그리기', () => {
  const pages = [
    'Pattern\nSize S\nCast on 4 stitches.\nRow 1 RS: K4\nBind off all stitches.',
    'Size L\nCast on 8 stitches.\nRow 1 RS: K8\nBind off all stitches.',
  ];
  assert.deepEqual(identify(pages).sizes,['S','L']);
  const model = buildGeneric(pages,'L','사이즈 도안');
  assert.equal(model.complete,true);
  assert.deepEqual(model.sections[0].rows.map(row => [row.after,row.pages[0]]),[[8,2],[8,2],[0,2]]);
});

test('구간 안의 사이즈 제목이 다음 공통 구간을 가리지 않음', () => {
  const pages = ['Pattern\nBack\nSize S\nCast on 4 stitches.\nRow 1 RS: K4\nBind off all stitches.\n' +
    'Size L\nCast on 8 stitches.\nRow 1 RS: K8\nBind off all stitches.\nFront\n' +
    'Cast on 3 stitches.\nRow 1 RS: K3\nBind off all stitches.\nFinishing\nWeave in all ends.'];
  const model = buildGeneric(pages,'S','선택 사이즈');
  assert.deepEqual(model.sections.map(part=>part.title),['Back','Front','Finishing']);
  assert.equal(model.sections[0].rows[0].after,4);
});

test('동시 늘림과 일부 코막음은 원문 확인으로 남김', () => {
  const model = buildGeneric(['Pattern\nCast on 4 stitches.\n' +
    'Knit every round until 4 inches, increasing at both ends every 8th round.\n' +
    'Bind off all stitches except the last 2.'],'공통','늘림 지시');
  assert.equal(model.complete,false);
  assert.equal(model.sections[0].repeat,undefined);
  assert.equal(model.sections[0].rows.length,1);
  assert.ok(model.sections[0].issues.length>=2);
});

test('시작 코수가 있을 때 이름 붙은 첫 단을 읽고 코막음 뒤는 중단', () => {
  const model = buildGeneric(['Pattern\nCast on 4 stitches.\nNext Row (RS): K4\nRow 2 (WS): P4\n' +
    'Bind off all stitches.\nNext Row (RS): K4'],'공통','순서 확인');
  assert.equal(model.complete,false);
  assert.deepEqual(model.sections[0].rows.map(row=>row.local),[0,1,2,0]);
  assert.match(model.sections[0].issues[0].message,/코막음 이후/);
});

test('한글 시작 코수, 정해진 반복과 실측을 같은 방식으로 해석', () => {
  const model = buildGeneric(['뜨는 법\n뒤판\n6코를 잡습니다.\n1단 (겉면): 겉6\n2단 (안면): 안6\n' +
    '1–2단을 2번 더 반복합니다.\n메리야스뜨기로 10cm가 될 때까지 뜨고 안면에서 마칩니다.\n' +
    '모든 코를 막습니다.'],'공통','한글 도안');
  assert.equal(model.complete,true);
  assert.equal(model.fixedRows,6);
  assert.equal(model.sections[0].repeat.lengthLabel,'10 cm');
  assert.equal(model.sections[0].repeat.endFace,'WS');
});

test('코잡기의 실을 보존하고 같은 줄의 후속 작업을 건너뛰지 않음', () => {
  const model = buildGeneric(['Pattern\nWith Yarn B, cast on 8 stitches; knit 2 rows.\nRow 1 (RS): K8\nBind off all remaining stitches.'],
    '공통','코잡기');
  assert.equal(model.complete,false);
  assert.equal(model.fixedRows,0);
  assert.deepEqual(model.sections[0].rows[0].colors,Array(8).fill('B'));
  assert.match(model.sections[0].issues[0].message,/이어지는 지시/);
});

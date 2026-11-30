const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('./chart-core.js');
const {identify,build,columnCut,readScan} = require('./written-vintage.js');

const babyText = [
  'Back: With a smaller needle, cast on 30 (38:46:54).',
  'Front: With a smaller needle, cast on 32 (40:48:56). Inc. 1.',
  '1st row: P1 (5:9:13), * knit into the back of the 2nd st, work the first, slip the pair off,',
  'k. into the back of the next st, knit into the front of the 2nd st, work the first,',
  'slip the pair off, P8, repeat from * ending P1 (5:9:13).',
  '2nd row: K1 (5:9:13), * P5, K8, repeat from * to 6 (10:14:18) sts, P5, K1 (5:9:13).',
  'Sleeves: With a smaller needle, cast on 21 (25:29:33).',
].join('\n');

test('구식 단 표기와 네 사이즈의 꽈배기 기본 단을 앞판 코수에 대조', () => {
  const pages = ['',babyText];
  const identified = identify(pages);
  assert.deepEqual(identified.sizes,['32','34','36','38']);
  for (const [size,width] of identified.sizes.map((size,index)=>[size,33+index*8])) {
    const result = build(pages,size,{core});
    assert.equal(result.complete,false);
    assert.equal(result.fixedRows,2);
    const [first,second] = result.sections.find(item=>item.key==='vintage-front-cable').rows;
    assert.deepEqual(first.pages,[2]);
    assert.equal(first.after,width);
    assert.equal(first.cells.filter(cell=>cell==='C2F-TBL').length,6);
    assert.equal(first.cells.filter(cell=>cell==='ktbl').length,3);
    assert.equal(second.after,width);
  }
  const uncertain = build(['',babyText.replace('ending P1 (5:9:13)','ending P2 (5:9:13)')],'32',{core});
  assert.equal(uncertain.fixedRows,0);
  assert.equal(uncertain.sections.at(-1).issues[0].page,2);
});

const bernatText = [
  'Style 1478 synthetic yoke example.',
  'Yoke pattern stitch:',
  'Row 1: * P2, K2, repeat, ending P2.',
  'Row 2: * K2, P2, repeat, ending K2.',
  'Row 3: * P2, hold 2 stitches in front, K next 2 sts, P next 2 sts, K 2 sts from hold (twist st), repeat, ending P2.',
  'Rows 4, 6, 8 and 10: repeat Row 2. Rows 5, 7 and 9: repeat Row 1.',
  'Row 11: P2, K2, P2, * work twist st on next 6 sts, P2, repeat, ending K2, P2.',
  'Rows 12, 14 and 16: repeat Row 2. Rows 13 and 15: repeat Row 1.',
  'Back: With a smaller needle, cast on 15 (23-31) sts. P next row, inc to 18 (26-34) sts. Yoke: continue.',
  'Left front: With a smaller needle, cast on 11 (15 19) sts.',
].join('\n');

test('번호 단과 건너뛴 짝수·홀수 단을 합쳐 요크의 교차 위치를 검증', () => {
  const pages = [...Array(10).fill(''), bernatText];
  const result = build(pages,'12',{core});
  assert.equal(result.complete,false);
  assert.equal(result.fixedRows,16);
  const {rows} = result.sections.find(item=>item.key==='vintage-back-yoke');
  assert.deepEqual(rows.map(row=>row.after),Array(16).fill(18));
  assert.equal(rows[2].spans.filter(span=>span===6).length,2);
  assert.equal(rows[10].spans.filter(span=>span===6).length,1);
  assert.notDeepEqual(rows[2].spans,rows[10].spans);
  const cropped = build([...pages.slice(0,10),bernatText.replace('Rows 13 and 15: repeat Row 1.','')],'12',{core});
  assert.equal(cropped.fixedRows,10);
});

test('고무뜨기 두 단을 시작 코수의 예시로 유지하고 고정 단수에서는 제외', () => {
  const text = bernatText.replace('Yoke pattern stitch:', [
    'Rib pattern stitch (back and sleeves):',
    'Row 1: K3 (1-5), * P3, K9, repeat from * ending P3, K3 (1-5).',
    'Row 2: P3 (1-5), * K3, P9, repeat from * ending K3, P3 (1-5).',
    'Yoke pattern stitch:',
  ].join('\n')).replace('cast on 15 (23-31)','cast on 21 (29-37)');
  const result = build([...Array(10).fill(''),text],'12',{core});
  const rib = result.sections.find(item=>item.key==='vintage-back-rib');
  assert.deepEqual(rib.rows.map(row=>[row.after,row.sample]),[[21,true],[21,true]]);
  assert.equal(result.fixedRows,16);
});

test('검증한 책 파일에서만 인쇄 쪽을 PDF의 실제 이동 대상으로 연결', () => {
  const book = [...Array(10).fill(''),bernatText,...Array(25).fill('')];
  const named = build(book,'12',{core,title:'BernatBook35'});
  assert.deepEqual(named.sections.at(-1).issues.map(item=>item.page),[11,19]);
  const other = build(book,'12',{core,title:'Style extract'});
  assert.deepEqual(other.sections.at(-1).issues.map(item=>item.page),[11]);
  assert.match(other.sections.at(-1).issues[0].message,/인쇄된 17쪽/);
});

function pixels(width,height,withGap) {
  const data = new Uint8ClampedArray(width*height*4).fill(255);
  for (let y=60; y<height-50; y++) for (let x=45; x<width-45; x++) {
    if (y%12<4 && (!withGap || x<width/2-16 || x>width/2+16)) {
      data[(y*width+x)*4]=data[(y*width+x)*4+1]=data[(y*width+x)*4+2]=0;
    }
  }
  return data;
}

test('두 열 사이의 뚜렷한 빈 여백만 분리', () => {
  const {width,height} = {width:600,height:480};
  assert.ok(Math.abs(columnCut(width,height,pixels(width,height,true))-width/2)<12);
  assert.equal(columnCut(width,height,pixels(width,height,false)),null);
});

test('두 열 인식 결과를 순서대로 조합하며 신뢰도 부족 시 별도 인식을 포기', async () => {
  const {width,height} = {width:600,height:480};
  const context = {getImageData:()=>({data:pixels(width,height,true)}),drawImage(){}};
  const results = [
    {text:'knit a synthetic row for testing. '.repeat(7),confidence:92},
    {text:'purl a synthetic row for testing. '.repeat(7),confidence:91},
  ];
  const canvas = {width,height,getContext:()=>context,ownerDocument:{createElement:()=>({getContext:()=>context})}};
  const modes = [];
  let index=0;
  const worker = {
    setParameters(setting){modes.push(setting.tessedit_pageseg_mode);},
    recognize(){return {data:results[index++]};},
  };
  assert.equal(await readScan(worker,canvas),results.map(result=>result.text.trim()).join('\n\n'));
  assert.deepEqual(modes,[6,3]);
  index=0;
  results[1].confidence=62;
  assert.equal(await readScan(worker,canvas),null);
  assert.deepEqual(modes,[6,3,6,3]);
});

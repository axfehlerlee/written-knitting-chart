(() => {
'use strict';

const profiles = {
  front: {sizes: ['32', '34', '36', '38'], title: '앞판 꽈배기 스캔'},
  yoke: {sizes: ['12', '14', '16'], title: '뒤판 요크 스캔'},
};
const scanLayouts = new Map([
  ['573b658d8cc66ff739da4f9c99c0ab25a2f47bab21ca40d817961bdfc85212e4', {kind:'front',page:2}],
  ['d695416899ca62416e42925420be45e15fad5c5f9b17e5288dce058cdd42371a', {kind:'yoke',page:11,printedContinuation:17,continuationPage:19}],
]);
const vector = String.raw`(\d+)(?:\s*\(\s*(\d+(?:\s*[:,;\-]\s*\d+|\s+\d+)*)\s*\))?`;
const rowTitle = number => new RegExp(
  String.raw`(?:\brow\s*${number}\b|\b${number}${number === 1 ? 'st' : number === 2 ? 'nd' : 'rd'}\s+row\b)\s*(?:\([^)]{1,30}\)\s*)?[.:\-]+\s*`,
  'i');

function clean(text) {
  return text.normalize('NFKC').replace(/[‐‑–—−]/g, '-').replace(/[’‘]/g, "'")
    .replace(/\b([a-z]{2,})-\s*\n\s*([a-z]{2,})\b/gi, '$1$2')
    .replace(/\b[Iil]st\b(?=\s+row)/g, '1st').replace(/\s+/g, ' ').trim();
}

function countVector(read, total, index) {
  if (!read) return null;
  const values = [Number(read[1]), ...(read[2]?.match(/\d+/g) ?? []).map(Number)];
  return values.length === total && values.every(value => value >= 1 && value <= 500) ? values[index] : null;
}

function locate(pages, sourceKey) {
  const known = scanLayouts.get(sourceKey);
  if (known && pages.length >= (known.continuationPage ?? known.page)) return known;
  for (const [index,page] of pages.entries()) {
    const text = clean(page);
    if (/\bfront\s*[.:]\s*(?:[-–—]|with|using|size)/i.test(text)
      && /\bback\s+(?:of\s+)?(?:the\s+)?2nd\s+st\b/i.test(text)
      && /\bfront\s+(?:of\s+)?(?:the\s+)?2nd\s+st\b/i.test(text)) return {kind:'front',page:index+1};
    if (/\byoke\s+pattern\s+stitch\s*:/i.test(text) && /\brow\s*11\s*:/i.test(text)
      && /\b(?:blouse\s+)?back\s*[.:].{0,130}\bcast\s+on\s+\d/i.test(text)) return {kind:'yoke',page:index+1};
  }
  return null;
}

function identify(pages, {sourceKey} = {}) {
  const layout = locate(pages,sourceKey);
  const profile = layout && profiles[layout.kind];
  return profile ? {sizes:profile.sizes.slice(),title:profile.title} : null;
}

function issue(page, message) {
  return {page, message};
}

function section(key, title, page, rows, notes = [], issues = []) {
  return {key, title, pages: [page], rows, notes, ...(issues.length ? {issues} : {})};
}

function castOn(page, width) {
  return {local: 0, label: '코잡기', pages: [page], before: 0, after: width, cells: Array(width).fill('document-cast-on')};
}

function pieceAt(text, name, stop) {
  const heading = new RegExp(String.raw`(?:^|\s)${name}\s*[.:]\s*[-:]?\s*`, 'ig');
  const match = [...text.matchAll(heading)].find(item => /\bcast\s+on\s+\d/i.test(text.slice(item.index,item.index+125)));
  if (!match) return '';
  const rest = text.slice(match.index);
  const tail = stop && new RegExp(String.raw`\s+${stop}\s*[.:]\s*[-:]?\s*`, 'i').exec(rest.slice(match[0].length));
  return tail ? rest.slice(0, match[0].length + tail.index) : rest;
}

function castWidth(text, sizes, index) {
  const cast = new RegExp(String.raw`\bcast\s+on\s+${vector}`, 'i').exec(text);
  return countVector(cast, sizes, index);
}

function workedRows(core, pageCount, page, size, width, operations) {
  const rows = operations.map((op, n) => `무늬 | ${page} | ${n + 1} | ${n % 2 ? 'WS' : 'RS'} | ${op}`).join('\n');
  return core.draft({pageCount, size, title: '스캔 원문 대조', rows, startStitches: width}).pieces[0].rows
    .map(({label, ...row}) => row);
}

function frontCable(text, sizes, index, cast, settings) {
  const first = rowTitle(1).exec(text);
  const second = rowTitle(2).exec(text.slice((first?.index ?? 0) + (first?.[0].length ?? 0)));
  if (!first || !second || !cast) return [];
  const setup = text.slice(0, first.index);
  const firstText = text.slice(first.index + first[0].length, first.index + first[0].length + second.index);
  const secondText = text.slice(first.index + first[0].length + second.index + second[0].length);
  const leading = operation => new RegExp(String.raw`^${operation}\.?\s*${vector}`, 'i');
  const edge = countVector(leading('p').exec(firstText), sizes, index);
  const purlEdgeEnd = countVector([...firstText.matchAll(new RegExp(String.raw`\bp\.?\s*${vector}`, 'gi'))].at(-1),sizes,index);
  const knitEdge = countVector(leading('k').exec(secondText), sizes, index);
  const reversedEnd = new RegExp(String.raw`\bp\.?\s*5\s*,\s*k\.?\s*${vector}\s*[.;]`, 'i');
  const knitEdgeEnd = countVector(reversedEnd.exec(secondText), sizes, index);
  const tail = new RegExp(String.raw`\b(?:to\s+(?:the\s+)?(?:last\s+)?)${vector}\s+st(?:s|itches)\b`, 'i');
  const tailCount = countVector(tail.exec(secondText), sizes, index);
  const hasIncrease = /\binc\.?\s*1\b/i.test(setup);
  const backLoop = /\bback\b[^,.]{0,25}\b2nd\s+st/i.exec(firstText);
  const frontLoop = /\bfront\b[^,.]{0,25}\b2nd\s+st/i.exec(firstText);
  const hasMiddle = backLoop && frontLoop && backLoop.index < frontLoop.index
    && /\bk\.?[^,.]{0,22}\bback\b[^,.]{0,24}\bnext\s+st/i.test(firstText.slice(backLoop.index, frontLoop.index));
  const hasPurlEight = /\bp\.?\s*8\s*,\s*rep/i.test(firstText);
  const hasReverse = /\*\s*p\.?\s*5\s*,\s*k\.?\s*8\s*,\s*rep/i.test(secondText);
  const width = cast + 1;
  const repeats = (width - 2 * edge - 5) / 13;
  if (!edge || edge !== purlEdgeEnd || edge !== knitEdge || edge !== knitEdgeEnd || tailCount !== edge + 5
      || !hasIncrease || !hasMiddle || !hasPurlEight || !hasReverse || !Number.isInteger(repeats) || repeats < 1) return [];
  return workedRows(settings.core, settings.pageCount, settings.page, settings.size, width, [
    `P${edge}, [C2F-TBL, KTBL, C2B, P8] ${repeats} times, C2F-TBL, KTBL, C2B, P${edge}`,
    `K${edge}, [P5, K8] ${repeats} times, P5, K${edge}`,
  ]);
}

function backYoke(text, sizes, index) {
  const heading = /\byoke\s+pattern\s+stitch\s*:/i.exec(text);
  if (!heading) return {back: '', width: null, operations: []};
  const definition = text.slice(heading.index + heading[0].length);
  const back = pieceAt(definition, 'back', '(?:left\s+)?front');
  if (!back) return {back, width: null, operations: []};
  const yokeStart = /\byoke\s*:/i.exec(back);
  const beforeYoke = yokeStart ? back.slice(Math.max(0,yokeStart.index-105),yokeStart.index).trim() : '';
  const width = countVector(new RegExp(
    String.raw`\bto\s*${vector}\s*st(?:s|itches)\s*[.,;]?$`, 'i').exec(beforeYoke), sizes, index);
  const first = /\brow\s+1\s*:\s*\*?\s*p\.?\s*2\s*,\s*k\.?\s*2\s*,[^.]{0,75}\bending\s+p\.?\s*2\b/i;
  const second = /\brow\s+2\s*:\s*\*?\s*k\.?\s*2\s*,\s*p\.?\s*2\s*,[^.]{0,75}\bending\s+k\.?\s*2\b/i;
  const cable = /\brow\s+3\s*:\s*\*?\s*p\.?\s*2\s*,[^.]{0,150}\bfront\b[^.]{0,85}\bk\.?\s+next\s+2\s+sts?\s*,\s*p\.?\s+next\s+2\s+sts?\s*,\s*k\.?\s+2\s+sts?\s+from\b[^.]{0,40}\btwist\s+st\b[^.]{0,65}\bending\s+p\.?\s*2\b/i;
  const offset = /\brow\s+11\s*:\s*(.+?)(?=\brows\s+12\b)/i.exec(definition)?.[1] ?? '';
  const offsetCable = /^p\.?\s*2\s*,\s*k\.?\s*2\s*,\s*p\.?\s*2\s*,[^.]{0,25}\btwist\s+st\.?\s+on\s+(?:the\s+)?next\s+6\s+sts?\.?\s*,\s*p\.?\s*2\s*,[\s\S]{0,75}\bk\.?\s*2\s*,\s*p\.?\s*2\b/i;
  const repeats = [...definition.matchAll(/\brows\s+(\d+(?:\s*(?:,|and|&)\s*\d+)+)\s*:\s*repeat\s+row\s+([12])\b/gi)];
  const repeatNumber = (numbers,target) => repeats.some(([,list,row]) => row===target && list.match(/\d+/g).join(',')===numbers);
  const ordinary = (width - 2) / 4;
  const motifs = (width - 2) / 8;
  if (!width || !Number.isInteger(ordinary) || !Number.isInteger(motifs) || motifs < 2
      || !first.test(definition) || !second.test(definition) || !cable.test(definition)) return {back, width, operations: []};
  const odd = `[P2, K2] ${ordinary} times, P2`;
  const even = `[K2, P2] ${ordinary} times, K2`;
  const crossing = `[P2, X2/4F-K2P2K2] ${motifs} times, P2`;
  const operations = [odd, even, crossing];
  if (repeatNumber('4,6,8,10','2') && repeatNumber('5,7,9','1')) {
    operations.push(even, odd, even, odd, even, odd, even);
  }
  if (operations.length === 10 && offsetCable.test(offset)
      && repeatNumber('12,14,16','2') && repeatNumber('13,15','1')) {
    operations.push(`P2, K2, P2, [X2/4F-K2P2K2, P2] ${motifs - 1} times, K2, P2`, even, odd, even, odd, even);
  }
  return {back, width, operations};
}

function backRib(text, sizes, index, width) {
  const definitions = text.slice(0,text.search(/\byoke\s+pattern\s+stitch\s*:/i));
  const heading = /\brib\s+pattern\s+stitch\b[^.:]{0,24}\bback\b[^.:]{0,20}\bsleeves\b[^.:]{0,10}:/i.exec(definitions);
  if (!heading || !width) return [];
  const body = definitions.slice(heading.index + heading[0].length);
  const one = rowTitle(1).exec(body);
  if (!one) return [];
  const start = body.slice(one.index + one[0].length);
  const two = rowTitle(2).exec(start);
  if (!two) return [];
  const first = start.slice(0,two.index);
  const second = start.slice(two.index + two[0].length);
  const read = (line, main, opposite) => {
    const initial = countVector(new RegExp(String.raw`^${main}\.?\s*${vector}`, 'i').exec(line),sizes,index);
    const end = countVector(new RegExp(String.raw`\bending\s+${opposite}\.?\s*3\s*,\s*${main}\.?\s*${vector}`, 'i').exec(line),sizes,index);
    const repeat = new RegExp(String.raw`\*\s*${opposite}\.?\s*3\s*,\s*${main}\.?\s*9\s*,\s*rep`, 'i');
    return initial && initial===end && repeat.test(line) ? initial : null;
  };
  const edge = read(first,'k','p');
  const reverse = read(second,'p','k');
  const repeats = (width - 2*edge - 3)/12;
  if (!edge || reverse!==edge || !Number.isInteger(repeats) || repeats<1) return [];
  return [`K${edge}, [P3, K9] ${repeats} times, P3, K${edge}`,`P${edge}, [K3, P9] ${repeats} times, K3, P${edge}`];
}

function build(pages, size, {sourceKey, core} = {}) {
  const layout = locate(pages,sourceKey);
  if (!layout) return null;
  const {kind,page,continuationPage} = layout;
  const {sizes} = profiles[kind];
  const index = sizes.indexOf(size);
  if (index < 0) return null;
  const text = clean(pages[page - 1] ?? '');
  const sections = [];
  let fixedRows = 0;
  const addCast = (key, label, text) => {
    const width = castWidth(text, sizes.length, index);
    if (width) sections.push(section(key, label, page, [castOn(page,width)]));
    return width;
  };
  if (kind === 'front') {
    const back = pieceAt(text, 'back', 'front');
    const front = pieceAt(text, 'front', 'sleeves?');
    const sleeve = pieceAt(text, 'sleeves?');
    addCast('vintage-back-start','뒤판 시작',back);
    const width = addCast('vintage-front-start','앞판 시작',front);
    const rows = frontCable(front,sizes.length,index,width,{core,pageCount:pages.length,page,size});
    if (rows.length) {
      fixedRows += rows.length;
      sections.push(section('vintage-front-cable','앞판 기본 꽈배기 무늬',page,rows,
        ['준비 구간에서 1코를 늘린 다음 시작하는 무늬입니다. 옆선 늘림 이전의 기본 2단을 보여 줍니다.']));
    }
    addCast('vintage-sleeve-start','소매 시작',sleeve);
  } else {
    const back = backYoke(text,sizes.length,index);
    const cast = addCast('vintage-back-start','뒤판 시작',back.back);
    const ribs = backRib(text,sizes.length,index,cast);
    if (ribs.length) {
      const rows = workedRows(core,pages.length,page,size,cast,ribs).map(row=>({...row,sample:true}));
      sections.push(section('vintage-back-rib','뒤판 늘림 전 고무뜨기 무늬',page,rows,
        ['코잡기 코수에서 시작하는 기본 2단입니다. 길이 지시와 늘림을 반영한 고정 단수에는 포함하지 않습니다.']));
    }
    if (back.operations.length) {
      const rows = workedRows(core,pages.length,page,size,back.width,back.operations);
      fixedRows += rows.length;
      sections.push(section('vintage-back-yoke','뒤판 요크 기본 꽈배기 무늬',page,rows,
        ['요크 시작 코수에 적용한 기본 무늬입니다. 길이와 어깨 성형을 반영한 총 단수는 원문에서 확인합니다.']));
    }
    addCast('vintage-front-start','앞판 한쪽 시작',pieceAt(text,String.raw`left\s+front`,String.raw`right\s+front`));
    addCast('vintage-sleeve-start','소매 시작',pieceAt(text,'sleeves?'));
  }
  const message = sections.length
    ? '확인한 코잡기와 기본 무늬를 표시했습니다. 준비단의 길이, 몸판·소매 성형과 마무리는 원문에서 대조해 주세요.'
    : '이 쪽은 이미지로 된 원문입니다. 영어 스캔 글자 읽기로 인식한 글을 원문과 대조한 뒤 적용해 주세요.';
  const printed = layout.printedContinuation ?? text.match(/\bcontinued on page\s+(\d+)\b/i)?.[1];
  const continuation = printed ? '이후 지시는 책에 인쇄된 '+printed+'쪽으로 이어집니다.' : '';
  const issues = [issue(page,!continuationPage && continuation ? message+' '+continuation : message)];
  if (continuationPage) issues.push(issue(continuationPage,continuation));
  const review = section('vintage-review','스캔 원문 확인',page,[],[],issues);
  if (continuationPage) review.pages.push(continuationPage);
  sections.push(review);
  return {sections, fixedRows, complete: false};
}

function columnCut(width, height, rgba) {
  if (width < 350 || height < 300) return null;
  const bins = 80;
  const projection = new Array(bins).fill(0);
  for (let y = Math.floor(height * .12); y < height * .91; y += 2) {
    for (let x = 0; x < width; x += 2) {
      const at = (y * width + x) * 4;
      if (rgba[at + 3] > 100 && Math.max(rgba[at], rgba[at + 1], rgba[at + 2]) < 145) projection[Math.floor(x * bins / width)]++;
    }
  }
  const mean = (from, to) => projection.slice(from,to).reduce((sum,value) => sum + value,0) / (to - from);
  const left = Math.floor(bins * .38), right = Math.ceil(bins * .62);
  let candidate = null;
  for (let start = left; start <= right; start++) {
    const shoulder = Math.min(mean(start - 10,start - 3),mean(start + 4,start + 11));
    if (shoulder < height * width / 50000 || projection[start] > shoulder * .12) continue;
    let end = start + 1;
    while (end <= right && projection[end] <= shoulder * .12) end++;
    const midpoint = (start + end) / 2;
    const score = (end - start) - Math.abs(midpoint - bins / 2) / bins;
    if (!candidate || score > candidate.score) candidate = {midpoint,score};
    start = end - 1;
  }
  return candidate ? Math.round(candidate.midpoint * width / bins) : null;
}

async function readScan(worker, canvas) {
  const {width,height} = canvas;
  const context = canvas.getContext('2d');
  if (!context) return null;
  const cut = columnCut(width,height,context.getImageData(0,0,width,height).data);
  if (cut === null) return null;
  const columns = [];
  try {
    await worker.setParameters({tessedit_pageseg_mode: 6});
    for (const [left,right] of [[0,cut],[cut,width]]) {
      const column = canvas.ownerDocument.createElement('canvas');
      column.width = right - left;
      column.height = height;
      column.getContext('2d').drawImage(canvas,left,0,column.width,height,0,0,column.width,height);
      const {data} = await worker.recognize(column);
      const draft = data.text?.trim() ?? '';
      if (draft.length < 150 || data.confidence < 65 || !/\b(?:cast|stitches|sts|row|yarn|knit|purl)\b/i.test(draft)) return null;
      columns.push(draft);
    }
    return columns.join('\n\n');
  } finally {
    await worker.setParameters({tessedit_pageseg_mode: 3});
  }
}

const api = {identify, build, columnCut, readScan};
if (typeof module === 'object' && module.exports) module.exports = api;
else window.WrittenVintage = api;
})();

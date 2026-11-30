(() => {
'use strict';

const vector = '(\\d+(?:\\s*\\(\\s*\\d+(?:\\s*,\\s*\\d+)*\\s*\\))?)';
const stitches = '(?:stitches|stitch|sts?\\.?)';
const yarnPrefix = '(?:With|Using)\\s+(?:Yarn|Colou?r)\\s+([A-Z])\\s*,\\s*';
const setupHeading = /^Set[- ]?Up Row\s*\(\s*(?:wrong side|WS)\s*\)\s*:/im;
const repeatHeading = /^Repeat Rows?\s+1\s*-\s*4\s+until\b/im;
const steps = [
  ['setup', '코잡기와 준비단'],
  ['stripes', '가운데 줄임 배색 반복'],
  ['corner', '모서리 줄임과 마커 빼기'],
  ['edge', '가장자리 코줍기와 코막음'],
  ['finish', '마무리'],
];

function normalize(pages) {
  return pages.map(page => page.normalize('NFKC').replace(/[‐‑‒–—]/g, '-').replace(/[^\S\r\n]+/g, ' '));
}

function find(pages, pattern, firstPage = 0) {
  for (let i = firstPage; i < pages.length; i++) {
    const match = pages[i].match(pattern);
    if (match) return {match, page: i+1, start: match.index};
  }
  return null;
}

function documentSizes(pages, castCount) {
  const sizeCount = castCount.match(/\d+/g).length;
  if (sizeCount === 1) return ['공통'];
  const sizing = find(pages, /^\s*SIZES?\s*:?\s*\r?\n\s*(\S[^\n]*)$/im);
  const labels = sizing?.match[1].replace(/[()]/g, ',').split(',').map(label => label.trim()).filter(Boolean);
  return labels?.length === sizeCount && new Set(labels).size === sizeCount
    && labels.every(label => /^[\p{L}\d][\p{L}\d\. /+-]{0,24}$/u.test(label))
    ? labels : Array.from({length:sizeCount}, (_, index) => '사이즈 ' + (index+1));
}

function locate(pages) {
  const input = normalize(pages);
  const cast = find(input, new RegExp('^\\s*' + yarnPrefix + 'cast on\\s+' + vector + '\\s+' + stitches, 'im'));
  if (!cast) return null;
  const setup = find(input, setupHeading, cast.page - 1);
  const repeat = find(input, repeatHeading, cast.page - 1);
  if (!setup || !repeat || setup.page !== repeat.page || setup.start >= repeat.start
    || !/\b(?:center(?:ed)? double decrease|s2kp|sl2[ -]k1[ -]p2sso|cdd)\b/i.test(input[repeat.page-1])) return null;
  const text = input[repeat.page-1];
  const start = text.slice(setup.start, repeat.start).search(/^\s*Row\s+1\b/im);
  if (start < 0) return null;
  return {input, cast, setup, repeat, start: setup.start + start, sizes: documentSizes(input, cast.match[2])};
}

function countFor(value, sizeIndex, sizeTotal) {
  const counts = value?.match(/\d+/g)?.map(Number) ?? [];
  const width = counts[sizeIndex];
  if (counts.length !== sizeTotal || !Number.isInteger(width) || width < 1 || width > 800) {
    throw Error('사이즈별 코수를 확인해 주세요.');
  }
  return width;
}

function stitchRow(local, face, page, before, after, segments, label, marker) {
  const cells = segments.flatMap(([width, stitch]) => Array(width).fill(stitch));
  const colors = segments.flatMap(([width,, yarn]) => Array(width).fill(yarn ?? null));
  return {local, face, pages:[page], before, after, cells, colors,
    ...(label && {label}), ...(marker !== undefined && {markers:[marker]})};
}

function section(index, page, rows, notes, issues) {
  const [key,title] = steps[index];
  return {key:'miter-' + key, title,
    pages:[...new Set([page, ...rows.flatMap(row => row.pages)])], rows, notes, ...(issues?.length && {issues})};
}

function expectedMiter(row, before, marker, face) {
  if (row.face !== face || row.after !== before - (face === 'RS' ? 2 : 0)
    || row.markers?.length !== 1 || row.markers[0] !== marker - (face === 'RS' ? 1 : 0)) return null;
  const position = face === 'RS' ? before - 3 : 0;
  const worked = row.colors?.[1];
  const slipped = row.colors?.[position];
  if (!worked || !slipped || row.cells.some((code, index) => code !== (index === position ? 'slip'
    : face === 'WS' ? 'purl' : index === marker ? 'cdd' : 'knit'))
    || row.colors.some((color, index) => color !== (index === position ? slipped : worked))) return null;
  return {worked, slipped};
}

function stripeTemplate(document, core) {
  const {input, start, repeat} = document;
  const selection = {page:repeat.page, start, end:Math.max(start, repeat.start-1)};
  const result = core.extract(input, '공통', selection);
  if (result.pending.length || !result.rows) throw Error('중심 줄임 반복의 단 구분을 확인해 주세요.');
  const samples = [[29,11], [37,14]];
  const templates = samples.map(([stitches, initialMarker]) => {
    const draft = core.draft({size:'공통', rows:result.rows, pageCount:input.length, startStitches:stitches, markers:[initialMarker]});
    const rows = draft.pieces[0]?.rows ?? [];
    if (rows.length !== 4) throw Error('네 단 반복의 코 순서를 확인해 주세요.');
    let before = stitches, marker = initialMarker;
    return rows.map((row, index) => {
      const spec = expectedMiter(row, before, marker, index % 2 === 0 ? 'RS' : 'WS');
      if (!spec) throw Error('중심 줄임과 마커 옮김이 네 단 반복의 코수와 맞지 않아요.');
      before = row.after;
      marker = row.markers[0];
      return spec;
    });
  });
  if (JSON.stringify(templates[0]) !== JSON.stringify(templates[1])) throw Error('배색 반복의 코 위치를 확인해 주세요.');
  return templates[0];
}

function flatKnit(local, face, page, width, color, pad, marker, label, slippedColor = color) {
  const segment = face === 'WS' ? [[1,'slip',slippedColor], [width-1,'purl',color]]
    : [[width-1,'knit',color], [1,'slip',slippedColor]];
  return stitchRow(local, face, page, width, width, [[pad,null], ...segment, [pad,null]], label,
    marker === undefined ? undefined : pad + marker);
}

function decrease(local, page, width, marker, activeYarns, pad, move) {
  if (marker < 1 || width - marker < 4) throw Error('중심 줄임 앞에 필요한 코수가 부족해요.');
  const {worked,slipped} = activeYarns;
  return stitchRow(local, 'RS', page, width, width-2,
    [[pad,null], [marker,'knit',worked], [1,'cdd',worked], [width-marker-4,'knit',worked],
      [1,'slip',slipped], [pad,null]],
    undefined, move ? pad + marker - 1 : undefined);
}

function nextRows(input, firstPage) {
  return input.slice(firstPage-1).flatMap((page, index) => {
    const matches = [...page.matchAll(/^\s*Next Row\s*\(\s*(right side|wrong side|rs|ws)?\s*\)\s*:\s*/gim)];
    return matches.map((match, position) => ({
      face:/^(?:right side|rs)$/i.test(match[1]) ? 'RS' : 'WS',
      tail:page.slice(match.index + match[0].length,matches[position+1]?.index).trim().replace(/\s+/g,' '),
      page:firstPage+index,
    }));
  });
}

function buildMiter(document, size, core) {
  const {input,cast,setup,repeat,start,sizes} = document;
  const index = sizes.indexOf(size);
  if (index < 0) return null;
  const take = value => countFor(value,index,sizes.length);
  const startWidth = take(cast.match[2]);
  const startColor = cast.match[1].toUpperCase();
  const sections = [];
  let fixedRows = 0;
  let current = 0;
  let page = setup.page;
  try {
    const setupText = input[setup.page-1].slice(setup.start,start).trim().replace(/\s+/g,' ');
    const setupRule = new RegExp('^Set[- ]?Up Row\\s*\\([^)]*\\)\\s*:\\s*' + yarnPrefix
      + 'slip 1(?:\\s*\\(see Notes\\))?,\\s*k(?:nit\\s*)?' + vector
      + ',\\s*place (?:a )?marker(?:\\s*\\(pm\\))?,\\s*knit to (?:the )?end of (?:the )?row\\.', 'i');
    const setupInstruction = setupText.match(setupRule);
    if (!setupInstruction) throw Error('준비단의 첫 코를 걸러뜨리고 마커를 두는 위치를 확인해 주세요.');
    const initialMarker = take(setupInstruction[2])+1;
    if (initialMarker >= startWidth) throw Error('마커 위치와 시작 코수가 맞지 않아요.');
    const setupColor = setupInstruction[1].toUpperCase();
    sections.push(section(current++, page, [
      stitchRow(0,null,cast.page,0,startWidth,[[startWidth,'document-cast-on',startColor]],'코잡기'),
      flatKnit(1,'WS',page,startWidth,setupColor,0,initialMarker,'준비단'),
    ], ['준비단에서 처음 걸러뜨린 한 코를 마커 앞 코수에 포함합니다.']));
    fixedRows++;

    page = repeat.page;
    const template = stripeTemplate(document, core);
    const repeatText = input[page-1].slice(repeat.start).trim().replace(/\s+/g,' ');
    const endRule = new RegExp('^Repeat Rows? 1\\s*-\\s*4 until[ ,]+[^.]*?\\bright side facing\\b[^.]*?\\b1\\s+' + stitches
      + '\\s+(?:(?:remains?|remaining|left)\\s+)?(?:to (?:the )?)?left of (?:the )?(?:stitch )?marker[,.]?[\\s\\S]*?ending with Row 4\\.\\s*\\[?\\s*'
      + vector + '\\s+' + stitches + '\\s+remain', 'i');
    const endInstruction = repeatText.match(endRule);
    if (!endInstruction) throw Error('반복을 끝내는 코수와 마커 왼쪽의 코수를 확인해 주세요.');
    const target = take(endInstruction[1]);
    const cycle = (startWidth-target)/4;
    if (!Number.isInteger(cycle) || cycle < 1 || initialMarker - cycle*2 !== 1
      || startWidth * cycle * 4 > 300000) throw Error('가운데 줄임 횟수, 남은 코수, 마커 위치가 맞지 않아요.');
    const striping = [];
    let width = startWidth;
    let marker = initialMarker;
    for (let local = 1; local <= cycle * 4; local++) {
      const action = template[(local-1)%4];
      if (local % 2) {
        striping.push(decrease(local,page,width,marker,action,(startWidth-width)/2+1,true));
        width -= 2;
        marker -= 1;
      } else {
        striping.push(flatKnit(local,'WS',page,width,action.worked,(startWidth-width)/2,marker,undefined,action.slipped));
      }
    }
    sections.push(section(current++,page,striping,['가운데 3코를 모아 1코로 뜰 때마다 총 2코가 줄고, 마커 앞에 남은 코도 하나씩 줄어듭니다.']));
    fixedRows += striping.length;

    const next = nextRows(input,page).filter(row => row.page >= repeat.page);
    const corner = next.find(row => row.face === 'RS' && /remove (?:the )?marker/i.test(row.tail));
    const cornerIndex = next.indexOf(corner);
    const reverse = next[cornerIndex+1];
    const rest = corner?.tail.match(new RegExp('\\.\\s*\\[?\\s*' + vector + '\\s+' + stitches + '\\s+remain', 'i'));
    if (!rest || reverse?.face !== 'WS') throw Error('모서리에서 마커를 뺀 뒤 마지막 두 단을 확인해 주세요.');
    page = corner.page;
    const cornerOperations = corner.tail.slice(0,rest.index).trim();
    const reverseText = reverse.tail.match(/^.+?\bknit to (?:the )?end of (?:the )?row\./i);
    const cornerDraft = core.draft({
      size:'공통', rows:'모서리 | ' + page + ' | 1 | RS | ' + cornerOperations,
      pageCount:input.length, startStitches:width, markers:[marker],
    }).pieces[0].rows[0];
    const remaining = take(rest[1]);
    const reverseDraft = reverseText && core.draft({
      size:'공통', rows:'모서리 | ' + reverse.page + ' | 2 | WS | ' + reverseText[0],
      pageCount:input.length, startStitches:remaining,
    }).pieces[0].rows[0];
    if (!reverseDraft || !reverseDraft.cells[0].startsWith('slip')
      || reverseDraft.cells.slice(1).some(code => code !== 'purl')
      || cornerDraft.after !== remaining || cornerDraft.markers?.length || remaining !== width-2
      || !cornerDraft.cells.includes('cdd')) throw Error('마지막 중심 줄임에서 남아야 하는 코수가 맞지 않아요.');
    sections.push(section(current++,page,[
      {...cornerDraft, label:'중심 줄임과 마커 빼기'},
      reverseDraft,
    ],[]));
    fixedRows += 2;

    const border = next.find(row => row.face === 'RS' && /pick up and (?:k\b|knit\b)/i.test(row.tail));
    const borderIndex = next.indexOf(border);
    const returnRow = next[borderIndex+1];
    page = border?.page ?? page;
    const pickupRule = new RegExp('pick up and (?:k(?:nit)?\\s*)' + vector + '\\s+' + stitches, 'gi');
    const pickups = [...(border?.tail ?? '').matchAll(pickupRule)];
    const sides = pickups.map(match => take(match[1]));
    const between = pickups.length === 2 ? border.tail.slice(pickups[0].index + pickups[0][0].length, pickups[1].index) : '';
    const center = between.match(new RegExp('\\b(?:knit|k)\\s+(?:(?:across|the|remaining)\\s+)*'
      + vector + '\\s+(?:(?:live|remaining)\\s+)?' + stitches, 'i'));
    const color = border?.tail.match(/\b(?:with|using|join)\b[^.!?]{0,55}?\b(?:Yarn|Colou?r)\s+([A-Z])\b/i)?.[1].toUpperCase();
    const returnText = returnRow?.tail.match(new RegExp('^' + yarnPrefix + 'slip 1(?:\\s*\\(see Notes\\))?,\\s*knit to (?:the )?end of (?:the )?row\\.', 'i'));
    const bind = find(input, /^\s*With (?:the )?right side facing[^\n]*?bind off(?: all(?: the)? (?:stitches|sts))?(?: knitwise| loosely)*\s*\./im,page - 1);
    const edgeTotal = border?.tail.match(new RegExp('\\[\\s*' + vector + '\\s+(?:total\\s+)?' + stitches, 'i'));
    if (sides.length !== 2 || !center || take(center[1]) !== remaining || !color || !bind
      || (edgeTotal && take(edgeTotal[1]) !== startWidth)
      || returnRow?.face !== 'WS' || !returnText || sides[0] + sides[1] + remaining !== startWidth) {
      throw Error('가장자리의 양쪽 코줍기, 가운데 코수, 마지막 코막음 지시를 확인해 주세요.');
    }
    sections.push(section(current++,page,[
      stitchRow(1,'RS',page,remaining,startWidth,
        [[sides[1],'document-pick-up',color], [remaining,'knit',color], [sides[0],'document-pick-up',color]],'양쪽 가장자리에서 코줍기'),
      flatKnit(2,'WS',returnRow.page,startWidth,returnText[1].toUpperCase(),0),
      stitchRow(3,'RS',bind.page,startWidth,0,[[startWidth,'document-bind-off',returnText[1].toUpperCase()]],'코막음'),
    ], [/counterclockwise|counter-clockwise/i.test(border.tail)
      ? '겉면에서 작업물을 반시계 방향으로 돌려 양쪽 가장자리에서 코를 줍습니다.'
      : '겉면에서 양쪽 가장자리 코를 주워 가운데에 남은 코와 연결합니다.']));
    fixedRows += 3;

    page = bind.page;
    const finish = find(input, /^\s*(?:FINISHING|FINISH)\s*\r?\n\s*Weave in [^\n]*(?:\r?\n[^\n]*)?\bblock\b/im, page-1);
    if (!finish) throw Error('실 정리와 블로킹 안내의 위치를 확인해 주세요.');
    sections.push(section(current,finish.page,[],['실 끝을 숨긴 뒤 원문에 맞춰 블로킹합니다.']));
    return {sections,fixedRows,complete:true};
  } catch (error) {
    sections.push(section(current,page,[],[],[{page,message:error.message}]));
    return {sections,fixedRows,complete:false};
  }
}

function scanColorMotif(pages) {
  for (const [index, source] of pages.entries()) {
    const text = source.normalize('NFKC').replace(/\s+/g, ' ');
    const candidates = [...text.matchAll(/\b(?:row\s+(\d+)|(\d+)(?:st|nd|rd|th)\s+row)\s*:/gi)];
    for (const [position,row] of candidates.entries()) {
      if (!/\bstockinette\b/i.test(text.slice(0,row.index))) continue;
      const instructions = text.slice(row.index + row[0].length,candidates[position+1]?.index);
      const split = instructions.search(/\bwrong side\b/i);
      if (split < 0) continue;
      const front = instructions.slice(0,split);
      const back = instructions.slice(split);
      const motif = front.match(/\bwith\s+CC\s+k\s*(\d{1,2})\b[.,]?\s+(?:with\s+)?(MC|ME)\s+k\s*(\d{1,2})\b/i);
      const backMain = back.match(/\bMC\s+p\s*(\d{1,2}|[Il1]O)\b/i)?.[1];
      if (!motif || !backMain || !/\brepeat\b/i.test(back)) continue;
      const contrast = Number(motif[1]), main = Number(motif[3]);
      const damagedCount = /^[Il1]O$/i.test(backMain);
      const damagedYarn = /^ME$/i.test(motif[2]);
      if ((damagedCount || damagedYarn) && contrast > 0 && main > 0
        && main === (damagedCount ? 10 : Number(backMain))) {
        return {page:index+1,local:Number(row[1] ?? row[2]),contrast,main};
      }
    }
  }
  return null;
}

function buildMotif(motif) {
  const {page, local, contrast, main} = motif;
  const width = contrast + main;
  return {
    sections:[{
      key:'color-motif', title:'읽을 수 있는 배색 단위', pages:[page],
      rows:[stitchRow(local,'RS',page,width,width,[[main,'knit','MC'], [contrast,'knit','CC']],'배색 단위')],
      notes:['겉면 반복에서 실과 코수를 판독할 수 있는 ' + width + '코를 표시해요.'],
      issues:[{page,message:'스캔 텍스트에서 단의 시작과 끝, 안면 배색과 이후 성형 지시를 확인해야 전체 도식을 그릴 수 있어요.'}],
    }],
    fixedRows:0, complete:false,
  };
}

const motifSymbols = {
  'document-increase-one':['＋','한 코 늘림 · 방식은 원문에서 지정하지 않음'],
  'document-decrease-one':['−','한 코 줄임 · 방식은 원문에서 지정하지 않음'],
};

function dotRuns(text, operation) {
  const runs = [...text.matchAll(/\b(MC|CC)\s*,?\s*([KP])\s*(\d{1,3})\b/gi)];
  const stitchCounts = [...text.matchAll(/\b[KP]\.?\s*[0-9IlOo][0-9IlOo]*\b/gi)];
  if (!runs.length || stitchCounts.length !== runs.length || runs.some(run => run[2].toUpperCase() !== operation)) return null;
  return runs.map(([,yarn,,size]) => [yarn.toUpperCase(),Number(size)]);
}

function staggeredDots(pages) {
  for (const [index, source] of pages.entries()) {
    const text = source.normalize('NFKC').replace(/\s+/g,' ')
      .replace(/([a-z]{2,})- ([a-z]{2,})/gi,'$1$2');
    const pattern = text.search(/\bPATTERN\s*:\s*Stockinette\b/i);
    const body = text.search(/\bBACK\s*:\s*(?:With\s+MC,?\s*)?cast\s+on\b/i);
    if (pattern < 0 || body <= pattern) continue;
    const motifText = text.slice(pattern,body);
    const labels = [...motifText.matchAll(/\bRow\s+(\d+)\s*:/gi)];
    const ending = /\brepeat (?:these )?(\d+) rows\b/i.exec(motifText);
    if (labels.length !== 4 || !ending) continue;
    const cycle = Number(ending[1]);
    const [first, returnFirst, second, returnSecond] = labels.map(label => Number(label[1]));
    if (cycle !== returnSecond || first < 3 || second <= first+1 || first%2 !== 1 || second%2 !== 1
      || returnFirst !== first+1 || returnSecond !== second+1) continue;
    const [rsA, wsA, rsB, wsB] = labels.map((label,i) => dotRuns(
      motifText.slice(label.index+label[0].length,labels[i+1]?.index ?? ending.index),i%2 ? 'P' : 'K',
    ));
    if (!rsA || !wsA || !rsB || !wsB || JSON.stringify(rsA) !== JSON.stringify(wsA)
      || JSON.stringify(rsB) !== JSON.stringify(wsB)) continue;
    if (rsA.map(run => run[0]).join(',') !== 'MC,CC,MC'
      || rsB.map(run => run[0]).join(',') !== 'MC,CC,MC,CC,MC') continue;
    const [edgeA,, gap] = rsA.map(run => run[1]);
    const [edgeB,dots, gapB,lastDots,lastEdge] = rsB.map(run => run[1]);
    if (edgeA !== gap || gapB !== gap || rsA[1][1] !== dots || lastDots !== dots || lastEdge !== edgeB) continue;
    return {page:index+1, text, body, cycle, first, second, edgeA, edgeB, gap, dots};
  }
  return null;
}

function motifAtWidth(width, edge, gap, dot, terminalDot) {
  const interior = width - 2*edge;
  const count = (interior + gap) / (dot + gap);
  if (!Number.isInteger(count) || count < 1 || (!terminalDot && edge !== gap)) return null;
  return Array.from({length:width},(_,index) => {
    return index < edge || index >= width-edge || (index-edge)%(dot+gap) >= dot ? 'MC' : 'CC';
  });
}

function ribRows(width, count, page, initialFace) {
  return Array.from({length:count},(_,index) => {
    const face = index%2 ? (initialFace==='WS'?'RS':'WS') : initialFace;
    const row = stitchRow(index+1,face,page,width,width,[[width,'knit','MC']]);
    row.cells = row.cells.map((_,column) => column%2 ? 'knit' : 'purl');
    return row;
  });
}

function sleeveJoin(text, page, width, lastRow, cycle, phases) {
  const start = text.match(/\bSHAPE SLEEVES\s*:\s*Cast on\s+(\d+)\s*sts?\.?\s+at\s+(?:the\s+)?beg(?:inning)?\s+of\s+(?:the\s+)?next\s+2\s+rows\b/i);
  if (!start) return null;
  const added = Number(start[1]);
  if (added<1 || width+2*added>500 || lastRow%2) return null;
  const rows = [0,1].map(index => {
    const local = lastRow+index+1;
    const before = width+index*added;
    const repeatRow = (local-1)%cycle+1;
    const color = phases.includes(repeatRow) ? null : 'MC';
    const existing = [before,'knit',color];
    const newStitches = [added,'document-cast-on',color];
    const segments = index ? [newStitches,existing] : [[added,null],existing,newStitches];
    const row = stitchRow(index+1,index?'WS':'RS',page,before,before+added,segments);
    if (!color) row.provisional = true;
    return row;
  });
  return {key:'polka-sleeve-start',title:'소매 양쪽 코잡기',pages:[page],rows,
    notes:[added + '코씩 두 단의 시작에 잡아 소매 가장자리를 만듭니다.']};
}

function verifiedDotPlan(motif) {
  const {text,body,page,cycle,first,second,edgeA,edgeB,gap,dots} = motif;
  const shape = text.slice(body).match(/^BACK\s*:\s*(?:With\s+MC,?\s*)?cast\s+on\s+(\d+)\s*sts?\.?\s*Work\s+k\s*1,?\s*p\s*1\s+ribbing\s+for\s+(\d+)\s+rows?\.?\s*Change\s+to\s+pattern\.?\s*On\s+(\d+)(?:st|nd|rd|th)\s+pattern\s+row,?\s*dec\.?\s*1\s*st\s+each\s+end;?\s*then\s+every\s+(\d+)(?:st|nd|rd|th)\s+row\s+(\d+)\s+times\s+more\.?\s*Work\s+(\d+)\s+rows?\s+even\.?\s*Inc\.?\s+1\s*st\s+each\s+end\s+once;?\s*then\s+every\s+(\d+)(?:st|nd|rd|th)\s+row\s+(\d+)\s+times,?\s+keeping\s+pattern\s*\([^)]*\)\.?\s*Work\s+(\d+)\s+rows?\s+even/i);
  if (!shape) return null;
  const [cast,rib,firstDec,decGap,decMore,wait,incGap,incMore,after] = shape.slice(1).map(Number);
  const lastDec = firstDec + decGap*decMore;
  const firstInc = lastDec + wait + 1;
  const lastRow = firstInc + incGap*incMore + after;
  const maxWidth = Math.max(cast,cast-2*(decMore+1)+2*(incMore+1));
  if ([cast,rib,firstDec,decGap,decMore,wait,incGap,incMore,after].some(n => !Number.isSafeInteger(n) || n<1)
    || lastRow < second+1 || maxWidth > 500 || lastRow > 400 || rib > 400 || cast%2 || rib%2
    || cast-2*(decMore+1)<4) return null;
  const rows = [];
  let before = cast;
  let withAnchor = 0;
  for (let n=1; n<=lastRow; n++) {
    const change = n>=firstDec&&n<=lastDec&&(n-firstDec)%decGap===0 ? -2
      : n>=firstInc&&n<=lastRow-after&&(n-firstInc)%incGap===0 ? 2 : 0;
    const width = before+change;
    const phase = (n-1)%cycle+1;
    const dotRound = [first,first+1,second,second+1].includes(phase);
    const anchor = dotRound && n<=cycle && change===0;
    const color = anchor ? motifAtWidth(width, phase<=first+1 ? edgeA : edgeB,gap,dots,phase>first+1)
      : Array(width).fill(dotRound ? null : 'MC');
    if (!color) return null;
    if (anchor) withAnchor++;
    const pad = (maxWidth-width)/2;
    const row = stitchRow(n,n%2?'RS':'WS',page,before,width,[[pad,null],[width,'knit'],[pad,null]]);
    row.colors.splice(pad,width,...color);
    if (change) row.cells[pad] = row.cells[pad+width-1] = change>0?'document-increase-one':'document-decrease-one';
    if (dotRound && !anchor) row.provisional = true;
    rows.push(row);
    before = width;
  }
  if (withAnchor !== 4) return null;
  const ribStart = [stitchRow(0,null,page,0,cast,[[cast,'document-cast-on','MC']],'코잡기'), ...ribRows(cast,rib,page,'RS')];
  const sections = [
    {key:'polka-rib',title:'앞·뒤판 밑단',pages:[page],rows:ribStart,notes:['앞판은 소매 가장자리 늘림 전까지 뒤판과 같은 바탕을 사용합니다.']},
    {key:'polka-body',title:'앞·뒤판 몸통 성형',pages:[page],rows,notes:['원문에 적힌 기본 단수로 겨드랑이까지의 코수를 계산합니다. 처음 두 배색 쌍의 코를 표시합니다.'],
      issues:[{page,message:'이후 점무늬의 가장자리 배치는 원문 대조가 필요합니다. 실 색이 없는 배색 단은 몸통의 코수와 작업면만 표시합니다.'}]},
  ];
  let fixedRows = rib + rows.filter(row=>!row.provisional).length;
  const afterBody = text.slice(body+shape[0].length).split(/\b(?:FRONT|FINISHING)\s*:/i,1)[0];
  const shoulders = sleeveJoin(afterBody,page,before,lastRow,cycle,[first,first+1,second,second+1]);
  if (shoulders) {
    sections.push(shoulders);
    fixedRows += shoulders.rows.filter(row=>!row.provisional).length;
  }
  sections.push({key:'polka-neck-review',title:'소매 늘림과 앞·뒤 목 성형',pages:[page],rows:[],notes:[],
    issues:[{page,message:'소매 늘림, 목 줄임과 부분 배색이 동시에 진행되는 구간은 작업 단과 점 위치를 대조해 주세요.'}]});
  const band = text.match(/\bNECKBANDS?\s*:\s*[^:]{0,180}?\bpick up and k\s+(\d+)\s*sts?\s+around back of neck\b[\s\S]{0,50}?\bk\s*1,?\s*p\s*1\s+ribbing\s+for\s+(\d+)\s+rows?\.?\s*bind off\.?\s*pick up\s+(\d+)\s*sts?\s+around front of neck\s+and work as for back\b/i);
  const sleeve = band && text.slice(band.index+band[0].length,band.index+band[0].length+170)
    .match(/\bSLEEVE BANDS?\s*:\s*pick up\s+(\d+)\s*sts?\s+across sleeve edge\s*\.?\s*work as for neckbands?\b/i);
  if (band && sleeve) {
    const [backWidth,bandRows,frontWidth] = band.slice(1).map(Number);
    const sleeveWidth = Number(sleeve[1]);
    if (bandRows<=30 && [backWidth,frontWidth,sleeveWidth].every(width=>width>=2&&width<=500&&width%2===0)) {
      for (const [key,title,width] of [['polka-back-band','뒤 목둘레',backWidth],['polka-front-band','앞 목둘레',frontWidth],['polka-sleeve-band','소매단',sleeveWidth]]) {
        sections.push({key,title,pages:[page],notes:[],rows:[
          stitchRow(0,'RS',page,0,width,[[width,'document-pick-up','MC']],'코줍기'),
          ...ribRows(width,bandRows,page,'WS'),
          stitchRow(0,bandRows%2?'RS':'WS',page,width,0,[[width,'document-bind-off','MC']],'코막음'),
        ]});
        fixedRows += bandRows;
      }
    }
  }
  if (!sections.some(section=>section.key==='polka-sleeve-band')) {
    sections.push({key:'polka-band-review',title:'목둘레와 소매단',pages:[page],rows:[],notes:[],
      issues:[{page,message:'목과 소매에 줍는 코수와 고무뜨기 작업을 대조해 주세요.'}]});
  }
  return {sections,fixedRows,complete:false};
}

function applySlipNotes(plan, document) {
  if (!plan) return plan;
  const notes = document.input.slice(0,document.setup.page).join(' ').replace(/\s+/g,' ');
  const options = [...notes.matchAll(/\bslip (?:all|every) (?:sts?|stitches?) (purlwise|knitwise) with yarn in (front|back)/gi)];
  const codes = new Set(options.map(([,direction,position]) => [position[0],direction[0]].join('').toUpperCase()));
  if (codes.size !== 1) return plan;
  const [place,needle] = [...codes][0];
  for (const {rows} of plan.sections) {
    for (const row of rows) {
      row.cells = row.cells.map(code => code?.replace(/^slip([FB])?([KP])?$/,(_,where,how) => 'slip' + (where || place) + (how || needle)) ?? null);
    }
  }
  return plan;
}

function identify(pages) {
  const document = locate(pages);
  if (document) return {sizes:document.sizes};
  return staggeredDots(pages) || scanColorMotif(pages) ? {sizes:['공통']} : null;
}

function build(pages, size, {core} = {}) {
  const document = locate(pages);
  if (document) return core ? applySlipNotes(buildMiter(document,size,core),document) : null;
  const checked = staggeredDots(pages);
  if (checked && size==='공통') {
    const plan = verifiedDotPlan(checked);
    return plan ?? buildMotif({page:checked.page,local:checked.first,main:checked.gap,contrast:checked.dots});
  }
  const motif = scanColorMotif(pages);
  return motif && size === '공통' ? buildMotif(motif) : null;
}

const api = {identify,build,symbols:motifSymbols};
if (typeof module === 'object' && module.exports) module.exports = api;
else window.WrittenStripes = api;
})();

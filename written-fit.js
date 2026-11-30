(() => {
'use strict';

const shortRows = typeof module === 'object' && module.exports ? require('./short-row.js') : window.ShortRow;
const sizeName = /^(?:baby|infant|toddler|child|kid|youth|teen|adult(?:\s+(?:extra\s+)?(?:small|medium|large))?|\d*X?[SML](?:L)?|\d+\s+(?:months?|years?))$/i;
const sizesLine = /^([\w -]+)\s*\(([^)]+)\)\s*$/;
const fitStart = /^To fit (?:an? |actual )?head circumference\b/i;
const fractions = {'¼': .25, '½': .5, '¾': .75, '⅛': .125, '⅜': .375, '⅝': .625, '⅞': .875};
const quantities = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine',
  'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen',
  'eighteen', 'nineteen', 'twenty'];
const unitNumber = '([0-9]+(?:\\.[0-9]+)?[¼½¾⅛⅜⅝⅞]?(?:\\s*\\([0-9¼½¾⅛⅜⅝⅞.,\\s]+\\))?)';
const sectionNames = {
  cuff: /^cuff$/i,
  body: /^body$/i,
  crown: /^(?:crown|shape crown)$/i,
  finish: /^finishing$/i,
};

function locatedLines(pages) {
  return pages.flatMap((page, index) => page.split('\n').map(text => ({
    text: text.normalize('NFC').replace(/[‐‑‒–—]/g, '-').trim(),
    page: index + 1,
  }))).filter(line => line.text && !/^\d+\s*(?:\/\s*\d+)?$/.test(line.text));
}

function headSizes(lines) {
  const anchor = lines.findIndex(line => fitStart.test(line.text));
  if (anchor <= 0) return null;
  const match = lines[anchor - 1].text.match(sizesLine);
  if (!match) return null;
  const sizes = [match[1].trim(), ...match[2].split(',').map(name => name.trim())];
  if (sizes.some(name => !sizeName.test(name)) || new Set(sizes).size !== sizes.length) return null;
  return sizes;
}

function documentParts(pages) {
  const lines = locatedLines(pages);
  const sizes = headSizes(lines);
  if (!sizes) return null;
  const starts = Object.entries(sectionNames).map(([key, pattern]) => [
    key, lines.findIndex(line => pattern.test(line.text)),
  ]);
  if (starts.some(([, index], i) => index < 0 || (i > 0 && index <= starts[i - 1][1]))) return null;
  const blocks = Object.fromEntries(starts.map(([name, index], i) => [
    name, block(lines.slice(index, starts[i + 1]?.[1] ?? lines.length)),
  ]));
  if (!/^Round\s+1\s*:\s*\[Knit to 1 stitch before (?:the )?next marked stitch\b/im.test(blocks.crown.text)) return null;
  return { sizes, ...blocks };
}

function block(lines) {
  let text = '';
  const offsets = [];
  for (const line of lines) {
    offsets.push([text.length, line.page]);
    text += line.text + '\n';
  }
  return {
    page: lines[0].page,
    text,
    require(pattern) {
      const match = text.match(pattern);
      if (!match) throw Error(lines[0].page + '쪽 · ' + lines[0].text + ' 구간의 뜨는 순서를 확인해 주세요.');
      return {
        values: match.slice(1),
        page: offsets.findLast(([offset]) => offset <= match.index)?.[1] ?? lines[0].page,
      };
    },
  };
}

function valueWithUnit(text, unit, page) {
  const value = text.match(/^(\d+(?:\.\d+)?)([¼½¾⅛⅜⅝⅞])?$/);
  if (!value) throw Error(page + '쪽 · 길이 숫자를 확인해 주세요.');
  const number = Number(value[1]) + (fractions[value[2]] ?? 0);
  if (!(number > 0 && number < 300)) throw Error(page + '쪽 · 길이 범위를 확인해 주세요.');
  return unit.toLowerCase().startsWith('inch')
    ? number + '인치 (' + Math.round(number * 254) / 100 + 'cm)'
    : number + 'cm';
}

function fitValue(text, sizeIndex, sizeTotal, page) {
  const values = text.match(/\d+(?:\.\d+)?[¼½¾⅛⅜⅝⅞]?/g) ?? [];
  if (values.length === 1) return values[0];
  if (values.length === sizeTotal) return values[sizeIndex];
  throw Error(page + '쪽 · 사이즈별 숫자 개수가 맞지 않아요.');
}

function count(text, sizeIndex, sizeTotal, page) {
  const value = Number(fitValue(text, sizeIndex, sizeTotal, page));
  if (!Number.isInteger(value) || value < 1 || value > 500) throw Error(page + '쪽 · 코수나 반복 수를 확인해 주세요.');
  return value;
}

function repeatTimes(raw, sizeIndex, sizeTotal, page) {
  const expanded = raw.replace(/^([a-z]+)\b/i, (_, word) => {
    const number = quantities.indexOf(word.toLowerCase());
    if (number < 0) throw Error(page + '쪽 · 반복 횟수를 확인해 주세요.');
    return String(number);
  });
  const times = count(expanded, sizeIndex, sizeTotal, page);
  if (times > 100) throw Error(page + '쪽 · 반복 횟수가 너무 많아요.');
  return times;
}

function lengthRepeat(lengthLabel, stitches, page) {
  return {lengthLabel, stitches, page, mode: 'round', startFace: 'RND', prefixRows: 0, suffixRows: []};
}

function makeSection(key, title, page, {rows = [], notes = [], repeat, issues = []} = {}) {
  const pages = [...new Set([page, ...rows.flatMap(row => row.pages), ...issues.map(item => item.page),
    ...(repeat ? [repeat.page] : [])])].sort((a, b) => a - b);
  return {key, title, pages, rows, notes, ...(repeat && {repeat}), ...(issues.length && {issues})};
}

function identify(pages) {
  const sources = documentParts(pages);
  if (sources) return {sizes: sources.sizes};
  const garment = garmentParts(pages);
  return garment ? {sizes: garment.sizes} : null;
}

function buildHat(pages, size, core, source) {
  const {sizes, cuff, body, crown, finish} = source;
  const index = sizes.indexOf(size);
  if (index < 0) throw Error('도안의 사이즈를 선택해 주세요.');
  const readCount = (raw, page) => count(raw, index, sizes.length, page);
  const readLength = (raw, unit, page) => valueWithUnit(fitValue(raw, index, sizes.length, page), unit, page);
  const castOn = cuff.require(new RegExp('^Cast on ' + unitNumber + '\\s+(?:stitches|sts)\\b', 'im'));
  const stitches = readCount(castOn.values[0], castOn.page);
  const cuffLength = cuff.require(new RegExp('^Knit every round until (?:the )?piece measures ' + unitNumber +
    '\\s+(inch(?:es)?|cm) from (?:the )?cast-on edge\\.', 'im'));
  cuff.require(/\bjoin for working in the round\b/i);

  const flip = body.require(/^Flip (?:the )?piece inside out so reverse stockinette side is facing you and working yarn is on left\s*needle\.\s*This is now the right side\./im);
  body.require(/^Remove (?:the )?stitch marker, slip 1 purlwise with yarn in front from left needle to right needle,\s*move yarn between needles to back of work, and re-?place (?:the )?unique stitch marker on right\s*needle for new end of round\./im);
  const bodyLength = body.require(new RegExp('^Knit every round for ' + unitNumber +
    '\\s+(inch(?:es)?|cm),\\s*until (?:the )?piece measures ' + unitNumber + '\\s+\\2 from (?:the )?cast-on edge\\.', 'im'));

  const setup = crown.require(new RegExp('^Set[- ]?Up Round:\\s*\\[K' + unitNumber +
    ',\\s*place removable stitch marker on previous stitch\\]\\s*(\\d+)\\s*times,\\s*knit to end of round,\\s*remove unique marker and place it on previous stitch for new\\s*end of round\\.', 'im'));
  const firstDecrease = crown.require(/^Round 1\s*:\s*\[Knit to 1 stitch before (?:the )?next marked stitch, remove stitch marker, (?:s2kp|cdd)(?:\s*\(see\s+Note\))?,\s*place stitch marker on resulting stitch\]\s*(\d+)\s*times\.\s*\[(\d+)\s*stitches decreased\]/im);
  const nextRound = crown.require(/^Round 2\s*:\s*\[Knit to (?:the )?next marked stitch, remove stitch marker,\s*k1,\s*replace stitch marker on\s*previous stitch\]\s*(\d+)\s*times\./im);
  const repetitions = crown.require(new RegExp('^Repeat Rounds 1 and 2\\s+([\\da-z]+(?:\\s*\\([\\d,\\s]+\\))?)\\s+more times?\\.\\s*\\[' +
    unitNumber + '\\s+stitches remain\\]', 'im'));
  if ((crown.text.match(/^Round\s+\d+\b/gim)??[]).length!==2 || (crown.text.match(/^Repeat Rounds?\b/gim)??[]).length!==1) {
    throw Error(crown.page+'쪽 · 정수리의 추가 단이나 반복 지시를 원문에서 확인해 주세요.');
  }
  finish.require(/^Cut yarn and thread tail onto a tapestry needle\.\s*Sew tail through remaining stitches, pull\s*taut\b/im);
  finish.require(/^Weave in all ends and gently wet block\./im);
  const cuffFold = /\bcast-on edge up so that about (\d+(?:\.\d+)?) inch(?:es)? of reverse stockinette fabric\s+remains visible,\s*then fold the doubled fabric up one more time/i.exec(finish.text);
  if (!cuffFold) throw Error(finish.page + '쪽 · 접는 방법을 원문에서 확인해 주세요.');

  const sector = readCount(setup.values[0], setup.page);
  const sectors = Number(setup.values[1]) + 1;
  const times = repeatTimes(repetitions.values[0], index, sizes.length, repetitions.page) + 1;
  const remaining = readCount(repetitions.values[1], repetitions.page);
  if (!Number.isInteger(sectors) || sectors < 2 || sectors > 20 || sector * sectors !== stitches ||
      Number(firstDecrease.values[0]) !== sectors || Number(nextRound.values[0]) !== sectors ||
      Number(firstDecrease.values[1]) !== sectors * 2 || stitches - times * sectors * 2 !== remaining ||
      sector - (times - 1) * 2 < 3) {
    throw Error(crown.page + '쪽 · 원형 줄임의 마커 수, 줄인 코수, 남는 코수가 맞지 않아요.');
  }

  const crownInput = [[setup.page, 'K' + stitches]];
  for (let i = 0; i < times; i++) {
    const plain = sector - i * 2 - 3;
    crownInput.push(
      [firstDecrease.page, '[' + (plain ? 'K' + plain + ', ' : '') + 'S2KP] ' + sectors + ' times'],
      [nextRound.page, 'K' + (sector - (i + 1) * 2) * sectors],
    );
  }
  const normalized = crownInput.map(([page, sequence], j) => ['Crown', page, j + 1, 'RND', sequence].join(' | ')).join('\n');
  const rows = core.draft({title: '모자 정수리', size, rows: normalized, pageCount: pages.length, startStitches: stitches}).pieces[0].rows;
  rows[0].label = '마커 배치';
  if (rows.at(-1).after !== remaining) throw Error(crown.page + '쪽 · 정수리에 남는 코수가 맞지 않아요.');
  for (const row of rows) {
    row.markedStitches = Array.from({length: sectors}, (_, sectorIndex) => sectorIndex * row.after / sectors);
  }

  const areas = [
    makeSection('fit-cuff', '모자 접단', cuff.page, {
      rows: [{local: 0, face: null, pages: [castOn.page], before: 0, after: stitches,
        cells: Array(stitches).fill('document-cast-on'), label: '코잡기'}],
      notes: ['시작 마커를 두고 코줄이 꼬이지 않게 원형으로 이어요.'],
      repeat: lengthRepeat(readLength(...cuffLength.values, cuffLength.page), stitches, cuffLength.page),
    }),
    makeSection('fit-flip', '뒤집기와 시작 마커 옮기기', flip.page, {
      notes: ['편물을 뒤집어 안뜨기 면을 겉으로 둬요. 실을 앞으로 두고 한 코를 안뜨기 방향으로 걸러 옮긴 뒤, 실을 뒤로 보내고 시작 마커를 새 위치에 둬요.'],
    }),
    makeSection('fit-body', '모자 몸통', body.page, {
      notes: ['코잡기부터 잰 전체 길이 ' + readLength(bodyLength.values[2], bodyLength.values[1], bodyLength.page) + '에 닿으면 정수리 줄임을 시작해요.'],
      repeat: lengthRepeat(readLength(bodyLength.values[0], bodyLength.values[1], bodyLength.page), stitches, bodyLength.page),
    }),
    makeSection('fit-crown', '정수리 줄임', crown.page, {
      rows,
      notes: ['처음 한 바퀴에서 ' + sectors + '곳에 마커를 놓아요. 줄임은 이전 마커 앞뒤 한 코를 포함해 3코를 1코로 모으며, 마커는 줄인 코를 따라 옮겨요.',
        '원형 시작점 근처에서도 세 코 모아 뜨기가 이어져요. 차트는 같은 모양의 ' + sectors + '개 구간으로 나눠 표시해요.'],
    }),
    makeSection('fit-finish', '정수리 조이기와 접단 접기', finish.page, {
      notes: ['남은 ' + remaining + '코에 실 끝을 통과시켜 당기고 숨겨요. 실을 모두 정리한 뒤 물에 적셔 블로킹해요.',
        '코잡기 가장자리를 올려 안뜨기 면이 ' + cuffFold[1] + '인치 정도 보이게 하고, 접힌 부분을 한 번 더 올려 접어요.'],
    }),
  ];
  return {size, sections: areas, fixedRows: rows.length, complete: true};
}

const sizeVector = '([0-9][0-9().,\\s]*)';
const koreanHeading = [
  ['back', /^뒷판\s*요크$/], ['left', /^왼쪽\s*어깨$/], ['right', /^오른쪽\s*어깨$/],
  ['front', /^앞판\s*요크$/], ['body', /^몸통$/], ['sleeves', /^소매$/],
  ['neck', /^목단$/], ['finish', /^마무리$/],
];
const englishHeading = [
  ['back', /^back yoke$/i], ['left', /^left shoulder$/i], ['right', /^right shoulder$/i],
  ['front', /^front yoke$/i], ['body', /^body$/i], ['sleeves', /^sleeves?$/i],
  ['neck', /^neck edge$/i], ['finish', /^finishing$/i],
];

function garmentParts(pages) {
  const lines = locatedLines(pages);
  const guide = lines.map(line => line.text).find(line => /^(?:sizes?|사이즈)\s*[:：]/i.test(line));
  const sizes = guide?.match(/\b(?:\d+XL|X*[SML])\b/gi)?.map(size => size.toUpperCase()) ?? [];
  if (sizes.length < 2) return null;
  for (const [kind, headings] of [['english', englishHeading], ['korean', koreanHeading]]) {
    let previous = -1;
    const starts = [];
    for (const [key, expression] of headings) {
      const index = lines.findIndex((line, i) => i > previous && expression.test(line.text));
      if (index < 0) break;
      starts.push([key, index]);
      previous = index;
    }
    if (starts.length < headings.length) continue;
    const blocks = Object.fromEntries(starts.map(([key,index], i) => [key, block(lines.slice(index, starts[i + 1]?.[1]))]));
    if (kind === 'english' && !/\bGerman Short Rows\b/i.test(blocks.back.text)) continue;
    if (kind === 'korean' && !/독일식\s*경사뜨기/.test(blocks.back.text)) continue;
    if (kind === 'english' && !/\bresting live sts\b/i.test(blocks.left.text)) continue;
    if (kind === 'korean' && !/\b(?:funnel neckline)\b/i.test(blocks.neck.text)) continue;
    return {kind, sizes, blocks};
  }
  return null;
}

function configure(pages, core, sizes, size) {
  const index = sizes.indexOf(size);
  if (index < 0) throw Error('도안의 사이즈를 선택해 주세요.');
  return {
    read(block, pattern) { return block.require(new RegExp(pattern, 'im')); },
    amount(raw, page, minimum = 1) {
      const value = Number(fitValue(raw, index, sizes.length, page));
      if (!(Number.isFinite(value) && value >= minimum && value <= 500)) throw Error(page + '쪽 · 숫자 범위를 확인해 주세요.');
      return value;
    },
    draft(width, steps, method = 'plain') {
      if (!steps.length) return [];
      const rows = steps.map(([page, face, work], i) => ['가변 구간', page, i + 1, face, work].join(' | ')).join('\n');
      return core.draft({size, rows, pageCount: pages.length, startStitches: width, shortRowMethod: method}).pieces[0].rows;
    },
  };
}

function instructionRows(times, page, face, work) {
  if (!Number.isInteger(times) || times < 0 || times > 500) throw Error(page + '쪽 · 단 반복 횟수를 확인해 주세요.');
  return Array.from({length: times}, () => [page, face, work]);
}

function rowLandmark(page, width, code, label, face = null) {
  const off = code === 'document-bind-off';
  return {local: 0, face, pages: [page], before: off ? width : 0, after: off ? 0 : width,
    cells: Array(width).fill(code), label};
}

function capFlatRows(config, width, steps, firstSkip, expectedRemain) {
  const rows = config.draft(width, steps, 'german');
  const last = rows.at(-1);
  const remaining = last.face === 'WS' ? width - 1 - last.short?.turnAt : last.short?.turnAt;
  if (!Number.isInteger(remaining) || remaining !== expectedRemain) {
    throw Error(last.pages[0] + '쪽 · 마지막 경사뜨기 뒤에 남는 코수가 원문과 맞지 않아요.');
  }
  const first = rows[0];
  if (first.face === 'WS') first.cells.fill(null, 0, firstSkip);
  else first.cells.fill(null, width - firstSkip);
  first.short.worked -= firstSkip;
  return rows;
}

function moveShortState(previous, insertion) {
  const move = column => column < insertion ? column : column + 1;
  const cells = [...previous.cells];
  cells.splice(insertion,0,null);
  return {
    ...previous,cells,next:move(previous.next),turnAt:previous.turnAt === null ? null : move(previous.turnAt),
    doubles:previous.doubles.map(move),turns:Object.fromEntries(Object.entries(previous.turns).map(([face,column])=>[face,move(column)])),
  };
}

function shoulderShortRow(previous, page, face, steps, {turn = false, insertion = null, increase = null} = {}) {
  const before = previous.after;
  const width = before + Number(insertion !== null);
  const prior = insertion === null ? previous.short : moveShortState(previous.short,insertion);
  const state = shortRows.build({width,face,previous:prior,steps,turn,method:'german'});
  if (insertion !== null) {
    if (state.cells[insertion] !== 'knit') throw Error(page+'쪽 · 어깨의 새 코 위치가 뜨는 범위를 벗어나요.');
    state.cells[insertion] = increase;
  }
  return {local:previous.local+1,face,pages:[page],before,after:width,cells:state.cells,short:state};
}

function connectShoulders(left, right, neck, leaveLeft, leaveRight, past, width, page) {
  const leftIn = left.after-leaveLeft;
  const rightAt = left.after+1+neck;
  const leftState = moveShortState(left.short,leftIn);
  const rightState = moveShortState(right.short,leaveRight);
  if (rightState.turnAt === null || rightState.face !== 'WS' || leftState.turns.RS === undefined ||
    left.after + right.after + neck + 2 !== width) throw Error(page+'쪽 · 두 어깨를 이을 때의 코와 되돌림 위치를 확인해 주세요.');
  const previous = {
    face:'WS',next:rightAt+rightState.next,turnAt:rightAt+rightState.turnAt,
    cells:Array(width).fill(null),turns:{RS:leftState.turns.RS,WS:rightAt+rightState.turnAt},
    doubles:[...leftState.doubles,...rightState.doubles.map(column=>column+rightAt)],
  };
  const steps = [{kind:'pastTurn',code:'knit',count:past,targetFace:'RS'}];
  const state = shortRows.build({width,face:'RS',previous,steps,turn:true,method:'german'});
  const rightIn = rightAt+leaveRight;
  if (state.cells[leftIn] !== 'knit' || state.cells[rightIn] !== 'knit' ||
    !state.cells.slice(left.after+1,rightAt).every(code=>code==='knit')) throw Error(page+'쪽 · 목 사이에 놓을 새 코 위치가 맞지 않아요.');
  state.cells[leftIn] = 'm1lk';
  state.cells[rightIn] = 'm1rk';
  state.cells.fill('document-cast-on',left.after+1,rightAt);
  return {local:1,face:'RS',pages:[page],before:left.after+right.after,after:width,cells:state.cells,short:state,label:'양쪽 어깨 연결'};
}

function koreanGarment(pages, size, core, garment) {
  const config = configure(pages,core,garment.sizes,size);
  const {back,left,right,front,body,sleeves,neck,finish} = garment.blocks;
  const {read,amount,draft} = config;
  const backCast = read(back, '일반코잡기로\\s*' + sizeVector + '코를\\s*만듭니다');
  const backWidth = amount(backCast.values[0],backCast.page);
  const frontCount = read(front, '이제 바늘에 총\\s*' + sizeVector + '코가 걸려있습니다');
  const frontWidth = amount(frontCount.values[0],frontCount.page);
  const bodyStart = read(body, '이제 바늘에 총\\s*' + sizeVector + '코가 걸려있습니다');
  const bodyWidth = amount(bodyStart.values[0],bodyStart.page);
  if (frontWidth + backWidth !== bodyWidth) throw Error(bodyStart.page + '쪽 · 앞뒤 요크를 연결한 몸통 코수가 맞지 않아요.');
  const bodyLength = read(body, '세로 길이가\\s*' + sizeVector + 'cm\\s*가 될\\s*때까지 또는 원하는 길이');
  const sleeveStart = read(sleeves, '소매 구멍 가장자리를 따라\\s*' + sizeVector + '코를 주웁니다');
  const sleeveWidth = amount(sleeveStart.values[0],sleeveStart.page);
  const sleeveLength = sleeves.require(/^소매를\s*(\d+(?:\.\d+)?)\s*cm 또는 원하는 길이가 될 때까지 메리야스 뜨기/im);
  const neckStart = read(neck, '목둘레를 따라\\s*' + sizeVector + '코를 줍고 뜹니다');
  const neckWidth = amount(neckStart.values[0],neckStart.page);
  const neckRun = neck.require(/^(\d+)단을 메리야스\s*뜨기/im);
  const finishEnds = finish.require(/^꼬리실을 모두 정리/im);
  const join = body.require(/^겉면을 바라보며 앞판 요크를 겉뜨기 하고,\s*뒷판 요크도 겉면을 바라본 상태에서 모두 겉뜨기/im);

  function edge(key, label, area, width) {
    const rib = area.require(/^1코 고무뜨기\(겉1, 안1\)로\s*(\d+)단을 뜹니다/im);
    const plain = area.require(/^모든 코를 겉뜨기로\s*(\d+)단 뜹니다/im);
    const bind = area.require(/^겉뜨기로 뜨면서 덮어씌우기로 코막음합니다/im);
    return makeSection(key,label,rib.page,{rows:[
      ...draft(width, [...instructionRows(Number(rib.values[0]),rib.page,'RND','*K1, P1* repeat until end of round'),
        ...instructionRows(Number(plain.values[0]),plain.page,'RND','Knit')]),
      rowLandmark(bind.page,width,'document-bind-off','겉뜨기 방향 코막음','RND'),
    ]});
  }

  function shapedShoulder(area, label, isRight) {
    const pickup = read(area, '코를 잡았던 곳의 (?:왼쪽|오른쪽)을 따라\\s*' + sizeVector + '코를 (?:주웁니다|줍고 뜹니다|줍습니다)');
    const width = amount(pickup.values[0],pickup.page);
    const setup = area.require(/^1단\s*\((?:겉면|안면)\):\s*모두 (?:안|겉)뜨기\s*2단\s*\((?:겉면|안면)\):\s*모두 (?:안|겉)뜨기/im);
    const shaping = area.require(/^1단\s*\((?:겉면|안면)\):\s*(?:겉|안)(\d+), 턴\.\s*2단\s*\((?:겉면|안면)\):\s*모두 (?:안|겉)뜨기\.?\s*3단\s*\((?:겉면|안면)\):\s*(?:겉|안)(\d+), 턴\.\s*4단\s*\((?:겉면|안면)\):\s*모두 (?:안|겉)뜨기/im);
    const [a,b] = isRight ? ['WS','RS'] : ['RS','WS'];
    const [work,reverse] = isRight ? ['P','K'] : ['K','P'];
    const rows = draft(width, [[setup.page,a,reverse+'ALL'],[setup.page,b,work+'ALL'],
      [shaping.page,a,work+shaping.values[0]+', turn'],[shaping.page,b,reverse+'ALL'],
      [shaping.page,a,work+shaping.values[1]+', turn'],[shaping.page,b,reverse+'ALL']], 'german');
    const increase = isRight
      ? area.require(/^5단\s*\(안면\):\s*이전 안면의\s*[’'‘]턴[’'‘][\s\S]*?안뜨기하고\s*(\d+)\s*코 더 안뜨기[\s\S]*?^6단\s*\(겉면\):\s*마지막\s*(\d+)코 남을 때까지 겉뜨기, M1R, 겉(\d+)\./im)
      : area.require(/^5단\s*\(겉면\):\s*겉(\d+), M1L, 이전 겉면에서\s*[’'‘]턴[’'‘][\s\S]*?겉뜨고\s*(\d+)코 추가로 겉뜨기[\s\S]*?^6단\s*\(안면\):\s*모두 안뜨기\./im);
    const totals = read(area,'위의 1-6단을 1번만 (?:떠주고|뜨고), 5-6단을 (\\d+)번 더 반복합니다' +
      '[\\s\\S]*?바늘에\\s*총\\s*'+sizeVector+'코가 걸려있습니다');
    const times = Number(totals.values[0]) + 1;
    if (!Number.isInteger(times) || times > 100) throw Error(totals.page+'쪽 · 어깨 늘림 반복 횟수를 확인해 주세요.');
    const [first,second,last] = increase.values.map(Number);
    const pass = (face,count)=>({kind:'pastTurn',code:'knit',count,targetFace:face});
    const all = {kind:'last',code:'knit',count:0};
    const knit = count=>({kind:'stitch',code:'knit',count});
    for (let i=0;i<times;i++) {
      if (isRight) {
        if (last !== second) throw Error(increase.page+'쪽 · 늘림 뒤에 남겨 뜨는 코수가 맞지 않아요.');
        rows.push(shoulderShortRow(rows.at(-1),increase.page,'WS',[pass('WS',first)],{turn:true}));
        rows.push(shoulderShortRow(rows.at(-1),increase.page,'RS',[{...all,count:second},knit(second)],
          {insertion:second,increase:'m1rk'}));
        continue;
      }
      const position = rows.at(-1).after-first;
      rows.push(shoulderShortRow(rows.at(-1),increase.page,'RS',[knit(first+1),pass('RS',second)],
        {turn:true,insertion:position,increase:'m1lk'}));
      rows.push(shoulderShortRow(rows.at(-1),increase.page,'WS',[all]));
    }
    if (rows.at(-1).after !== amount(totals.values[1],totals.page)) throw Error(totals.page+'쪽 · 어깨 늘림 뒤의 코수가 맞지 않아요.');
    if (isRight) {
      const next = area.require(/^1단\s*\(안면\):\s*이전 안면에서 '턴'한 곳까지 안뜨기하고\s*(\d+)코 더 안뜨기, 턴/im);
      rows.push(shoulderShortRow(rows.at(-1),next.page,'WS',[pass('WS',Number(next.values[0]))],{turn:true}));
    }
    return makeSection(isRight?'garment-right':'garment-left',label,area.page,{
      rows: [rowLandmark(pickup.page,width,'document-pick-up','코줍기'), ...rows],
      notes:['경사뜨기와 목 쪽 늘림을 같은 단에서 이어 뜹니다. 오른쪽 어깨는 실을 끊지 않고 앞판으로 넘어가요.'],
    });
  }

  const leftSection = shapedShoulder(left,'왼쪽 어깨',false);
  const rightSection = shapedShoulder(right,'오른쪽 어깨',true);
  const firstFront = read(front,'^1단 \\(겉면\\): 마지막 (\\d+)\\s*코 남을\\s*때까지 겉뜨기, M1R, 겉(\\d+),\\s*'+sizeVector+
    '감아코\\s*만들기\\. 이어서 다음과 같이 왼쪽어깨를 뜹니다: 겉(\\d+), M1L, 이전에 왼쪽 어깨의 겉면에서\\s*[’‘\']턴[’‘\']\\s*' +
    '한 곳까지 겉뜨기\\s*하고\\s*(\\d+)\\s*코 더 겉뜨기, 턴');
  const [reservedRight,rightEnd,castBridge,leftBeginning,leftPast] = firstFront.values;
  if (reservedRight!==rightEnd) throw Error(firstFront.page+'쪽 · 오른쪽 어깨 끝에 남길 코수가 맞지 않아요.');
  const bridge = amount(castBridge,firstFront.page);
  const joiningRow = connectShoulders(leftSection.rows.at(-1),rightSection.rows.at(-1),bridge,
    Number(leftBeginning),Number(rightEnd),Number(leftPast),frontWidth,firstFront.page);
  const frontTurns = front.require(/^2단\s*\(안면\):\s*이전에 안면에서 '턴'한 곳까지 안뜨기하고\s*(\d+)코 더 안뜨기, 턴\.\s*3단\s*\(겉면\):\s*이전에 겉면에서 '턴'한 곳까지 겉뜨기하고\s*(\d+)코 더 겉뜨기, 턴\.\s*4단\s*\(안면\):\s*이전에 안면에서 '턴'한 곳까지 안뜨기하고\s*(\d+)코 더 안뜨기, 턴/im);
  const repeatFront = read(front,'^1-4단을 한번만 뜨고, 3단과 4단을\\s*'+sizeVector+'번 더 떠줍니다\\. 마지막 안면을 뜰 땐 턴을' +
    '\\s*하지 않습니다\\. \\(마지막으로 겉면에서 한 경사뜨기 턴에서는 왼쪽 바늘에\\s*'+sizeVector+'코가 남아\\s*있습니다' +
    '(?:[.。)）\\s]*\\(?(다음\\s*단은\\s*겉면입니다))?');
  const [frontTimes,frontReserve] = repeatFront.values.slice(0,2).map(value=>amount(value,repeatFront.page,0));
  const nextIsRightSide = Boolean(repeatFront.values[2]);
  const [secondPast,moreRS,moreWS] = frontTurns.values.map(Number);
  const frontPast = (previous,face,n) => shoulderShortRow(previous,frontTurns.page,face,
    [{kind:'pastTurn',code:'knit',count:n,targetFace:face}],{turn:true});
  const frontRows = [joiningRow,frontPast(joiningRow,'WS',secondPast)];
  for (let i=0;i<=frontTimes;i++) {
    frontRows.push(frontPast(frontRows.at(-1),'RS',moreRS));
    if(i<frontTimes) frontRows.push(frontPast(frontRows.at(-1),'WS',moreWS));
  }
  if (frontRows.at(-1).short?.turnAt !== frontReserve) throw Error(repeatFront.page+'쪽 · 앞 요크 마지막 겉면 턴에 남는 코수가 원문과 맞지 않아요.');
  const finalFrontRow = shoulderShortRow(frontRows.at(-1),repeatFront.page,'WS',[{kind:'last',code:'knit',count:0}]);
  if (!nextIsRightSide) finalFrontRow.provisional = true;
  frontRows.push(finalFrontRow);
  const frontLength = read(front,'소매에서 따라 쟀을 때,\\s*'+sizeVector+'cm 가 될 때까지 뜹니다');
  const firstFrontFit = {...shoulderShortRow(frontRows.at(-1),frontLength.page,'RS',[{kind:'last',code:'knit',count:0}]),local:1};

  const skipBack = read(back, '왼쪽 바늘의 첫\\s*' + sizeVector + '코를 오른쪽 바늘로 거릅니다');
  const skipWidth = amount(skipBack.values[0],skipBack.page);
  const backShort = read(back, '^1단 \\(안면\\): 왼쪽 바늘에\\s*' + sizeVector + '코가 남을 때까지\\s*' +
    sizeVector + '코 안뜨기, 턴\\.\\s*2단 \\(겉면\\): 왼쪽 바늘에\\s*' + sizeVector +
    '코가 남을 때까지 겉뜨기, 턴\\.\\s*3단 \\(안면\\): 왼쪽 바늘에\\s*' + sizeVector + '코가 남을 때까지 안뜨기, 턴');
  const [backRest,backWork,rsRest,wsRest] = backShort.values.map(value => amount(value,backShort.page));
  if (backRest + backWork + skipWidth !== backWidth) throw Error(backShort.page + '쪽 · 첫 경사뜨기의 코수가 맞지 않아요.');
  const backRepeatFrom = back.require(/^1단\s*\(겉면\):\s*이전 겉면의\s*[’'‘]턴[’'‘][\s\S]*?겉뜨기하고\s*(\d+)\s*코 더 겉뜨기[\s\S]*?^2단\s*\(안면\):\s*이전 안면의\s*[’'‘]턴[’'‘][\s\S]*?안뜨기하고\s*(\d+)\s*코 더 안뜨기/im);
  const backRepeat = read(back,'위의 1단과 2단을 총\\s*' + sizeVector +
    '번 반복합니다\\.\\s*\\(마지막 경사뜨기 턴에서는 왼쪽\\s*바늘에\\s*' + sizeVector + '코가 남아있습니다');
  const [backIterations,lastBack] = backRepeat.values.map(value=>amount(value,backRepeat.page));
  const backSteps = [[backShort.page,'WS','P'+(backWork+skipWidth)+', turn'],[backShort.page,'RS','KLAST'+rsRest+', turn'],
    [backShort.page,'WS','PLAST'+wsRest+', turn']];
  for (let i=0;i<backIterations;i++) backSteps.push(
    [backRepeatFrom.page,'RS','KPASTTURN'+backRepeatFrom.values[0]+', turn'],
    [backRepeatFrom.page,'WS','PPASTTURN'+backRepeatFrom.values[1]+', turn'],
  );
  const backRows = capFlatRows(config,backWidth,backSteps,skipWidth,lastBack);
  const backLength = read(back,'세로 길이가\\s*'+sizeVector+'cm(?:\\s+cm)? 가 될 때까지 뜹니다');
  const connectBack = draft(backWidth,[...backSteps,[backLength.page,'RS','Knit'],[backLength.page,'WS','Purl']],'german')
    .slice(-2).map((row,i)=>({...row,local:i+1}));

  const startSleeveRounds = sleeves.require(/^모든 코를 안뜨기로\s*(\d+)단 뜹니다/im);
  const sleeveSkip = read(sleeves,'왼쪽 바늘의 첫\\s*'+sizeVector+'코를 오른쪽 바늘로 거릅니다');
  const sleeveSkipWidth = amount(sleeveSkip.values[0],sleeveSkip.page);
  const cap = sleeves.require(/^1단\s*\(겉면\):\s*겉(\d+), 턴\.\s*2단\s*\(안면\):\s*안(\d+), 턴\.\s*3단\s*\(겉면\):\s*이전에 겉면에서 '턴'한 곳까지 겉뜨기하고\s*(\d+)코 더 겉뜨기, 턴\.\s*4단\s*\(안면\):\s*이전에 안면에서 '턴'한 곳까지 안뜨기하고\s*(\d+)코 더 안뜨기, 턴/im);
  const capRepeat = read(sleeves,'^1-4단을 한 번 뜨고, 3단과 4단을\\s*'+sizeVector+
    '번 반복해줍니다\\. 마지막으로 반복할 때에는\\s*바늘에\\s*'+sizeVector+'코가 남아있습니다');
  const [capIterations,lastCap] = capRepeat.values.map(value=>amount(value,capRepeat.page));
  const [firstCap,secondCap,rsCap,wsCap] = cap.values.map(Number);
  const capSteps = [[cap.page,'RS','K'+(firstCap+sleeveSkipWidth)+', turn'],
    [cap.page,'WS','Make DS, P'+(secondCap-1)+', turn']];
  for (let i=0;i<=capIterations;i++) capSteps.push([cap.page,'RS','KPASTTURN'+rsCap+', turn'],[cap.page,'WS','PPASTTURN'+wsCap+', turn']);
  const sleeveRows = capFlatRows(config,sleeveWidth,capSteps,sleeveSkipWidth,lastCap);
  const startOfRound = sleeves.require(/^단의 시작 부분까지 겉뜨기합니다/im);
  sleeveRows.push(draft(sleeveWidth,[...capSteps,[startOfRound.page,'RS','Knit']],'german').at(-1));
  const sleeveSetupRows = draft(sleeveWidth,instructionRows(Number(startSleeveRounds.values[0]),startSleeveRounds.page,'RND','Purl'));
  const collarBind = neck.require(/^겉뜨기로 뜨면서 덮어씌우기로 코막음합니다/im);
  const sections = [
    makeSection('garment-back','뒷판 요크 경사뜨기',back.page,{rows:[rowLandmark(backCast.page,backWidth,'document-cast-on','코잡기'),...backRows]}),
    makeSection('garment-back-fit','뒷판 요크 길이',backLength.page,{
      rows:connectBack,notes:['코잡기 중앙부터 길이를 재고 안면으로 마쳐요. 앞의 연결 두 단을 입력 단수에 포함해요.'],
      repeat:{...lengthRepeat(amount(backLength.values[0],backLength.page)+'cm',backWidth,backLength.page),
        mode:'flat',startFace:'RS',endFace:'WS',prefixRows:2},
    }),
    leftSection,
    rightSection,
    makeSection('garment-front','앞판 요크 경사뜨기',front.page,{
      rows:frontRows,notes:['양쪽 어깨 사이에 '+bridge+'코를 잡고 양옆을 한 코씩 늘린 뒤에도 이전 턴 위치를 이어서 사용해요.',
        ...(nextIsRightSide ? ['마지막 안면은 중간에서 되돌리지 않고 가장자리까지 안뜨기해요. 다음 단은 겉면에서 시작해요.'] : [])],
      issues:nextIsRightSide ? [] : [{page:repeatFront.page,message:'마지막 안면을 어디에서 마치고 다음 단을 어느 면에서 시작하는지 확인해 주세요.'}],
    }),
    makeSection('garment-front-fit','앞판 요크 길이',frontLength.page,{
      rows:[firstFrontFit],notes:['소매 구멍을 따라 잰 길이예요. 안면에서 마치고, 입력 단수에 첫 겉면 한 단을 포함해요.'],
      repeat:{...lengthRepeat(amount(frontLength.values[0],frontLength.page)+'cm',frontWidth,frontLength.page),
        mode:'flat',startFace:'WS',endFace:'WS',prefixRows:1},
    }),
    makeSection('garment-body','몸통 원형뜨기',body.page,{
      rows:draft(bodyWidth,[[join.page,'RND','Knit']]),
      notes:['앞뒤 요크의 총 '+bodyWidth+'코를 이어 오른쪽 겨드랑이에 시작 마커를 둬요. 길이는 뒤판 코잡기 중앙에서 재요.'],
      repeat:lengthRepeat(amount(bodyLength.values[0],bodyLength.page)+'cm 또는 원하는 전체 길이',bodyWidth,bodyLength.page),
    }),
    edge('garment-hem','몸통 밑단',body,bodyWidth),
    makeSection('garment-sleeve-cap','양쪽 소매 경사뜨기',sleeveStart.page,{
      rows:[rowLandmark(sleeveStart.page,sleeveWidth,'document-pick-up','코줍기'),...sleeveSetupRows,...sleeveRows.map((row,i)=>({...row,local:sleeveSetupRows.length+i+1}))],
      notes:['마지막 턴이 끝나면 시작 표시까지 겉뜨기해 원형으로 이어갑니다. 두 소매에 같은 작업을 해요.'],
    }),
    makeSection('garment-sleeve-body','양쪽 소매 길이',sleeveLength.page,{
      notes:['두 소매에 같은 작업을 해요.'],
      repeat:lengthRepeat(Number(sleeveLength.values[0])+'cm 또는 원하는 길이',sleeveWidth,sleeveLength.page),
    }),
    edge('garment-sleeve-edge','양쪽 소맷단',sleeves,sleeveWidth),
    makeSection('garment-neck','목단',neck.page,{rows:[
      rowLandmark(neckStart.page,neckWidth,'document-pick-up','코줍기'),
      ...draft(neckWidth,instructionRows(Number(neckRun.values[0]),neckRun.page,'RND','Knit')),
      rowLandmark(collarBind.page,neckWidth,'document-bind-off','겉뜨기 방향 코막음','RND'),
    ]}),
    makeSection('garment-finish','실 정리',finishEnds.page,{notes:['남은 실 끝을 정리해요.']}),
  ];
  return {...partialGarment(size,sections),complete:nextIsRightSide};
}

function partialGarment(size,sections) {
  return {size,sections,fixedRows:sections.reduce((sum,section)=>sum+section.rows.filter(row=>row.local>0&&!row.provisional).length-
    (section.repeat?.prefixRows??0),0),complete:false};
}

function englishGarment(pages,size,core,garment) {
  const config = configure(pages,core,garment.sizes,size);
  const {back,left,right,front,body,sleeves,neck,finish} = garment.blocks;
  const {read,amount,draft} = config;

  function shoulder(area, isRight) {
    const starting = read(area,'^Slip\\s*'+sizeVector+'of the resting live sts from the (?:left|right) side of the back yoke cast-on');
    const width = amount(starting.values[0],starting.page);
    const short = area.require(/^Row 1\s*\((RS|WS)\): ([KP])(\d+), turn\.\s*Row 2\s*\((RS|WS)\): (Purl|Knit) to end\.\s*Row 3\s*\((RS|WS)\): (Purl|Knit) to (\d+) sts after last turn, turn\.\s*Row 4\s*\((RS|WS)\): (Purl|Knit) to end\./im);
    const [firstFace,firstWork,firstN,returnFace,returnWork,moreFace,moreWork,moreN,lastFace,lastWork] = short.values;
    const repeating = read(area,'^Work Rows 1-4, then repeat Rows 3 and 4 another\\s*'+sizeVector+
      'times\\s*\\(at the last turn\\s*there are\\s*'+sizeVector+'sts left on the left needle');
    const [iterations,remaining] = repeating.values.map(value=>amount(value,repeating.page,0));
    if (firstFace !== moreFace || returnFace !== lastFace || firstFace === returnFace ||
        ((isRight ? firstFace !== 'WS' : firstFace !== 'RS'))) throw Error(short.page+'쪽 · 어깨 경사뜨기의 시작면을 확인해 주세요.');
    const slope = [[short.page,firstFace,firstWork+firstN+', turn'],[short.page,returnFace,returnWork]];
    for (let i=0;i<=iterations;i++) {
      slope.push([i ? repeating.page : short.page,moreFace,moreWork[0].toUpperCase()+'PASTTURN'+moreN+', turn'],
        [i ? repeating.page : short.page,lastFace,lastWork]);
    }
    const check = draft(width,slope,'german').at(-2);
    const leftToWork = isRight ? width-1-check.short?.turnAt : check.short?.turnAt;
    if (leftToWork!==remaining) throw Error(repeating.page+'쪽 · 어깨 마지막 되돌림 뒤의 코수가 원문과 맞지 않아요.');
    if (isRight) {
      const extra = area.require(/^Next row \(WS\): Purl across\./im);
      slope.push([extra.page,'WS','Purl']);
    }
    const plain = read(area,'^Work Rows? 1 and 2 a total of\\s*'+sizeVector+'times?\\.');
    for (let i=0;i<amount(plain.values[0],plain.page,0);i++) slope.push([plain.page,'RS','Knit'],[plain.page,'WS','Purl']);
    const increase = area.require(/^Row 1 \(RS\): (.+\(1 stitch has been increased\))\.\s*Row 2 \(WS\): Purl across\./im);
    const neckline = read(area,'^Work Rows? 1 and 2 a total of\\s*'+sizeVector+
      'times\\. There are now a total of\\s*'+sizeVector+'sts on the needles for the (?:left|right) shoulder');
    const [increases,finished] = neckline.values.map(value=>amount(value,neckline.page));
    const increaseRows = [];
    for (let i=0;i<increases;i++) increaseRows.push([increase.page,'RS',increase.values[0]],[increase.page,'WS','Purl']);
    const slopeRows = draft(width,slope,'german');
    const unresolvedDoubles = slopeRows.at(-1).short?.doubles.length;
    const rows = unresolvedDoubles
      ? [...slopeRows,...draft(width,increaseRows).map((row,i)=>({...row,local:slopeRows.length+i+1}))]
      : draft(width,[...slope,...increaseRows],'german');
    if (rows.at(-1).after !== finished) throw Error(neckline.page+'쪽 · 목 늘림을 마친 어깨 코수가 맞지 않아요.');
    return makeSection(isRight?'garment-right':'garment-left',isRight?'오른쪽 어깨':'왼쪽 어깨',starting.page,{
      rows,notes:['쉬어 둔 뒤판 코 '+width+'코로 시작해 어깨 경사와 목단 쪽 늘림을 뜹니다.',
        ...(unresolvedDoubles?['첫 목 늘림 단에서 남아 있는 더블 스티치를 각각 한 코로 같이 떠요.']:[])],
    });
  }

  function armhole(area,width) {
    const sequence = area.require(/^Row 1 \(RS\): (K3, M1L, knit to the last 3 sts, M1R, k3 \(2 sts have been increased\))\.\s*Row 2 \(WS\): Purl across\./im);
    const repetition = read(area,'^Work Rows 1 and 2 a total of\\s*'+sizeVector+
      'times\\. There are now a total of\\s*'+sizeVector+'sts on the needles for the (?:back|front)');
    const [times,lastWidth] = repetition.values.map(value=>amount(value,repetition.page));
    const steps = Array.from({length:times},()=>[[sequence.page,'RS',sequence.values[0]],
      [sequence.page,'WS','Purl']]).flat();
    const rows = draft(width,steps);
    if (rows.at(-1).after!==lastWidth) throw Error(repetition.page+'쪽 · 암홀 늘림 뒤 코수가 맞지 않아요.');
    return {rows, width:lastWidth, page:sequence.page};
  }

  function plainYoke(area,width) {
    const plain = area.require(/^Row 1 \(RS\): Knit across\.\s*Row 2 \(WS\): Purl across\./im);
    const repetition = read(area,'Work Rows 1 and 2 a total of\\s*'+sizeVector+
      'times \\(meaning for a total of\\s*'+sizeVector+'rows');
    const [pairs,rows] = repetition.values.map(value=>amount(value,repetition.page));
    if (pairs*2!==rows) throw Error(repetition.page+'쪽 · 메리야스 반복과 전체 단수가 맞지 않아요.');
    const steps = Array.from({length:pairs},()=>[[plain.page,'RS','Knit'],[plain.page,'WS','Purl']]).flat();
    return {page:plain.page,rows:draft(width,steps)};
  }

  const backStart = read(back,'^Cast on\\s*'+sizeVector+'sts on');
  const backWidth = amount(backStart.values[0],backStart.page);
  const holdBack = read(back,'^Slip the first\\s*'+sizeVector+'sts from the left to the right needle \\(without knitting them\\)');
  const heldBack = amount(holdBack.values[0],holdBack.page);
  const backInitial = read(back,'^Join new yarn and knit\\s*'+sizeVector+'sts, until there are\\s*'+sizeVector+
    'sts left on the needle, turn\\.\\s*Next row \\(WS\\): Purl until there are\\s*'+sizeVector+
    'sts left on the needle, turn\\.\\s*Next row \\(RS\\): Knit until there are\\s*'+sizeVector+'sts left on the needle, turn');
  const [backFirst,firstReserved,wsReserved,rsReserved] = backInitial.values.map(value=>amount(value,backInitial.page));
  if (heldBack+backFirst+firstReserved!==backWidth) throw Error(backInitial.page+'쪽 · 뒤판 첫 경사뜨기 코수가 맞지 않아요.');
  const backTurns = back.require(/^Row 1\s*\(WS\): Purl to (\d+) sts after last WS turn[\s\S]*?^Row 2\s*\(RS\): Knit to (\d+) sts after last RS turn/im);
  const backRepeats = read(back,'^Work Rows 1 and 2 a total of\\s*'+sizeVector+'times \\(at the last turn there are\\s*'+sizeVector+'sts left on the left needle');
  const [backPairs,finalReserved] = backRepeats.values.map(value=>amount(value,backRepeats.page));
  const shortSteps = [[backInitial.page,'RS','K'+(heldBack+backFirst)+', turn'],[backInitial.page,'WS','PLAST'+wsReserved+', turn'],
    [backInitial.page,'RS','KLAST'+rsReserved+', turn']];
  for (let i=0;i<backPairs;i++) shortSteps.push([backTurns.page,'WS','PPASTTURN'+backTurns.values[0]+', turn'],
    [backTurns.page,'RS','KPASTTURN'+backTurns.values[1]+', turn']);
  const backShortRows = capFlatRows(config,backWidth,shortSteps,heldBack,finalReserved);
  const backLast = back.require(/^Next row \(WS\): Purl to end of row\./im);
  backShortRows.push(draft(backWidth,[...shortSteps,[backLast.page,'WS','Purl']],'german').at(-1));
  const backStripe = back.require(/Work a (\d+) row wide stripe, when the work\s*measures approx\. (\d+(?:\.\d+)?) cm/im);
  back.require(/the first row of\s+the stripe[^.]*\bRS row\./i);
  const backPlain = plainYoke(back,backWidth);
  const backArmhole = armhole(back,backWidth);
  const leftSection = shoulder(left,false);
  const rightSection = shoulder(right,true);
  const frontJoin = read(front,'^Knit across the\\s*'+sizeVector+'right shoulder sts, cast on\\s*'+sizeVector+
    'new sts in extension of the sts on the needle using the backward loop technique, knit across\\s*the\\s*'+sizeVector+
    'left shoulder sts\\. There are now a total of\\s*'+sizeVector+'sts on the needles for the front');
  const [rightCount,middle,leftCount,frontWidth] = frontJoin.values.map(value=>amount(value,frontJoin.page));
  if (rightCount+middle+leftCount!==frontWidth || rightCount!==rightSection.rows.at(-1).after ||
      leftCount!==leftSection.rows.at(-1).after) throw Error(frontJoin.page+'쪽 · 양쪽 어깨를 연결한 코수가 맞지 않아요.');
  const joiningFront = {
    local:1,face:'RS',pages:[frontJoin.page],before:rightCount+leftCount,after:frontWidth,label:'양쪽 어깨 연결',
    cells:[...Array(leftCount).fill('knit'),...Array(middle).fill('document-cast-on'),...Array(rightCount).fill('knit')],
  };
  const nextFront = front.require(/^Next row \(WS\): Purl across\./im);
  const frontSetup = draft(frontWidth,[[nextFront.page,'WS','Purl']]).map(row=>({...row,local:2}));
  const frontStripe = front.require(/Work a (\d+) row wide stripe in the exact same\s*place as on the back yoke/i);
  front.require(/count the number of rows along the armhole edge/i);
  const frontPlain = plainYoke(front,frontWidth);
  const frontArmhole = armhole(front,frontWidth);

  const bodyTotal = read(body,'There\\s*are now a total of\\s*'+sizeVector+'sts on the needles for the body');
  const bodyWidth = amount(bodyTotal.values[0],bodyTotal.page);
  const bodyJoin = read(body,'^Knit across the\\s*'+sizeVector+'front sts, cast on\\s*'+sizeVector+
    'new\\s*sts for the left underarm[\\s\\S]*?knit\\s*across the\\s*'+sizeVector+
    'back sts, cast on\\s*'+sizeVector+'new sts\\s*for the right underarm');
  const [frontCount,leftUnderarm,backCount,rightUnderarm] = bodyJoin.values.map(value=>amount(value,bodyJoin.page));
  if (frontCount+leftUnderarm+backCount+rightUnderarm!==bodyWidth || frontCount!==frontArmhole.width || backCount!==backArmhole.width) {
    throw Error(bodyJoin.page+'쪽 · 몸통과 겨드랑이 연결의 코수가 맞지 않아요.');
  }
  const bodyLength = read(body,'^Work straight in stockinette stitch until the sweater measures\\s*'+sizeVector+'cm');
  const bodyStripe = read(body,'work (\\d+) rounds-wide stripes with (\\d+) rounds in the\\s*main colour in between\\. Work a total of\\s*'+sizeVector+'stripes on the body\\s*\\(?(?:incl\\.|including)\\s+the stripe\\s+on the yoke');
  const joiningBody = {
    local:0,face:'RS',pages:[bodyJoin.page],before:frontCount+backCount,after:bodyWidth,label:'앞뒤판과 겨드랑이 연결',
    cells:[...Array(rightUnderarm).fill('document-cast-on'),...Array(backCount).fill('knit'),
      ...Array(leftUnderarm).fill('document-cast-on'),...Array(frontCount).fill('knit')],
  };
  const bodyRib = body.require(/^Work (\d+(?:\.\d+)?) cm[^\n]*\bin the round in rib \(k1, p1\)/im);
  const sleevePickup = read(sleeves,'^RS facing, pick up and knit\\s*'+sizeVector+'sts along the armhole');
  const sleeveWidth = amount(sleevePickup.values[0],sleevePickup.page);
  const sleeveTotal = read(sleeves,'There are now a total of\\s*'+sizeVector+'sts on the needle');
  const decrease = sleeves.require(/by\s*working a decrease round as follows: K2tog, knit to the last 2 sts of the round, skp\./i);
  const decreases = read(sleeves,'every\\s*([\\dthndrs(),\\s]+)round a total of\\s*'+sizeVector+'times, by');
  const [interval,times] = decreases.values.map(value=>amount(value,decreases.page));
  const remaining = amount(sleeveTotal.values[0],sleeveTotal.page);
  if (sleeveWidth - times*2 !== remaining) throw Error(sleeveTotal.page+'쪽 · 소매 줄임 뒤의 코수가 맞지 않아요.');
  const sleeveRib = sleeves.require(/^Work (\d+(?:\.\d+)?) cm[^\n]*\bin the round in rib \(k1, p1\)/im);
  const double = body.require(/^Round 1:\s*\*K1, sl1 wyif\*, repeat from \* to \* to end of round\.\s*Round 2:\s*\*Sl1 wyib, p1\*, repeat from \* to \* to end of round\./im);
  const bind = body.require(/^Bind off using the Italian bind-off technique/im);
  const sleeveBind = sleeves.require(/^Work double knitting and bind off using the Italian bind-off technique the same as on the body\./im);
  const capBeginning = read(sleeves,'picked-up sts \\(meaning with\\s*'+sizeVector+'sts on either side of the beginning-of-\\s*round marker');
  const capCenter = amount(capBeginning.values[0],capBeginning.page);
  const cap = sleeves.require(/^Row 1 \(RS\): RS facing, join new yarn (\d+) sts before the marker at the top of the shoulder, k(\d+),\s*slip marker, k(\d+), turn\.\s*Row 2 \(WS\): Purl to (\d+) sts after where new yarn was joined, turn\.\s*Row 3 \(RS\): Knit to (\d+) sts after the last RS turn[\s\S]*?^Row 4 \(WS\): Purl to (\d+) sts after the last WS turn, turn\./im);
  const capRepeat = read(sleeves,'^Work Rows 1-4, then repeat Rows 3 and 4 another\\s*'+sizeVector+
    'times \\(at the last turn there\\s*are\\s*'+sizeVector+'sts left before the beginning of round marker');
  const [capPairs,capHeld] = capRepeat.values.map(value=>amount(value,capRepeat.page));
  const [offset,firstHalf,secondHalf,afterStart,moreCapRS,moreCapWS] = cap.values.map(Number);
  if (capCenter*2!==sleeveWidth || offset!==firstHalf) throw Error(cap.page+'쪽 · 어깨 소매 마커 위치를 확인해 주세요.');
  const capSkip = capCenter-offset;
  const capSteps = [[cap.page,'RS','K'+(capSkip+firstHalf+secondHalf)+', turn'],
    [cap.page,'WS','Make DS, P'+(firstHalf+secondHalf+afterStart-1)+', turn']];
  for(let i=0;i<=capPairs;i++) capSteps.push([cap.page,'RS','KPASTTURN'+moreCapRS+', turn'],[cap.page,'WS','PPASTTURN'+moreCapWS+', turn']);
  const sleeveCap = capFlatRows(config,sleeveWidth,capSteps,capSkip,capHeld);
  const armWhole = sleeves.require(/^beginning of the round is still at the bottom of the armhole\./im);
  sleeveCap.push(draft(sleeveWidth,[...capSteps,[armWhole.page,'RS','Knit']],'german').at(-1));
  const sleeveLength = read(sleeves,'^Work in the round in stockinette stitch until the sleeve measures\\s*'+sizeVector+'cm');
  const sleeveStripe = sleeves.require(/Work a (\d+) rounds wide stripes? along the sleeve\.\s*The first stripe[^.]*same number of rounds from the bottom of the armhole as the first\s*stripe on the body\. A total of (\d+) stripes[^.]*each sleeve\./i);
  const introduction = block(locatedLines(pages).filter(record => record.page >= back.page - 1 && record.page <= back.page));
  const overallStripe = introduction.require(/\bstripes\b[^.\n]{0,45}?(\d+)\s*(?:rows?\s*\/\s*rounds?|rounds?\s*\/\s*rows?)[^.]{0,180}?\bmain colou?r\b[^.]{0,70}?(\d+)\s*(?:rounds?|rows?)/i);
  const [stripeWidth, between] = bodyStripe.values.slice(0,2).map(value => amount(value,bodyStripe.page));
  const [sleeveStripeWidth, sleeveStripeTotal] = sleeveStripe.values.map(value => amount(value,sleeveStripe.page));
  const bodyStripeTotal = amount(bodyStripe.values[2],bodyStripe.page) - 1;
  if ([backStripe.values[0],frontStripe.values[0],overallStripe.values[0],sleeveStripeWidth]
    .some(value => Number(value) !== stripeWidth) || Number(overallStripe.values[1]) !== between ||
    bodyStripeTotal < 1 || bodyStripeTotal > 20 || sleeveStripeTotal > 20) {
    throw Error(bodyStripe.page+'쪽 · 요크, 몸통과 소매의 배색 단수 및 간격을 확인해 주세요.');
  }
  const neckWidthSource = read(neck,'^pick up and knit sts in extension of these around the neck edge until there are a total of\\s*'+sizeVector+'sts on the needle');
  const neckWidth = amount(neckWidthSource.values[0],neckWidthSource.page);
  const neckRib = neck.require(/^Work (\d+) rounds in rib \(k1, p1\)\.\s*Purl across (\d+) round(?:s)? \(folding edge\)\.\s*Work (\d+) rounds in rib \(k1, p1\)\./im);
  const neckBind = neck.require(/^On the next round, close the neck edge by knitting together the sts on the needle with every other stitch/im);
  const ending = finish.require(/^Weave in all ends/im);
  const ribWork = '*K1, P1* repeat until end of round';

  function framed(area,key,label,count,length) {
    const ribRow = draft(count,[[length.page,'RND',ribWork]])[0];
    const target = lengthRepeat(Number(length.values[0])+'cm',count,length.page);
    target.templateRows = [ribRow];
    return makeSection(key,label,area.page,{repeat:target,
      notes:['실측 고무단을 뜬 뒤 이중뜨기 2라운드와 이탈리아식 코막음을 합니다.'],
      rows:[],
    });
  }
  function frameEnd(key,label,count,page,endPage) {
    return makeSection(key,label,page,{rows:[
      ...draft(count,[[page,'RND','*K1, SL1F* repeat until end of round'],[page,'RND','*SL1B, P1* repeat until end of round']]),
      rowLandmark(endPage,count,'document-bind-off','이탈리아식 코막음','RND'),
    ]});
  }
  const sleeveWork = [];
  for (let j=0;j<times;j++) {
    sleeveWork.push(...instructionRows(interval-1,decreases.page,'RND','Knit'),
      [decrease.page,'RND','K2tog, knit to the last 2 sts, SKP']);
  }
  const sleeveRows = draft(sleeveWidth,sleeveWork);
  if (sleeveRows.at(-1).after!==remaining) throw Error(sleeveTotal.page+'쪽 · 소매 줄임 단수가 원문과 맞지 않아요.');
  const ribRows = Number(neckRib.values[0]);
  const fold = Number(neckRib.values[1]);
  const rest = Number(neckRib.values[2]);
  const bodyFit = lengthRepeat(amount(bodyLength.values[0],bodyLength.page)+'cm 또는 원하는 전체 길이',bodyWidth,bodyLength.page);
  const sleeveFit = lengthRepeat(amount(sleeveLength.values[0],sleeveLength.page)+'cm까지 남은 분량',remaining,sleeveLength.page);
  const sections = [
    makeSection('garment-back','뒤판 요크 경사뜨기',back.page,{
      rows:[rowLandmark(backStart.page,backWidth,'document-cast-on','나중에 다시 뜰 수 있게 코잡기'),...backShortRows],
      notes:['처음 '+heldBack+'코는 뜨지 않고 오른쪽 바늘로 옮긴 뒤 새 실을 연결해요.'],
    }),
    makeSection('garment-back-plain','뒤판 요크 배색과 길이',backPlain.page,{
      rows:backPlain.rows,
      issues:[{page:backStripe.page,message:'뒤판의 코잡기 가장자리부터 약 '+backStripe.values[1]+'cm에서 시작하는 첫 배색 겉면 단을 입력해 주세요.'}],
    }),
    makeSection('garment-back-armhole','뒤판 암홀 늘림',backArmhole.page,{rows:backArmhole.rows}),
    leftSection,rightSection,
    makeSection('garment-front','앞판 요크 연결과 배색',front.page,{
      rows:[joiningFront,...frontSetup,...frontPlain.rows.map(row=>({...row,local:row.local+2}))],
      issues:[{page:frontStripe.page,message:'뒤판의 배색 시작 단을 입력하면 암홀 가장자리에서 센 단수를 앞판에도 맞춥니다.'}],
    }),
    makeSection('garment-front-armhole','앞판 암홀 늘림',frontArmhole.page,{rows:frontArmhole.rows}),
    makeSection('garment-body','몸통 연결과 길이',body.page,{
      rows:[joiningBody],
      repeat:{...bodyFit,previewOnly:true},
      notes:['오른쪽 겨드랑이에 새로 잡은 코의 가운데에 시작 마커를 걸고 원형으로 이어요.'],
      issues:[{page:bodyStripe.page,message:'뒤판 배색 시작 단을 입력하면 겨드랑이 연결 단을 포함해 요크 배색과 몸통 배색 사이의 바탕 '+between+'단을 셉니다.'}],
    }),
    framed(body,'garment-body-rib','몸통 고무단',bodyWidth,bodyRib),
    frameEnd('garment-body-end','몸통 끝 이중뜨기와 코막음',bodyWidth,double.page,bind.page),
    makeSection('garment-sleeve-cap','양쪽 소매 코줍기와 경사뜨기',sleevePickup.page,{
      rows:[rowLandmark(sleevePickup.page,sleeveWidth,'document-pick-up','코줍기'),...sleeveCap],
      notes:['어깨 마커 '+offset+'코 앞에서 새 실을 연결해요. 원형 시작점은 계속 겨드랑이에 둬요.'],
    }),
    makeSection('garment-sleeve-decrease','양쪽 소매 줄임',decreases.page,{rows:sleeveRows,
      notes:['원형뜨기로 바꾼 뒤 '+interval+'번째 라운드마다 두 코를 줄입니다. 두 소매에 같은 작업을 해요.'],
      issues:[{page:sleeveStripe.page,message:'몸통과 같은 겨드랑이 기준으로 첫 배색을 넣어요. 뒤판 배색 시작 단을 먼저 입력해 주세요.'}],
    }),
    makeSection('garment-sleeve-fit','양쪽 소매 남은 길이',sleeveLength.page,{
      repeat:{...sleeveFit,previewOnly:true},
      notes:['줄임을 마친 뒤 목표 길이까지 필요한 라운드를 입력해요.'],
    }),
    framed(sleeves,'garment-sleeve-rib','양쪽 소매 고무단',remaining,sleeveRib),
    frameEnd('garment-sleeve-end','양쪽 소매 끝 이중뜨기와 코막음',remaining,sleeveBind.page,sleeveBind.page),
    makeSection('garment-neck','접어 붙이는 목단',neck.page,{rows:[
      rowLandmark(neckWidthSource.page,neckWidth,'document-pick-up','코줍기 후의 전체 코수'),
      ...draft(neckWidth,[...instructionRows(ribRows,neckRib.page,'RND',ribWork),
        ...instructionRows(fold,neckRib.page,'RND','Purl'), ...instructionRows(rest,neckRib.page,'RND',ribWork)]),
      rowLandmark(neckBind.page,neckWidth,'document-bind-off','접어서 붙이며 코막음','RND'),
    ],notes:['뒤판 요크에서 쉬는 코와 목 가장자리에서 새로 주운 코를 합쳐 '+neckWidth+'코예요. 접는 선에서는 안뜨기로 뜹니다.']}),
    makeSection('garment-finish','실 정리',ending.page,{notes:['남은 실 끝을 정리해요.']}),
  ];
  const backPlainRows = backPlain.rows.length;
  const frontPlainRows = frontPlain.rows.length;
  const backArmholeRows = backArmhole.rows.length;
  const frontArmholeRows = frontArmhole.rows.length;

  function placement(backFirst) {
    const fromArmhole = backPlainRows + backArmholeRows - backFirst;
    const frontFirst = frontPlainRows + frontArmholeRows - fromArmhole;
    const bodyFirst = between - (fromArmhole - stripeWidth + 2) + 1;
    return {frontFirst,bodyFirst};
  }

  const choices = backPlain.rows.filter(row => {
    const {frontFirst,bodyFirst} = placement(row.local);
    return row.face === 'RS' && row.local + stripeWidth - 1 <= backPlainRows &&
      frontPlain.rows[frontFirst - 1]?.face === 'RS' && frontFirst + stripeWidth - 1 <= frontPlainRows &&
      bodyFirst >= 1;
  }).map(row => row.local);
  const min = choices[0];
  const max = choices.at(-1);
  const step = 2;
  if (!min || choices.some((value,index) => value !== min + index * step)) {
    throw Error(backStripe.page+'쪽 · 앞뒤 배색을 맞출 수 있는 겉면 단을 확인해 주세요.');
  }
  const span = stripeWidth + between;
  const finalStripeEnd = placement(max).bodyFirst + (Math.max(bodyStripeTotal,sleeveStripeTotal)-1)*span + stripeWidth - 1;
  if (finalStripeEnd > 500) throw Error(bodyStripe.page+'쪽 · 배색 라운드의 전체 범위를 확인해 주세요.');

  function chartFromStripe(backFirst) {
    if (!choices.includes(backFirst)) throw Error('표시된 범위 안의 겉면 단을 골라 주세요.');
    const {frontFirst,bodyFirst} = placement(backFirst);
    const bodyEnd = bodyFirst + (bodyStripeTotal - 1) * span + stripeWidth - 1;
    const sleeveEnd = bodyFirst + (sleeveStripeTotal - 1) * span + stripeWidth - 1;
    const paint = (row,contrast) => ({...row,colors:row.cells.map(cell=>cell ? (contrast?'CC':'MC') : null)});
    const inStripe = (number, first, last) => number >= first && number <= last && (number - first) % span < stripeWidth;
    function round(local, width, page, contrast) {
      return paint({local,face:'RND',pages:[page],before:width,after:width,cells:Array(width).fill('knit')},contrast);
    }
    const bodyRows = Array.from({length:bodyEnd},(_,index)=>round(
      index+1,bodyWidth,bodyStripe.page,inStripe(index+1,bodyFirst,bodyEnd)));
    const sleeveExtra = Array.from({length:Math.max(0,sleeveEnd-sleeveRows.length)},(_,index)=>round(
      index+1,remaining,sleeveStripe.page,inStripe(sleeveRows.length+index+1,bodyFirst,sleeveEnd)));
    const changes = {
      'garment-back-plain':{
        rows:backPlain.rows.map(row=>paint(row,row.local >= backFirst && row.local < backFirst+stripeWidth)),
        notes:['코잡기 가장자리부터 확인한 뒤판 배색은 이 구간의 '+backFirst+'단부터 '+stripeWidth+'단이에요.'],
      },
      'garment-front':{
        rows:[
          paint(joiningFront,false),
          ...frontSetup.map(row=>paint(row,false)),
          ...frontPlain.rows.map(row=>paint({...row,local:row.local+2},row.local >= frontFirst && row.local < frontFirst+stripeWidth)),
        ],
        notes:['앞판은 연결·준비 2단을 포함해 '+(frontFirst+2)+'단부터 배색해요. 각 첫 배색단 이후 겨드랑이까지 앞뒤판의 가장자리 단수가 같아요.'],
      },
      'garment-body':{
        rows:[paint(joiningBody,false),...bodyRows],
        notes:[...sections.find(section=>section.key==='garment-body').notes,
          '겨드랑이를 연결한 단은 바탕색에 포함해요. 이후 첫 바퀴부터 세면 '+bodyFirst+'라운드에 첫 몸통 배색을 넣어요.',
          '요크 배색 1개를 포함하면 몸통 배색은 총 '+(bodyStripeTotal+1)+'개예요. 마지막 배색 뒤에는 바탕색으로 길이를 맞춰요.'],
        repeat:{...bodyFit,prefixRows:bodyEnd,yarn:'MC',countLabel:'겨드랑이 연결 다음부터 뜬 몸통 라운드 총수'},
      },
      'garment-sleeve-decrease':{
        rows:sleeveRows.map(row=>paint(row,inStripe(row.local,bodyFirst,sleeveEnd))),
        notes:[...sections.find(section=>section.key==='garment-sleeve-decrease').notes,
          '겨드랑이에서 센 '+bodyFirst+'라운드에 시작해 각 소매에 배색 '+sleeveStripeTotal+'개를 넣어요. 배색 중에도 코를 줄여요.'],
      },
      'garment-sleeve-fit':{
        rows:sleeveExtra,
        repeat:{...sleeveFit,prefixRows:sleeveExtra.length,yarn:'MC',countLabel:'줄임을 마친 뒤 뜬 라운드 수'},
      },
    };
    const updated = sections.map(section => {
      if (changes[section.key]) return {...section,issues:[],...changes[section.key]};
      return {...section,rows:section.rows.map(row=>paint(row,false)),
        ...(section.repeat && {repeat:{...section.repeat,yarn:'MC'}})};
    });
    return {...partialGarment(size,updated),complete:true};
  }

  return {...partialGarment(size,sections),linkedMeasurement:{
    key:'yoke-stripe-start',
    label:'뒤판 메리야스의 첫 배색 단',
    hint:'뒤판 코잡기 가장자리부터 약 '+backStripe.values[1]+'cm에서 배색을 시작할 겉면 단을 이 차트의 뒤판 메리야스 구간에서 세어 입력하세요. 어깨 경사뜨기는 이 단수에 넣지 않아요.',
    page:backStripe.page,min,max,step,apply:chartFromStripe,
  }};
}

function build(pages,size,{core}) {
  const source = documentParts(pages);
  if (source) return buildHat(pages,size,core,source);
  const garment = garmentParts(pages);
  if (!garment) return null;
  if (garment.kind === 'korean') return koreanGarment(pages,size,core,garment);
  return englishGarment(pages,size,core,garment);
}

const api = {identify, build};
if (typeof module === 'object' && module.exports) module.exports = api;
else window.WrittenFit = api;
})();

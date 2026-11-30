(() => {
'use strict';

const headings = [
  'RIGHT SLEEVE', 'CAST ON FRONT + BACK', 'WORK FRONT + BACK TOGETHER',
  'DIVIDE FOR NECK OPENING', 'WORK FRONT', 'WORK BACK', 'REJOIN FRONT + BACK AND CONTINUE',
  'BIND OFF FRONT + BACK', 'LEFT SLEEVE', 'SEAM', 'WORK COLLAR', 'WORK HEM', 'WEAVE + BLOCK',
];
const cast = 'document-cast-on';
const bind = 'document-bind-off';
const hold = 'document-hold';
const pickup = 'document-pick-up';
const sizeValues = '(\\d+(?:\\s*\\(\\s*\\d+(?:\\s*,\\s*\\d+)*\\s*\\))?)';
const numbers = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine',
  'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen',
  'eighteen', 'nineteen', 'twenty', 'twenty-one', 'twenty-two', 'twenty-three', 'twenty-four'];

function linesOf(pages) {
  return pages.flatMap((text, index) => text.split('\n').map(line => ({
    page: index + 1,
    text: line.normalize('NFKC').replace(/[‐‑‒–—]/g, '-').replace(/[’‘]/g, "'").trim(),
  }))).filter(line => line.text && !/^\d+\s*\/\s*\d+$/.test(line.text));
}

function sizing(lines) {
  const declaration = /^sizes?(?:\s*:\s*(.+))?$/i;
  for (const [index, line] of lines.entries()) {
    const heading = line.text.match(declaration);
    if (!heading) continue;
    const text = heading[1] ?? lines[index + 1]?.text ?? '';
    const labels = text.replace(/[()]/g, ',').split(',').map(label => label.trim()).filter(Boolean);
    const sizes = labels.length === 1 && /^(?:\S+\s+)+\S+$/.test(labels[0])
      && labels[0].split(/\s+/).every(label => /^(?:X*[SML]|[2-9]XL)$/i.test(label))
      ? labels[0].split(/\s+/) : labels;
    if (sizes.length && sizes.length <= 12 && new Set(sizes.map(size => size.toLowerCase())).size === sizes.length
      && sizes.every(size => /^(?:X*[SML]|[2-9]XL|\d+(?:\s*-\s*\d+)?\s*(?:months?|years?)?|(?:one|single) size)$/i.test(size))) {
      return {index, sizes: sizes.map(size => size.replace(/\s*-\s*/g, '–'))};
    }
  }
  return null;
}

function documentTitle(lines, suppliedTitle) {
  return suppliedTitle?.trim() || lines.find(line => line.page === 1
    && line.text.length <= 80 && !/[?!:]$|^https?:|^\p{L}+\s+\d{1,2}\b/iu.test(line.text)
    && !/^(?:sizes?|notes?|pattern|materials|gauge)[.:]?$/i.test(line.text))?.text
    || '서술형 도안';
}

function locate(pages, title) {
  const lines = linesOf(pages);
  const sizeInfo = sizing(lines);
  if (!sizeInfo) return null;
  const {index, sizes} = sizeInfo;
  let last = index;
  const starts = [];
  for (const heading of headings) {
    const at = lines.findIndex((line, index) => index > last && line.text.toUpperCase() === heading);
    if (at < 0) return null;
    starts.push(at);
    last = at;
  }
  return {title: documentTitle(lines, title), lines, starts, sizes};
}

function identify(pages, {title} = {}) {
  const document = locate(pages, title);
  return document ? {title: document.title, sizes: document.sizes} : null;
}

function getBlock(lines, start, end) {
  const heading = lines[start];
  let text = '';
  const offsets = [];
  for (const line of lines.slice(start + 1, end)) {
    offsets.push([text.length, line.page]);
    text += line.text + '\n';
  }
  return {
    heading,
    text,
    find(pattern) {
      const match = text.match(pattern);
      if (!match) throw Error(heading.page + '쪽 · ' + heading.text + ' 구간의 지시를 확인해 주세요.');
      return {values: match.slice(1), page: offsets.findLast(([offset]) => offset <= match.index)?.[1] ?? heading.page};
    },
  };
}

function sizeCount(value, sizeIndex, sizeTotal, scalar = false) {
  const counts = value.match(/\d+/g)?.map(Number) ?? [];
  if ((counts.length !== sizeTotal && !(scalar && counts.length === 1))
    || counts.some(count => !Number.isInteger(count) || count < 1 || count > 500)) {
    throw Error('사이즈별 코수나 반복 횟수를 확인해 주세요.');
  }
  return counts[counts.length === 1 ? 0 : sizeIndex];
}

function makeRow(local, face, page, before, after, segments, label) {
  const cells = segments.flatMap(([code, width]) => Array(width).fill(code));
  const colors = segments.flatMap(([, width, yarn]) => Array(width).fill(yarn ?? null));
  return {local, face, pages: [page], before, after, cells, colors, ...(label && {label})};
}

function plainRow(local, face, page, width, yarn, label, left = 0, right = 0) {
  return makeRow(local, face, page, width, width, [[null, left], ['knit', width, yarn], [null, right]], label);
}

function stripeRows(block, width, sizeIndex, sizeTotal, {offset = 0, padLeft = 0, padRight = 0} = {}) {
  const {values, page} = block.find(
    /^Row\s+1\s*\(right side\)\s*:\s*With Yarn ([AB]),\s*knit to end of row\.\s*Row\s+2\s*\(wrong side\)\s*:\s*With Yarn ([AB]),\s*purl to end of row\.\s*Rows 3 and 4\s*:\s*With Yarn ([AB]),\s*repeat Rows 1 and 2\./im,
  );
  const [first, second, contrast] = values.map(value => value.toUpperCase());
  if (first !== second || first === contrast) throw Error(page + '쪽 · 배색 반복의 두 실을 확인해 주세요.');
  const tails = [...block.text.matchAll(/^Repeat Rows? (1-4|1 and 2|1)\s+([\da-z-]+(?:\s*\([\d,\s]+\))?)\s*(?:more\s+)?times?\b[^.]*\./gim)];
  if (tails.length < 1 || tails[0][1] !== '1-4') throw Error(page + '쪽 · 네 단 반복 횟수를 확인해 주세요.');
  const repeatCount = raw => {
    if (/^\d+/.test(raw)) return sizeCount(raw, sizeIndex, sizeTotal, true);
    const [word, alternatives] = raw.trim().toLowerCase().split(/\s+(?=\()/);
    const value = numbers.indexOf(word);
    if (value < 1) throw Error(page + '쪽 · 반복 횟수를 확인해 주세요.');
    return alternatives ? sizeCount(value + alternatives, sizeIndex, sizeTotal) : value;
  };
  const repeated = [];
  for (const match of tails) {
    repeated.push([match[1].toLowerCase(), repeatCount(match[2])]);
    const then = match[0].match(/,\s*then\s+repeat Rows?\s+(1 and 2|1)\s+one more time\.$/i);
    const parsed = match[0].match(/^Repeat Rows? (?:1-4|1 and 2|1)\s+(?:[\da-z-]+(?:\s*\([\d,\s]+\))?)\s*(?:more\s+)?times?(?:,\s*then\s+repeat Rows?\s+(?:1 and 2|1)\s+one more time)?\.$/i);
    if (!parsed) throw Error(page + '쪽 · 반복 뒤에 이어지는 지시를 확인해 주세요.');
    if (then) repeated.push([then[1].toLowerCase(), 1]);
  }
  const allRepeatLines = block.text.split('\n').filter(line => /^Repeat Rows?\b/i.test(line)).length;
  if (allRepeatLines !== tails.length || repeated.length > 2) throw Error(page + '쪽 · 반복 지시 순서를 확인해 주세요.');
  const repeatSlices = {'1-4': 4, '1 and 2': 2, '1': 1};
  const sequence = [first, first, contrast, contrast].map((yarn, index) => ({yarn, face: index % 2 ? 'WS' : 'RS'}));
  const rows = [...sequence];
  for (const [spec, times] of repeated) {
    for (let index = 0; index < times; index++) rows.push(...sequence.slice(0, repeatSlices[spec]));
  }
  if (rows.length > 1000 || rows.some((row, index) => row.face !== (index % 2 ? 'WS' : 'RS'))) {
    throw Error(page + '쪽 · 반복하는 단의 면과 순서를 확인해 주세요.');
  }
  return rows.map(({face, yarn}, index) => plainRow(index + 1 + offset, face, page, width, yarn, undefined, padLeft, padRight));
}

function section(key, title, block, rows, notes = [], repeat) {
  const pages = [...new Set([block.heading.page, ...rows.flatMap(row => row.pages),
    ...(repeat ? [repeat.page, ...repeat.suffixRows.flatMap(row => row.pages)] : [])])].sort((a, b) => a - b);
  return {key, title, pages, rows, notes, ...(repeat && {repeat})};
}

function measurement(length, width, page, {mode = 'flat', prefixRows = 0, suffixRows = []} = {}) {
  const inches = Number(length);
  if (!(inches > 0 && inches <= 50)) throw Error(page + '쪽 · 길이 지시를 확인해 주세요.');
  return {
    lengthLabel: inches + '인치 (' + Number((inches * 2.54).toFixed(2)) + 'cm)',
    yarn: 'A', mode, stitches: width, startFace: mode === 'round' ? 'RND' : 'RS',
    ...(mode === 'flat' && {endFace: 'WS'}), prefixRows, suffixRows, page,
  };
}

function build(pages, size, {title: suppliedTitle} = {}) {
  const document = locate(pages, suppliedTitle);
  const sizeIndex = document?.sizes.indexOf(size) ?? -1;
  if (sizeIndex < 0) throw Error('도안과 사이즈를 확인해 주세요.');
  const {title, lines, starts, sizes} = document;
  const [right, bodyCast, shoulder, divide, front, back, rejoin, bodyBind, left, seam,
    collar, hem, finish] = starts.map((index, position) => getBlock(lines, index, starts[position + 1]));
  const read = (block, pattern) => block.find(new RegExp(pattern, 'im'));
  const count = value => sizeCount(value, sizeIndex, sizes.length);

  const rightCast = read(right, '^With Yarn A, cast on ' + sizeValues + ' stitches\\b');
  const sleeve = count(rightCast.values[0]);
  const setup = right.find(/^Set-Up Row\s*\(wrong side\)\s*:\s*Purl to end of row\./im);
  const rightLength = right.find(/^Continue in stockinette stitch,\s*knitting right-side rows and purling wrong-side rows,\s*until\s*piece measures approximately (\d+(?:\.\d+)?) inch(?:es)? from cast-on edge,[\s\S]*?ending with a wrong-\s*side row\./im);

  const addFront = read(bodyCast, '^Row 1 \\(right side\\)\\s*:\\s*With Yarn A and using a Cable Cast On, cast on ' + sizeValues +
    '\\s+stitches for Front, knit to end of row\\.\\s*\\[' + sizeValues + ' stitches\\]');
  const addBack = read(bodyCast, '^Row 2 \\(wrong side\\)\\s*:\\s*Cable cast on ' + sizeValues +
    '\\s+stitches for Back, purl to end of row\\.\\s*\\[' + sizeValues + ' stitches\\]');
  const [frontAdd, firstBody] = addFront.values.map(count);
  const [backAdd, body] = addBack.values.map(count);
  const division = read(divide, '^Division Row \\(right side\\)\\s*:\\s*With Yarn ([AB]), k' + sizeValues +
    ',\\s*place remaining ' + sizeValues + '\\s+stitches onto stitch holders or scrap yarn for Back without working\\.\\s*\\[' +
    sizeValues + '\\s+stitches remain for Front\\]');
  const [divisionYarn, ...divisionValues] = division.values;
  const [frontWidth, backWidth, frontRemains] = divisionValues.map(count);
  const nextFront = divide.find(/^Next Row\s*\(wrong side\)\s*:\s*With Yarn ([AB]),\s*purl to end of row\./im);
  const resumeBack = read(back, '^With right side facing you, return on-hold Back stitches to working needles\\.\\s*\\[' + sizeValues + '\\s+stitches\\]');
  const joined = read(rejoin, '^With right side facing you, return on-hold Front stitches to working needles\\.\\s*\\[' + sizeValues + '\\s+stitches\\]');
  const remove = read(bodyBind, '^Bind Off Row \\(wrong side\\)\\s*:\\s*With Yarn A, bind off ' + sizeValues +
    ' stitches purlwise, p' + sizeValues + ', bind off ' + sizeValues +
    '\\s+stitches purlwise\\.\\s*\\[' + sizeValues + ' stitches remain for\\s*Left Sleeve\\]');
  const [backRemoved, innerPurls, frontRemoved, remaining] = remove.values.map(count);
  if (frontAdd + sleeve !== firstBody || backAdd + firstBody !== body || frontWidth + backWidth !== body
    || frontRemains !== frontWidth || count(resumeBack.values[0]) !== backWidth || count(joined.values[0]) !== body
    || body - backRemoved - frontRemoved !== remaining || innerPurls + 1 !== remaining || remaining !== sleeve) {
    throw Error('몸통을 연결하거나 소매로 나누는 코수가 원문의 합계와 맞지 않아요.');
  }
  const leftLength = left.find(/^With Yarn A,\s*continue in stockinette stitch for (\d+(?:\.\d+)?) inch(?:es)?,\s*ending with a wrong-side row\./im);
  const leftEnd = left.find(/^With right side facing you,\s*bind off all stitches knitwise\./im);
  seam.find(/\bwrong sides are together\b[\s\S]*?\bStitches To Stitches for Body and Mattress\s*Stitch for Sleeve\b[\s\S]*?\bRepeat for other side\./i);
  finish.find(/^Weave in all ends and machine wash and dry\./im);

  const stripe = (block, width, options) => stripeRows(block, width, sizeIndex, sizes.length, options);
  const rightStripe = stripe(right, sleeve);
  const rightBody = stripe(shoulder, body);
  const frontRows = stripe(front, frontWidth, {offset: 2, padLeft: backWidth});
  const backRows = stripe(back, backWidth, {padRight: frontWidth});
  const leftBody = stripe(rejoin, body);
  const leftStripe = stripe(left, sleeve);
  if ([rightStripe, rightBody, frontRows, backRows, leftStripe].some(rows => rows.at(-1).face !== 'WS')
      || leftBody.at(-1).face !== 'RS' || frontRows.length + 2 !== backRows.length) {
    throw Error('소매·몸통을 이어 뜨는 면이나 앞판과 뒤판의 목 구간 단수가 맞지 않아요.');
  }

  function edge(key, label, block, wording) {
    const start = read(block, '\\bYarn A to pick up and knit ' + sizeValues + '\\s+stitches evenly around ' + wording);
    const width = count(start.values[0]);
    const length = block.find(/^Knit every round until (?:Collar|Hem) measures (\d+(?:\.\d+)?) inch(?:es)?,\s*unrolled\./im);
    const end = block.find(/^Bind off all stitches loosely\b/im);
    return section(key, label, block, [makeRow(0, 'RND', start.page, 0, width, [[pickup, width, 'A']], '코줍기')],
      ['실 A로 코를 고르게 줍고 마커를 둔 뒤 원형으로 잇습니다. 말린 부분을 펴서 길이를 재고 마지막 코는 느슨하게 막습니다.'],
      measurement(length.values[0], width, length.page, {
        mode: 'round', suffixRows: [makeRow(0, 'RND', end.page, width, 0, [[bind, width, 'A']], '코막음')],
      }));
  }

  const sections = [
    section('right-cuff', '오른쪽 소맷단', right, [
      makeRow(0, null, rightCast.page, 0, sleeve, [[cast, sleeve, 'A']], '코잡기'),
      plainRow(1, 'WS', setup.page, sleeve, 'A', '준비단'),
    ], ['준비단은 안면에서 뜨며 소맷단 단수에 포함됩니다. 말린 부분을 펴서 길이를 잽니다.'],
    measurement(rightLength.values[0], sleeve, rightLength.page, {prefixRows: 1})),
    section('right-sleeve', '오른쪽 소매 배색', right, rightStripe),
    section('body-cast', '몸통 코 늘리기', bodyCast, [
      makeRow(1, 'RS', addFront.page, sleeve, firstBody, [[null, backAdd], ['knit', sleeve, 'A'], [cast, frontAdd, 'A']], '앞판 코잡기'),
      makeRow(2, 'WS', addBack.page, firstBody, body, [[cast, backAdd, 'A'], ['knit', firstBody, 'A']], '뒤판 코잡기'),
    ], ['기존 소매 코 양쪽에 케이블 코잡기로 앞판과 뒤판을 더합니다.']),
    section('right-shoulder', '오른쪽 어깨 · 앞뒤판 함께', shoulder, rightBody),
    section('front-neck', '목트임 · 앞판', divide, [
      makeRow(1, 'RS', division.page, body, frontWidth, [[hold, backWidth], ['knit', frontWidth, divisionYarn.toUpperCase()]], '앞판·뒤판 나누기'),
      plainRow(2, 'WS', nextFront.page, frontWidth, nextFront.values[0].toUpperCase(), undefined, backWidth),
      ...frontRows,
    ], ['첫 단은 앞판만 뜨고 뒤판 코는 쉬게 둡니다. 차트의 3단부터 원문의 앞판 배색 1단이 시작됩니다. 이 구간 끝에서 앞판도 쉬게 둡니다.']),
    section('back-neck', '목트임 · 뒤판', back, backRows, ['쉬고 있던 뒤판 코를 바늘로 옮겨 겉면부터 뜹니다.']),
    section('left-shoulder', '왼쪽 어깨 · 앞뒤판 합치기', rejoin, leftBody, ['앞판의 코를 다시 올려 앞뒤판을 한 줄로 잇습니다.']),
    section('body-bind', '몸통 가장자리 코막음', bodyBind, [
      makeRow(1, 'WS', remove.page, body, remaining, [[bind, backRemoved, 'A'], ['knit', remaining, 'A'], [bind, frontRemoved, 'A']], '몸통 코막음'),
    ], ['안면에서 양끝을 안뜨기 방향으로 막습니다. 첫 코막음에서 바늘에 남는 한 코를 포함해 가운데 소매 코가 남습니다.']),
    section('left-sleeve', '왼쪽 소매 배색', left, leftStripe),
    section('left-cuff', '왼쪽 소맷단', left, [], ['길이가 맞으면 다음 겉면에서 겉뜨기 방향으로 코를 막습니다.'],
      measurement(leftLength.values[0], sleeve, leftLength.page, {
        suffixRows: [makeRow(0, 'RS', leftEnd.page, sleeve, 0, [[bind, sleeve, 'A']], '코막음')],
      })),
    section('seam', '몸통과 소매 봉합', seam, [], ['안면끼리 맞대고 실 A로 몸통 옆선은 코와 코를 맞춰 잇고, 소매 아래선은 매트리스 스티치로 잇습니다.']),
    edge('collar', '목둘레', collar, 'Neck Opening'),
    edge('hem', '밑단', hem, 'bottom edge'),
    section('finish', '실 정리와 블로킹', finish, [], ['실 끝을 숨기고 원문의 세탁과 건조 안내를 따릅니다.']),
  ];
  const fixedRows = sections.reduce((total, part) => total + (part.repeat ? 0 : part.rows.length), 0);
  return {title, size, sections, fixedRows, complete: true};
}

const api = {identify, build};
if (typeof module === 'object' && module.exports) module.exports = api;
else window.WrittenDocument = api;
})();

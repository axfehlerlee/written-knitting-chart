(() => {
'use strict';

const symbols = {
  knitBelow: ['KB', '바로 아래 단의 코에 겉뜨기'],
  'document-established': ['·', '원문에 정해진 무늬대로 뜨는 코 · 뜨는 동작 확인 필요'],
};

const castOn = /^With\s+(?:MAIN\s+COLOR\s+|MC)([1-9])\b[^.]{0,130}?\bcast on\s+(\d+(?:\s*\([\d\s,]+\))?)\s*(?:stitches|sts?)\b/i;
const briocheLines = [
  /^Brioche\s+set[- ]?up\s+(?:round|rnd)\s+1\s*:/i,
  /^Brioche\s+set[- ]?up\s+(?:round|rnd)\s+2\s*:/i,
  /^Brioche\s+knit\s+(?:round|rnd)\s*:/i,
  /^Brioche\s+purl\s+(?:round|rnd)\s*:/i,
];
const repeatBrioche = /^Repeat\s+(?:the\s+)?Brioche\s+Knit\s+(?:Round|Rnd)\s*(?:\+|and|&)\s*(?:the\s+)?Brioche\s+Purl\s+(?:Round|Rnd)\s+until\b/i;
const knitBelow = /\*\s*K1\s*,\s*knit\s+(?:into\s+)?(?:the\s+)?stitch below\s*\*\s*repeat\s+(?:between\s+the\s+(?:"\*\s*\*"|“\*\s*\*”)s?\s+)?(?:for the rest|until the end|to the end)\s+of\s+(?:the\s+)?round\s*\.?$/i;
const setFaux = /^Rnd\s+1\s*:\s*(?:Join(?: on)?\s+(CC\d?)\s+and|With\s+(CC\d?)\s*,?)\s+knit\s*\.$/i;
const workFaux = /^Rnd\s+2\s*:\s*/i;
const plainRound = /^Rnd\s+(\d+)\s*:\s*Knit\s*\.$/i;
const repeatFaux = /^Repeat\s+(?:Rnds?|Rounds?)\s*2\s*(?:\+|-|&|and)\s*3\s+(\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)(?:\s+more)?\s+times?\s*\.$/i;
const decreaseStart = /^Decrease\s+(?:Rnd|Round)\s+(\d+)\s*:/i;
const decreaseWork = /^Decrease\s+(?:Rnd|Round)\s+\d+\s*:\s*\*\s*Work\s+(\d+(?:\s*\([\d\s,]+\))?)\s*(?:stitches|sts?)\s+in\s+Faux\s+Fisherman['’]?s?\s+Rib\s+pattern\s+as\s+established\s*,\s*K2tog\s*\*\s*repeat\s+(?:between\s+the\s+(?:"\*\s*\*"|“\*\s*\*”)s?\s+)?(?:until|to)\s+(?:the\s+)?end\s+of\s+(?:the\s+)?round\.?\s*\(\s*(\d+(?:\s*\([\d\s,]+\))?)\s*(?:stitches|sts?)\s*\)/i;
const repeatCrown = /^Repeat\s+(?:Rnds?|Rounds?)\s*2\s*(?:-|through|to)\s*4\s*\.$/i;
const bindOff = /^Bind off all (?:stitches|sts?)\b/i;
const keepFauxColumns = /\bkeep\s+faux\s+fisherman['’]?s?\s+rib\s+pattern\s+(?:correct\s+)?as established\s+throughout\s+(?:the\s+)?decreases\b/i;
const quantities = ['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve'];

function entriesOf(pages) {
  return pages.flatMap((text, index) => text.split('\n')
    .map(line => line.trim().normalize('NFKC').replace(/[‐‑‒–—]/g, '-'))
    .filter(text => text && !/^\d+(?:\s*\/\s*\d+)?$/.test(text))
    .map(text => ({text, page: index + 1})));
}

function paragraph(entries, first, end) {
  return entries.slice(first, end).map(entry => entry.text).join(' ')
    .replace(/([a-z]{2,})-\s+([a-z]{2,})/gi, '$1$2');
}

function countList(text) {
  const values = (text.match(/\d+/g) ?? []).map(Number);
  return values.length && values.length <= 12 && values.every(n => n > 0 && n <= 500) ? values : [];
}

function inspect(pages) {
  const entries = entriesOf(pages);
  let previous = -1;
  const starts = [];
  for (const pattern of briocheLines) {
    const next = entries.findIndex((entry, index) => index > previous && pattern.test(entry.text));
    if (next < 0) return null;
    starts.push(next);
    previous = next;
  }
  const castIndex = entries.findLastIndex((entry, index) => index < starts[0]
    && castOn.test(paragraph(entries, index, Math.min(index + 4, starts[0]))));
  if (castIndex < 0) return null;
  const cast = castOn.exec(paragraph(entries, castIndex, starts[0]));
  const counts = countList(cast[2]);
  if (!counts.length) return null;
  const fit = entries.findIndex((entry, index) => index > starts[3] && repeatBrioche.test(entry.text));
  if (fit < 0) return null;
  const sizes = counts.length === 1 ? ['공통'] : counts.length === 2 && counts[0] < counts[1]
    ? ['작은 사이즈', '큰 사이즈'] : counts.map((_, index) => '사이즈 ' + (index + 1));
  return {entries, starts, castIndex, castColor: 'MC' + cast[1], fit, counts, sizes};
}

function identify(pages) {
  const source = inspect(pages);
  return source && {sizes: source.sizes};
}

function makeRow(local, page, before, cells, yarn, label = '') {
  return {
    local, face: 'RND', before, after: cells.length, cells, pages: [page],
    ...(yarn && {colors: Array(cells.length).fill(yarn)}),
    ...(label && {label}),
  };
}

function actionRow(page, width, yarn) {
  return {
    ...makeRow(0, page, width, Array(width).fill('document-bind-off'), yarn, '코막음'),
    after: 0,
  };
}

function part(key, title, page, rows, options = {}) {
  const pages = [...new Set([page, ...rows.flatMap(row => row.pages),
    ...(options.repeat?.templateRows?.flatMap(row => row.pages) ?? []),
    ...(options.issues?.map(issue => issue.page) ?? []),
  ])].sort((a, b) => a - b);
  return {key, title, rows, pages, notes: [], ...options};
}

function branchSummary(sections, fixedRows) {
  return {sections, fixedRows, complete: sections.every(section => !section.issues?.length)};
}

function assertBriocheRows(core, pages, source, size, width) {
  const {entries, castIndex, starts, fit} = source;
  const isolated = pages.map((_, index) => entries.slice(castIndex, fit).filter(entry => entry.page === index + 1)
    .map(entry => entry.text).join('\n'));
  const first = core.extract(isolated, '공통');
  const raw = first.rows.split('\n').filter(Boolean);
  if (first.pending.length || raw.length !== starts.length) throw Error('브리오슈 두 준비 라운드와 배색 반복 지시를 원문에서 확인해 주세요.');
  const draft = (rows, reviews = []) => core.draft({
    size, rows: rows.join('\n'), pageCount: pages.length, startStitches: width, reviews,
  }).pieces[0].rows.map(({label, ...row}) => row);
  const setup = draft(raw.slice(0, 2));
  try {
    const pair = draft(raw).slice(2);
    if (!sameOvers(setup[1], pair[1])) throw Error('두 라운드를 다시 반복할 때 바늘비우기 열이 이어지지 않아요.');
    return {setup, pair};
  } catch (error) {
    if (error.review !== 'brioche-knit' || !error.reviewKey) return {setup, error};
    const pair = draft(raw, [error.reviewKey]).slice(2);
    if (!sameOvers(setup[1], pair[1])) return {setup, error};
    return {setup, pair, error};
  }
}

function sameOvers(initial, current) {
  return (initial.overs ?? []).join(',') === (current.overs ?? []).join(',');
}

function verifiedFaux(entries, from, width) {
  const start = entries.findIndex((entry, index) => index >= from && setFaux.test(entry.text));
  if (start < 0) return null;
  const first = entries[start];
  const startYarn = setFaux.exec(first.text);
  const yarn = (startYarn[1] || startYarn[2]).toUpperCase();
  const next = entries.findIndex((entry, index) => index > start && plainRound.test(entry.text));
  const third = entries[next];
  const repeat = entries[next + 1];
  if (next <= start || !workFaux.test(entries[start + 1]?.text ?? '')
    || !knitBelow.test(paragraph(entries, start + 1, next).replace(workFaux, ''))
    || plainRound.exec(third.text)[1] !== '3' || !repeatFaux.test(repeat?.text ?? '') || width % 2) return null;
  const n = repeatFaux.exec(repeat.text)[1].toLowerCase();
  const repeats = /^\d+$/.test(n) ? Number(n) : quantities.indexOf(n);
  if (!(repeats >= 1 && repeats <= 100)) return null;
  const rows = [makeRow(1, first.page, width, Array(width).fill('knit'), yarn)];
  for (let index = 0; index <= repeats; index++) {
    const page = index ? repeat.page : entries[start + 1].page;
    rows.push(makeRow(rows.length + 1, page, width, belowCells(width), yarn));
    rows.push(makeRow(rows.length + 1, index ? repeat.page : third.page, width, Array(width).fill('knit'), yarn));
  }
  return {section: part('faux-fishermans-rib', '변형 피셔맨 리브', first.page, rows), yarn, end: next + 2};
}

function belowCells(width) {
  return Array.from({length: width}, (_, index) => index % 2 ? 'knit' : 'knitBelow');
}

function decreaseCells(before, work, keepColumns) {
  const cells = [];
  for (let start = 0; start < before; start += work + 2) {
    for (let offset = 0; offset < work; offset++) {
      const index = start + offset;
      cells.push(keepColumns ? (index % 2 ? 'knitBelow' : 'knit') : 'document-established');
    }
    cells.push('k2tog');
  }
  return cells.reverse();
}

function crownRows(entries, from, width, yarn, sizeIndex, sizeCount) {
  const starts = entries.flatMap((entry, index) => index >= from && decreaseStart.test(entry.text) ? [index] : []);
  if (!starts.length || starts.length > 50) return null;
  const first = entries[starts[0]];
  const keepColumns = keepFauxColumns.test(paragraph(entries,from,starts[0]));
  const rows = [];
  let fixedRows = 0;
  let before = width;
  for (const [index, start] of starts.entries()) {
    const entry = entries[start];
    const next = starts[index + 1] ?? entries.length;
    const match = decreaseWork.exec(paragraph(entries, start, Math.min(start + 5, next)));
    if (!match || Number(decreaseStart.exec(entry.text)[1]) !== index + 1) return null;
    const established = countList(match[1]);
    const statedAfter = countList(match[2]);
    if (established.length !== sizeCount || statedAfter.length !== sizeCount) return null;
    const g = established[sizeIndex];
    const decreaseCount = before / (g + 2);
    if (!Number.isInteger(decreaseCount) || before - decreaseCount !== statedAfter[sizeIndex]) return null;
    const cells = decreaseCells(before,g,keepColumns);
    rows.push(makeRow(rows.length + 1, entry.page, before, cells, yarn, keepColumns ? '무늬를 유지하며 줄임' : '줄임 위치'));
    if (keepColumns) fixedRows++;
    before = statedAfter[sizeIndex];
    if (index === starts.length - 1) break;
    const inter = entries.slice(start + 1, next);
    const anchor = inter.findIndex(entry => index === 0 ? plainRound.exec(entry.text)?.[1] === '2' : repeatCrown.test(entry.text));
    if (anchor < 0 || before % 2) return null;
    let rowPages = [inter[anchor].page, inter[anchor].page, inter[anchor].page];
    if (index === 0) {
      const after = inter.findIndex(entry => plainRound.exec(entry.text)?.[1] === '4');
      if (after <= anchor + 1 || !/^Rnd\s+3\s*:/i.test(inter[anchor + 1].text)
        || !knitBelow.test(paragraph(inter, anchor + 1, after).replace(/^Rnd\s+3\s*:\s*/i, ''))) return null;
      rowPages = [inter[anchor].page, inter[anchor + 1].page, inter[after].page];
    }
    const knit = Array(before).fill('knit');
    for (const [step, cells] of [knit, belowCells(before), knit].entries()) {
      rows.push(makeRow(rows.length + 1, rowPages[step], before, cells, yarn));
      fixedRows++;
    }
  }
  const afterLast = starts.at(-1);
  const final = entries.findIndex((entry, index) => index > afterLast && /^Next\s+(?:Rnd|Round)\s*:\s*Knit\s*\.$/i.test(entry.text));
  const ending = entries.findIndex((entry, index) => index > final && bindOff.test(entry.text));
  if (final < 0 || ending < 0) return null;
  rows.push(makeRow(rows.length + 1, entries[final].page, before, Array(before).fill('knit'), yarn));
  fixedRows++;
  rows.push(actionRow(entries[ending].page, before, yarn));
  const options = keepColumns
    ? {notes:['줄임에 들어가기 전 무늬단의 열을 따라 겉뜨기와 아래 코 뜨기를 표시합니다. 두 코를 함께 뜬 뒤에도 아직 뜨지 않은 코는 기존 열을 따릅니다.']}
    : {issues:[{page: first.page, message: '줄임 위치와 코수는 원문과 맞습니다. 점 기호는 무늬를 유지하는 코이며, 겉뜨기와 아래 코 뜨기의 위치는 원문과 대조해 주세요.'}]};
  return {fixedRows, section: part('faux-crown', '정수리 줄임과 코막음', first.page, rows, options), end: ending + 1};
}

function build(pages, size, {core}) {
  const source = inspect(pages);
  if (!source || !source.sizes.includes(size)) return null;
  const {entries, fit, counts, castIndex, castColor} = source;
  const sizeIndex = source.sizes.indexOf(size);
  const width = counts[sizeIndex];
  const castPage = entries[castIndex].page;
  const fitPage = entries[fit].page;
  const cast = makeRow(0, castPage, 0, Array(width).fill('document-cast-on'), castColor, '코잡기');
  cast.face = null;
  let setup = [], pair, error;
  try { ({setup, pair, error} = assertBriocheRows(core, pages, source, size, width)); }
  catch (problem) { error = problem; }
  const fitInstruction = paragraph(entries, fit, fit + 4);
  const length = fitInstruction.match(/\bmeasures\s+(\d+(?:\.\d+)?)\s*(?:["”″]|inch(?:es)?|cm)\s*(?:from|long|tall)\b/i);
  const measured = length?.[0].match(/cm\b/i) ? length?.[1] + 'cm' : length?.[1] + '인치';
  const issues = [];
  if (error) issues.push({page: entries[source.starts[2]].page, message: error.message.replace(/^\d+쪽\s+\d+라운드\s*·\s*/, '')});
  if (!length) issues.push({page: fitPage, message: '브리오슈 반복을 마치는 길이를 원문에서 확인해 주세요.'});
  const repeat = pair && length && {
    lengthLabel: measured, mode: 'round', startFace: 'RND', prefixRows: 2, cycleLength: pair.length, yarn: castColor,
    stitches: width, suffixRows: [], page: fitPage, templateRows: pair,
    ...(error && {previewOnly:true,reviewLabel:'겹코를 BRK로 읽어 반복 펼치기'}),
  };
  const notes = [];
  if (setup.length) notes.push('원형 브리오슈의 준비 라운드 두 개를 차트에서 확인할 수 있습니다.');
  if (/\bfrom\s+(?:the\s+)?cast[- ]on edge\b/i.test(fitInstruction)) notes.push('반복의 길이는 코잡기에서부터 잽니다.');
  const sections = [part('two-color-brioche', '두 색 브리오슈', castPage, [cast, ...setup], {
    notes,
    ...(repeat && {repeat}), ...(issues.length && {issues}),
  })];
  let fixedRows = setup.length;
  const faux = verifiedFaux(entries, fit + 1, width);
  if (!faux) {
    const ending = entries.findIndex((entry, index) => index > fit && bindOff.test(entry.text));
    const remaining = entries.slice(fit + 1);
    const otherRows = remaining.find(entry => /^(?:Rnd|Round|Decrease|Next\s+(?:row|round)|pick up|cast on)\b/i.test(entry.text));
    if (ending >= 0 && !otherRows) {
      sections.push(part('special-bind-off', '코막음', entries[ending].page, [actionRow(entries[ending].page, width, null)]));
    } else {
      const page = otherRows?.page ?? fitPage;
      sections.push(part('special-rest', '이후 작업', page, [], {
        issues: [{page, message: '브리오슈 이후의 무늬 또는 마무리 지시를 원문에서 확인해 주세요.'}],
      }));
    }
    return branchSummary(sections, fixedRows);
  }
  sections.push(faux.section);
  fixedRows += faux.section.rows.length;
  const crown = crownRows(entries, faux.end, width, faux.yarn, sizeIndex, counts.length);
  if (!crown) {
    const page = entries[faux.end]?.page ?? fitPage;
    sections.push(part('faux-crown-review', '정수리와 마무리', page, [], {
      issues: [{page, message: '정수리 줄임과 남은 코수, 코막음 지시를 원문에서 확인해 주세요.'}],
    }));
    return branchSummary(sections, fixedRows);
  }
  sections.push(crown.section);
  fixedRows += crown.fixedRows;
  const finish = entries.slice(crown.end).find(({text}) => /^You will be gathering\b|^Gather\b/i.test(text));
  if (finish) {
    const notes = [/(?:2|two) phases/i.test(finish.text)
      ? '정수리를 두 번에 나누어 모아 닫는 작업입니다.' : '정수리를 모아 닫는 작업입니다.'];
    if (entries.slice(crown.end).some(({text}) => /pom[ -]?pom/i.test(text))) {
      notes.push('방울 장식과 실 정리는 원문의 마무리 안내를 따릅니다.');
    }
    sections.push(part('special-finish', '모아 당기기와 마무리', finish.page, [], {notes}));
  }
  return branchSummary(sections, fixedRows);
}

const api = {identify, build, symbols};
if (typeof module === 'object' && module.exports) module.exports = api;
else window.WrittenSpecial = api;
})();

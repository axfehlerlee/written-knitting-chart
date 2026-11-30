(() => {
'use strict';

const browser = typeof module !== 'object' || !module.exports;
const core = browser ? window.WrittenChart : require('./chart-core.js');
const rowLine = /^(?:(?:row|round|rnd)\s*\d+|\d+\s*(?:라운드|단))\s*(?:[(（:：]|(?:RS|WS|겉면|안면)\s*[:：])|^(?:rows|rounds|rnds)\s*\d+\s+(?:and|&)\s+\d+/i;
const namedRow = /^(set[- ]?up|next)\s+(row|round|rnd)\s*(\([^)]*\))?\s*:\s*(.+)$/i;
const extraRows = /^repeat\s+(rows?|rounds?|rnds?)\s*(\d+)(?:\s*(?:-|through|to)\s*(\d+))?\s+(?:(once|twice)(?:\s+more)?|(\w+(?:-\w+)?)(?:\s+more)?\s+times?)\.?$/i;
const extraRowsKo = /^(\d+)(?:\s*[-~]\s*(\d+))?\s*단(?:을|를)?\s*(\d+)\s*(?:번|회)\s*(?:더\s*)?반복(?:합니다|해요|하세요|해\s*줍니다)?[.。]?$/;
const sectionTitle = /^(?:(?:working|work|shape|shaping|join|knit)\s+(?:the\s+)?)?(?:(?:left|right|upper|lower)\s+)?(?:back(?:\s+yoke)?|front(?:\s+yoke)?|yoke|body|sleeves?|shoulders?|shoulder shaping|neckline|neck(?:band| opening| shaping| edge)?|collar|cuffs?|hem|edging|brim|crown(?:\s+(?:shaping|decreases?))?|ribbing|assembly|finishing|seaming|cast on|bind off)(?:\s*(?::|\([^)]*\)))?$/i;
const koreanSection = /^(?:(?:오른쪽|왼쪽|우측|좌측|앞|뒤)\s*)?(?:어깨|몸통|뒤판|앞판|소매|소맷단|밑단|목둘레|목단|목밴드|넥밴드|넥라인|요크|고무단|마무리)(?:\s*(?:뜨기|고무단|성형))?\s*[:：]?$/;
const startDirection = /^(?:pattern(?: instructions)?|directions|instructions|뜨는 법|뜨는 순서|도안 설명|만드는 법)\s*[:：]?$/i;
const dedicatedSize = /^(?:size|사이즈)\s*[:：]?\s*(\d+(?:XS|XL)?|X*[SML]|OS)\s*:?$/i;
const knittingSignal = /^(?:(?:with|using)\b.{0,95}\b)?(?:cast on|(?:pick up and knit)|bind off|(?:knit|purl)(?:\s|\d)|work\b|repeat\b|continue\b|join\b|(?:place|remove|slip|pm)\s+|\*\s*(?:knit|purl|k\d|p\d)|(?:row|round|rnd)s?\b|(?:decrease|increase|short[ -]row|brioche|rib|cable|stockinette)\b|(?:k|p)\d+\b)|^(?:\d+\s*(?:단|라운드)|겉뜨기|안뜨기|반복|코를?\s*(?:잡|주|막)|되돌아|경사뜨기|늘림|줄임)/i;
const conditionalWork = /^(?:at the same time|every\b|on every\b|when\b).{0,180}\b(?:knit|purl|decrease|increase|bind off|pick up|repeat)\b|^(?:동시에|매\s*\d+단|다음 단).{0,120}(?:뜨기|줄임|늘림|코막음)/i;
const meaningfulContext = /\b(?:stitch(?:es)?|yarns?|knit|purl|rounds?|rows?|rib|turn|marker|across|cast|sew|bind|stockinette|ends?|block)\b|코|단|뜨기|라운드|반복/i;
const compactContinuation = /^(?:[KP]\d+|[겉안]\s*\d+)(?:\s*[,，]\s*(?:[KP]\d+|[겉안]\s*\d+))*[,，.。]?$/i;
const compactWork = /^(?:[KP]\s*\d+(?:TOG|TBL)?|KFB|PFB|KTBL|M1[LR]P?|SSK|SKP|CDD|S2KP|YO|SL1YO|BR[KP]1?|C\d+[FB])\b/i;
const exactStart = /^(?:(?:with|using|on|loosely)\b.{0,150}?[, ]\s*)?(cast on|pick up and knit)\s+(\d+(?:\s*\(\s*\d+(?:\s*,\s*\d+)*\s*\))?)\s*(?:stitches?|sts?)\b/i;
const exactStartKo = /^(?:(?:일반\s*)?코잡기로\s*)?(\d+(?:\s*\(\s*\d+(?:\s*,\s*\d+)*\s*\))?)\s*코(?:를|을)?\s*(잡습니다|만듭니다|잡아요|잡으세요|줍습니다|주워요|주워\s*뜹니다|줍고\s*뜹니다)\s*[.。]?$/;
const roundJoin = /^(?:(?:place\s+(?:(?:a|the)\s+)?(?:beginning-of-round\s+|round\s+)?marker|pm)\s*[,;.]?\s+(?:and\s+|then\s+)?)?join(?:\s+to\s+work)?\s+in\s+(?:the\s+)?round(?:,\s*(?:taking care|being careful)\s+not\s+to\s+twist(?:\s+(?:the\s+)?stitches)?)?[.!]?$/i;
const exactEnd = /^(?:with\s+[^,]+,\s*)?(?:bind off|cast off)\s+(?:all\s+)?(?:the\s+)?(?:remaining\s+)?(?:stitches|sts)(?:\s+(?:loosely|knitwise|purlwise|in pattern))*[.!]?$/i;
const exactEndKo = /^(?:남은\s*)?(?:모든|전체|남은)\s*코(?:를|는)?\s*(?:모두\s*)?(?:코막음합니다|코막음해요|막습니다|막아요)[.。]?$/;
const stockinette = /^(?:work|continue)(?:\s+working)?\s+(?:in\s+)?(?:stockinette(?:\s+stitch)?|stocking stitch)\b|^메리야스\s*(?:뜨기)?(?:로|를)/i;
const roundStockinette = /^(knit|purl)\s+(?:every|each)\s+(?:round|rnd)\b/i;
const measureLength = /\b(\d+(?:\.\d+|\s+\d+\/\d+|\/\d+)?)\s*(cm|mm|inches?|inch|in\.|["″]|인치)(?=\b|\s|[,.]|$|[가이])/i;
const words = ['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve',
  'thirteen','fourteen','fifteen','sixteen','seventeen','eighteen','nineteen','twenty'];

function recordsIn(pages) {
  return pages.flatMap((text, page) => text.split('\n').map(line => ({
    page: page + 1,
    text: line.normalize('NFKC').replace(/[–—−]/g, '-').replace(/[’‘]/g, "'").trim(),
  }))).filter(record => record.text && !/^\d+(?:\s*\/\s*\d+)?$/.test(record.text));
}

function splitSections(records) {
  const start = records.findIndex(record => startDirection.test(record.text));
  const sections = [];
  let active = {title: '뜨는 순서', records: []};
  for (const record of records.slice(start < 0 ? 0 : start + 1)) {
    if (sectionTitle.test(record.text) || koreanSection.test(record.text)) {
      if (active.records.length) sections.push(active);
      active = {title: record.text.replace(/\s*[:：]$/, ''), records: [], heading: record.page};
    } else {
      active.records.push(record);
    }
  }
  if (active.records.length) sections.push(active);
  return sections;
}

function availableSizes(pages, records) {
  const declared = core.sizesIn(pages);
  if (declared.length) return declared;
  const headings = records.map(record => record.text.match(dedicatedSize)?.[1]?.toUpperCase()).filter(Boolean);
  return [...new Set(headings)];
}

function blocksForSize(blocks, size) {
  let documentSize = null;
  return blocks.map(block => {
    let active = documentSize;
    const hasLocalSizes = block.heading && block.records.some(record => dedicatedSize.test(record.text));
    const records = block.records.filter(record => {
      const heading = record.text.match(dedicatedSize);
      if (heading) {
        active = heading[1].toUpperCase();
        return false;
      }
      return active === null || active === size.toUpperCase();
    });
    if (!hasLocalSizes) documentSize = active;
    const nextSize = block.records.at(-1)?.text.match(dedicatedSize);
    if (nextSize) documentSize = nextSize[1].toUpperCase();
    return {...block,records};
  });
}

function chooseNumbers(text, sizes, size) {
  const position = sizes.indexOf(size);
  if (sizes.length < 2 || position < 0) return text;
  return text.replace(/(\d+)\s*\(\s*(\d+(?:\s*,\s*\d+)*)\s*\)/g, (match, first, alternatives) => {
    const counts = [first, ...alternatives.split(/\s*,\s*/)];
    return counts.length === sizes.length ? counts[position] : match;
  });
}

function normalizeNumberedRow(text, previousRow, hasStart = false) {
  const existing = text.match(/^(?:row|rnd|round)\s*(\d+)|^(\d+)\s*(?:단|라운드)/i);
  if (existing) return {number: Number(existing[1] || existing[2]), text};
  const next = text.match(namedRow);
  if (!next) return null;
  if (!previousRow && !hasStart && /^next$/i.test(next[1])) return null;
  const number = (previousRow?.number ?? 0) + 1;
  return {number, text: next[2] + ' ' + number + ' ' + (next[3] || '') + ': ' + next[4]};
}

function readCast(text) {
  const english = text.match(exactStart);
  if (english) {
    const yarn = text.match(/^with\s+(?:(?:yarn|colou?r)\s+([a-z])|((?:MC|CC)\d*))\s*,/i);
    return {
      width:english[2],pickup:/^pick/i.test(english[1]),tail:text.slice(english[0].length),
      yarn:(yarn?.[1] ?? yarn?.[2])?.toUpperCase(),
    };
  }
  const korean = text.match(exactStartKo);
  if (!korean) return null;
  return {width:korean[1],pickup:/^[줍주]/.test(korean[2]),tail:''};
}

function readRepeat(text) {
  const english = text.match(extraRows);
  if (english) {
    const [, unit, first, last = first, shortCount, rawCount] = english;
    const quantity = shortCount ? (shortCount.toLowerCase() === 'once' ? 1 : 2)
      : /^\d+$/.test(rawCount) ? Number(rawCount) : words.indexOf(rawCount.toLowerCase());
    return {first: Number(first), last: Number(last), quantity, round: !/^row/i.test(unit)};
  }
  const korean = text.match(extraRowsKo);
  if (!korean) return null;
  const [, first, last = first, quantity] = korean;
  return {first: Number(first), last: Number(last), quantity: Number(quantity)};
}

function issue(page, message) {
  return {page, message};
}

function landmark(page, code, count, label, {face = null, yarn = null} = {}) {
  const closing = code === 'document-bind-off';
  return {
    local: 0, label, face, pages: [page], before: closing ? count : 0, after: closing ? 0 : count,
    cells: Array(count).fill(code), colors: yarn ? Array(count).fill(yarn) : undefined,
  };
}

function pageLines(entries, pageCount) {
  const buckets = Array.from({length: pageCount}, () => []);
  for (const entry of entries) buckets[entry.page - 1].push(entry.text);
  return buckets.map(lines => lines.join('\n'));
}

function repeatEntries(rows, event) {
  const {first, last, quantity, round, page} = event;
  const parsed = rows ? rows.split('\n').map(line => line.split('|').map(field => field.trim())) : [];
  const length = last - first + 1;
  const interval = parsed.slice(-length);
  const isRound = interval.at(-1)?.[3] === 'RND';
  if (!(length > 0 && interval.length === length && quantity > 0 && quantity <= 500
      && parsed.length + quantity * length <= 2000 && (round === undefined || round === isRound)
      && interval.every((row, index) => row.length === 5 && Number(row[2]) === first + index && (row[3] === 'RND') === isRound)
      && (isRound || interval[0][3] !== interval.at(-1)[3]))) return null;
  const expanded = [];
  let number = last;
  for (let pass = 0; pass < quantity; pass++) {
    for (const [, , , face, instruction] of interval) {
      number++;
      const label = isRound ? 'Rnd ' + number : 'Row ' + number + ' (' + face + ')';
      expanded.push({page, text: label + ': ' + instruction});
    }
  }
  return expanded;
}

function expandRepeats(entries, repeatLines, extract) {
  if (!repeatLines.length) return {entries};
  const expanded = [];
  let next = 0;
  for (const event of repeatLines) {
    while (next < entries.length && entries[next].order < event.order) expanded.push(entries[next++]);
    const prefix = extract(expanded);
    if (prefix.pending.length) return {entries: expanded};
    const repeated = repeatEntries(prefix.rows, event);
    if (!repeated) {
      return {entries: expanded, problem: issue(event.page, '반복할 단의 범위·횟수 또는 다음 작업면을 확인해 주세요.')};
    }
    expanded.push(...repeated);
  }
  return {entries: [...expanded,...entries.slice(next)]};
}

function draftRows(entries, pageCount, starting, repeatLines, shortRowMethod, {sizes, size}) {
  const joined = [];
  for (const entry of entries) {
    const normalized = {...entry, text: chooseNumbers(entry.text,sizes,size)};
    const previous = joined.at(-1);
    if (previous && previous.page !== entry.page && /[,，]$/.test(previous.text) && !rowLine.test(entry.text)) {
      previous.text += ' ' + normalized.text;
      previous.continuedOn ??= [];
      if (previous.continuedOn.at(-1) !== entry.page) previous.continuedOn.push(entry.page);
    } else joined.push(normalized);
  }
  const extract = input => core.extract(pageLines(input, pageCount), '공통');
  const expanded = expandRepeats(joined, repeatLines, extract);
  const extracted = extract(expanded.entries);
  const issues = extracted.pending.map(message => issue(Number(/^\d+/.exec(message)?.[0]) || entries[0].page,
    message.replace(/^\d+쪽\s*/, '')));
  if (expanded.problem) issues.push(expanded.problem);
  if (!extracted.rows) {
    return {rows: [], issues: issues.length ? issues : [issue(entries[0].page, '단의 시작 번호와 겉면·안면 또는 원형 표기를 확인해 주세요.')]};
  }
  const lines = extracted.rows.split('\n').slice(0, extracted.firstPendingAfter ?? undefined);
  if (!lines.length) return {rows: [], issues};
  const sourcePages = new Map(joined.filter(entry => entry.continuedOn).map(entry => [
    entry.page + ':' + normalizeNumberedRow(entry.text)?.number, entry.continuedOn,
  ]));
  const draft = values => core.draft({size, rows: values.join('\n'), pageCount, startStitches: starting, shortRowMethod})
    .pieces.flatMap(piece => piece.rows.map(row => {
      const extraPages = sourcePages.get(row.pages[0] + ':' + row.local);
      return extraPages ? {...row,pages:[...row.pages,...extraPages]} : row;
    }));
  try {
    return {rows: draft(lines), issues};
  } catch (error) {
    const failed = lines[error.inputLine ?? 0]?.split('|');
    issues.unshift(issue(Number(failed?.[1]) || entries[0].page, error.message.replace(/^\d+쪽\s*/, '')));
    const prefix = lines.slice(0, error.inputLine ?? 0);
    return {rows: prefix.length ? draft(prefix) : [], issues};
  }
}

function repeatAt(record, width, last, round) {
  const match = record.text.match(roundStockinette);
  const length = record.text.match(measureLength);
  if (!length || !/(?:until|for|measures?)\b|때까지/i.test(record.text)
      || /\b(?:increas\w*|decreas\w*|shap\w*|switch|chang\w*|yarn|colou?r|k2tog|ssk|m1[lr]?|simultaneously|at the same time)\b|늘림|줄임|색을 바꾸|동시에/i.test(record.text)) return null;
  const stitches = width;
  const mode = match || round ? 'round' : 'flat';
  const startFace = mode === 'round' ? 'RND' : last?.face === 'RS' ? 'WS' : last?.face === 'WS' ? 'RS' : null;
  if (!stitches || !startFace || last?.short?.turnAt != null) return null;
  const end = record.text.match(/(?:ending|end)\s+(?:with|on)\s+(?:a\s+)?(wrong|right)[- ]side/i);
  const endKo = record.text.match(/(겉면|안면)(?:\s*단)?(?:에서|으로)\s*(?:마칩|끝냅)/);
  const endFace = {wrong:'WS',right:'RS',안면:'WS',겉면:'RS'}[end?.[1].toLowerCase() ?? endKo?.[1]];
  const unit = /^(in|"|″)/i.test(length[2]) ? '인치' : length[2].toLowerCase();
  const purlRound = match?.[1]?.toLowerCase() === 'purl';
  return {
    lengthLabel: length[1] + ' ' + unit, mode, stitches, startFace,
    ...(endFace && mode === 'flat' && {endFace}),
    prefixRows: 0, suffixRows: [], page: record.page,
    ...(purlRound && {templateRows: [{
      local: 0, face: 'RND', pages: [record.page], before: stitches, after: stitches,
      cells: Array(stitches).fill('purl'),
    }]}),
  };
}

function compileSection(block, pageCount, sizes, size, shortRowMethod) {
  const parts = [];
  let part, entries, repeatLines, start, width, last, round, previous, blocked, closed;
  function initialize() {
    part = {title: block.title, rows: [], pages: [], notes: [], issues: []};
    entries = [];
    repeatLines = [];
    start = null;
    width = null;
    last = null;
    round = false;
    previous = null;
    blocked = false;
    closed = false;
  }
  initialize();

  function flushRows() {
    if (!entries.length) return;
    const checked = draftRows(entries, pageCount, start, repeatLines, shortRowMethod, {sizes,size});
    part.rows.push(...checked.rows);
    part.issues.push(...checked.issues);
    last = checked.rows.at(-1);
    blocked = checked.issues.length > 0;
    width = blocked ? null : last?.after ?? width;
    round = last?.face === 'RND';
    entries = [];
    repeatLines = [];
    previous = null;
  }

  function save() {
    flushRows();
    if (part.rows.length || part.repeat || part.issues.length || part.notes.length) {
      part.pages = [...new Set([...part.rows.flatMap(row => row.pages), ...part.issues.map(problem => problem.page),
        ...part.pages, ...(part.repeat ? [part.repeat.page, ...part.repeat.suffixRows.flatMap(row => row.pages)] : [])])].sort((a,b) => a-b);
      parts.push(part);
    }
    initialize();
  }

  function joinRound(page, text) {
    round = true;
    part.pages.push(page);
    part.notes.push(/^join\b/i.test(text) ? '원형으로 연결합니다.' : '시작점을 표시하고 원형으로 연결합니다.');
  }

  for (const [order, record] of block.records.entries()) {
    const text = chooseNumbers(record.text, sizes, size);
    const cast = (!rowLine.test(text) && !namedRow.test(text)) ? readCast(text) : null;
    if (cast) {
      if (entries.length || part.rows.length || part.repeat) save();
      const count = Number(cast.width);
      if (!Number.isInteger(count) || count < 1 || count > 500) {
        part.issues.push(issue(record.page,'이 사이즈에 해당하는 시작 코수를 확인해 주세요.'));
        continue;
      }
      width = start = count;
      part.rows.push(landmark(record.page, cast.pickup ? 'document-pick-up' : 'document-cast-on', count,
        cast.pickup ? '코줍기' : '코잡기',{yarn:cast.yarn}));
      const tail = cast.tail.replace(/^[,;.!\s]*(?:(?:and|then|followed by)\s+)?/i, '').trim();
      if (roundJoin.test(tail)) joinRound(record.page, tail);
      else if (/(?:\b(?:also|then|and|followed by)|[,;])\s*(?:join|place|pm|turn|make|knit|purl|work|increase|decrease|bind|cast|repeat)\b|[.!]\s+\w/i.test(cast.tail)) {
        part.issues.push(issue(record.page,'코를 만든 뒤 같은 줄에 이어지는 지시를 확인해 주세요.'));
        width = null;
        blocked = true;
      }
      continue;
    }
    if (roundJoin.test(text)) {
      joinRound(record.page, text);
      continue;
    }
    const recurrence = readRepeat(text);
    if (recurrence && entries.length) {
      repeatLines.push({...record, order, ...recurrence});
      if (previous?.number === recurrence.last && recurrence.first <= recurrence.last
        && recurrence.quantity > 0 && recurrence.quantity <= 500) {
        previous = {...previous, number: recurrence.last + recurrence.quantity * (recurrence.last - recurrence.first + 1)};
      }
      continue;
    }
    if (roundStockinette.test(text) || stockinette.test(text)) {
      flushRows();
      const measured = repeatAt({...record,text}, width, last, round);
      if (measured && !part.repeat) part.repeat = measured;
      else {
        part.issues.push(issue(record.page,'길이 반복의 시작 코수·작업면과 뜨기 지시를 확인해 주세요.'));
        blocked = true;
        width = null;
      }
      continue;
    }
    if (exactEnd.test(text) || exactEndKo.test(text)) {
      flushRows();
      if (width) {
        const row = landmark(record.page, 'document-bind-off', width, '코막음');
        if (part.repeat) part.repeat.suffixRows.push(row);
        else part.rows.push(row);
        width = null;
        start = null;
        closed = true;
      } else part.issues.push(issue(record.page,'코막음에 들어갈 때 바늘에 남은 코수를 확인해 주세요.'));
      continue;
    }
    const numbered = rowLine.test(text) || namedRow.test(text);
    if (numbered) {
      if (closed) {
        part.issues.push(issue(record.page,'코막음 이후에 다시 뜨는 단의 새 시작 코수를 확인해 주세요.'));
        closed = false;
        blocked = true;
      }
      if (part.repeat) {
        part.issues.push(issue(record.page,'실측 구간 뒤의 작업면과 다음 단의 연결을 확인해 주세요.'));
        blocked = true;
        width = null;
        continue;
      }
      if (blocked) continue;
      const row = normalizeNumberedRow(text,previous,Boolean(start));
      if (!row && namedRow.test(text)) {
        part.issues.push(issue(record.page,'이어지는 단의 앞 단이나 시작 코수를 확인해 주세요.'));
        blocked = true;
        width = null;
        continue;
      }
      if (row?.number === 1 && (previous?.number ?? 0) > 1) {
        save();
        part.issues.push(issue(record.page,'단 번호가 다시 시작합니다. 앞 구간과 이어 뜨는지 원문에서 확인해 주세요.'));
      }
      if (row) previous = row;
      entries.push({...record, order, text: row?.text ?? text});
      continue;
    }
    if (/^(?:weave in|block\b|sew\b|seam\b)/i.test(text) && meaningfulContext.test(text)) {
      flushRows();
      part.notes.push('봉합·실 정리·블로킹은 원문 작업 안내를 확인해 주세요.');
      part.pages.push(record.page);
      continue;
    }
    const preceding = entries.at(-1);
    const canContinue = preceding && preceding.order > (repeatLines.at(-1)?.order ?? -1);
    const wrappedCompact = canContinue && preceding.order === order - 1 && preceding.page === record.page
      && !/[.!?。;:：]$/.test(preceding.text) && compactContinuation.test(text);
    const afterComma = canContinue && /[,，]$/.test(preceding.text) && /^(?:[KP]\d|[*,(]|M1|SM|PM|tog|repeat from)/i.test(text);
    if (wrappedCompact || afterComma) {
      entries.push({...record, order, text});
      continue;
    }
    if ((!knittingSignal.test(text) || !meaningfulContext.test(text)) && !conditionalWork.test(text) && !compactWork.test(text)) continue;
    if (canContinue && (/[,，]$/.test(preceding.text) || /^repeat from\b/i.test(text))
       && /^repeat from\s*\*|^(?:knit|purl)\b.*[,.;]/i.test(text)) {
      entries.push({...record, order, text});
      continue;
    }
    flushRows();
    part.issues.push(issue(record.page,'이 구간의 서술 지시를 코수와 순서로 확인해 주세요.'));
    blocked = true;
    width = null;
  }
  save();
  return parts;
}

function profile(pages, title, sourceKey) {
  const adapters = browser
    ? [window.WrittenDocument,window.WrittenFit,window.WrittenStripes,window.WrittenSpecial,window.WrittenVintage]
    : [require('./written-document.js'), require('./written-fit.js'), require('./written-stripes.js'), require('./written-special.js'), require('./written-vintage.js')];
  for (const adapter of adapters) {
    const identity = adapter?.identify(pages,{title,sourceKey});
    if (identity) return {adapter,identity};
  }
  return null;
}

function identify(pages,{title = '서술형 도안',sourceKey} = {}) {
  const adapted = profile(pages,title,sourceKey);
  return {title, sizes: adapted?.identity.sizes?.length ? adapted.identity.sizes : availableSizes(pages,recordsIn(pages))};
}

function build(pages,size,{title = '서술형 도안',sourceKey} = {}) {
  title ||= '서술형 도안';
  const adapted = profile(pages,title,sourceKey);
  if (adapted) {
    try {
      const result = adapted.adapter.build(pages,size,{title,sourceKey,core,buildGeneric});
      if (result) return {title: adapted.identity.title || title, size, complete: true, ...result};
    } catch (error) {
      const fallback = buildGeneric(pages,size,title);
      const page = Number(/^\d+/.exec(error.message)?.[0]) || 1;
      fallback.sections.unshift({key: 'document-review', title: '전체 구간 확인', rows: [], notes: [], pages: [page],
        issues: [issue(page,error.message.replace(/^\d+쪽\s*[·]?\s*/,''))]});
      return {...fallback,complete:false};
    }
  }
  return buildGeneric(pages,size,title);
}

function buildGeneric(pages,size,title) {
  const records = recordsIn(pages);
  const sizes = availableSizes(pages,records);
  const shortRowMethod = records.some(({text}) => /german short rows?|독일식/.test(text.toLowerCase())) ? 'german' : 'plain';
  const sections = blocksForSize(splitSections(records),size).flatMap(block => compileSection(block,pages.length,sizes,size,shortRowMethod))
    .map((section,index) => ({...section,key:'whole-section-'+index}));
  if (!sections.length) {
    const uniqueText = [...new Set(records.map(record => record.text))].join(' ');
    const scantText = (uniqueText.match(/[\p{L}\p{N}]/gu)?.length ?? 0) < 80;
    sections.push({key:'whole-unreadable',title:'도안 원문 확인',rows:[],notes:[],pages:[1],issues:[
      issue(1,scantText ? '뜨기 지시를 읽을 수 있는 텍스트가 부족합니다. 원문 이미지에서 글을 확인해 주세요.'
        : '자동으로 변환할 수 있는 단을 찾지 못했습니다. 원문에서 작업 순서와 시작 코수를 확인해 주세요.'),
    ]});
  }
  const fixedRows = sections.reduce((sum,section) => sum + section.rows.filter(row => row.local > 0).length,0);
  const has = code => sections.some(section => [...section.rows,...(section.repeat?.suffixRows ?? [])]
    .some(row => row.cells[0] === code));
  const complete = sections.every(section => !section.issues.length) && (fixedRows > 0 || sections.some(section => section.repeat))
    && (has('document-cast-on') || has('document-pick-up')) && has('document-bind-off');
  return {title,size,sections,fixedRows,complete};
}

function supportsPaste(pages) {
  const records = recordsIn(pages);
  return records.some(record => readCast(record.text))
    || records.filter(record => sectionTitle.test(record.text) || koreanSection.test(record.text)).length >= 2;
}

const api = {identify,build,buildGeneric,supportsPaste};
if (browser) window.WrittenWhole = api;
else module.exports = api;
})();

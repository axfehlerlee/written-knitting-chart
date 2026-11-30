(() => {
'use strict';

const repeatToLast = /^(?<prefix>[^*\[\]]*)\*(?<body>[^*\[\]]+?)[,，]\s*repeat\s+from\s+\*\s+to\s+(?:the\s+)?last\s+(?:(?<count>\d+)\s+)?(?<unit>stitch(?:es)?|st(?:s|\(s\))?)\.?\s*[,，]\s*(?<suffix>[^*\[\]]+)$/i;
const wholeRepeat = /^(?<prefix>[^*\[\]]*)\*(?<body>[^*\[\]]+)\*\s*(?:[,，]\s*)?repeat(?:\s+between\s+the\s+(?:"\*\s*\*"|“\*\s*\*”)s)?\s+(?:until|to)\s+(?:the\s+)?end\s+of\s+(?:the\s+)?(?:round|row)\s*[.。]?$/i;
const countedRepeat = /^(?<prefix>[^*\[\]]*)\[(?<body>[^*\[\]]+)\]\s*(?<count>\d+)(?:\s+times|\s*번\s*반복)(?:\s*[,，]\s*(?<suffix>[^*\[\]]+)|\s*[.。])?$/i;
const repeatWords = /\brepeat\b|\b\d+\s+times\b|반복/i;
const boundaryComma = /^[,，]|[,，]$/;

function parse(text) {
  const instruction = text.trim();
  const reserveMatch = repeatToLast.exec(instruction);
  const wholeMatch = wholeRepeat.exec(instruction);
  const match = reserveMatch || wholeMatch || countedRepeat.exec(instruction);
  if (!match) return null;

  const { count, unit } = match.groups;
  if (!wholeMatch && count === undefined && !/^(?:stitch|st)$/i.test(unit)) return null;
  const amount = wholeMatch ? 0 : Number(count ?? 1);
  if (!wholeMatch && (!Number.isSafeInteger(amount) || amount < 1)) return null;

  const prefix = match.groups.prefix.trim().replace(/(.+)[,，]$/, '$1').trimEnd();
  const body = match.groups.body.trim();
  const suffix = match.groups.suffix?.trim() || '';
  if (!body || (reserveMatch && !suffix) || [prefix, body, suffix].some(fragment => boundaryComma.test(fragment) || repeatWords.test(fragment))) return null;
  const toEnd = Boolean(reserveMatch || wholeMatch);
  return { prefix, body, suffix, times: toEnd ? null : amount, reserve: toEnd ? amount : null };
}

const api = { parse };
if (typeof module === 'object' && module.exports) module.exports = api;
else window.WrittenRepeat = api;
})();

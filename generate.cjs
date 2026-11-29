'use strict';
const fs = require('node:fs');
const { sizesIn, extract, draft } = require('./written-chart.cjs');

const symbols = {
  knit: ['│', '겉뜨기'], purl: ['─', '안뜨기'],
  m1lk: ['M1L', '왼쪽 늘림'], m1rk: ['M1R', '오른쪽 늘림'],
  k2tog: ['K2tog', '오른쪽 기울기 줄임'], skp: ['SKP', '왼쪽 기울기 줄임'],
  cdd: ['CDD', '중앙 두 코 줄임'],
};
const escape = text => String(text).replace(/[&<>"']/g, ch => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[ch]);

function generate(text, size) {
  const pages = text.split('\f');
  const sizes = sizesIn(pages);
  if (sizes.length && !sizes.includes(size.toUpperCase())) throw Error('가능한 사이즈: ' + sizes.join(', '));
  const { rows, pending } = extract(pages, size);
  if (pending.length) throw Error('직접 확인할 줄:\n' + pending.join('\n'));
  if (!rows) throw Error('선택한 사이즈에서 변환할 단을 찾지 못했습니다.');
  const chart = draft({ id: 'local', title: '뜨기 도식', hash: '', size, rows, pageCount: pages.length });
  const pieces = chart.pieces.map(piece => {
    const body = [...piece.rows].reverse().map(row => {
      const cells = row.cells.map(code => {
        const [symbol, label] = symbols[code];
        return '<td title="' + label + '">' + symbol + '</td>';
      }).join('');
      return '<tr><th>' + row.local + '단 ' + row.face + (row.face === 'RS' ? ' ←' : ' →') +
        '</th>' + cells + '</tr>';
    }).join('\n');
    const source = piece.rows.map(row => '<li>' + row.local + '단 · ' + row.face + ' · ' +
      row.pages[0] + '쪽 · ' + escape(row.steps[0]) + '</li>').join('');
    return '<section><h2>' + escape(piece.title) + '</h2><table>' + body +
      '</table><details open><summary>선택한 사이즈의 뜨는 순서</summary><ul>' + source +
      '</ul></details></section>';
  });
  return '<!doctype html><html lang="ko"><meta charset="utf-8"><title>뜨기 도식</title>' +
    '<style>body{font:16px system-ui;margin:2rem}table{border-collapse:collapse}td{border:1px solid #888;text-align:center;min-width:2.6em;height:2em}th{padding-right:1em}details{margin:1em 0}</style>' +
    '<h1>사이즈 ' + escape(size) + ' · 뜨기 도식</h1><p>겉면에서 본 기호 · 아래에서 위로 읽기</p>' +
    pieces.join('\n') + '<p>' + Object.values(symbols).map(s => s.join(' ')).join('　') + '</p></html>';
}
if (require.main === module) {
  try {
    const [input, size, output] = process.argv.slice(2);
    if (!input || !size || !output) throw Error('사용법: node generate.cjs 도안.txt 사이즈 결과.html');
    fs.writeFileSync(output, generate(fs.readFileSync(input, 'utf8'), size), { flag: 'wx' });
  } catch (e) { console.error(e.message); process.exitCode = 1; }
}
module.exports = { generate };

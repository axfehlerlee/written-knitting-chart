'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { sizesIn, extract, draft } = require('./written-chart.cjs');

const symbols = require('./symbols.js');
const cable = require('./written-cable.js');
const reference = require('./reference-glyphs.js');
const catalogPath = path.join(__dirname, 'private-symbols', 'catalog.js');
const catalog = fs.existsSync(catalogPath) ? require(catalogPath) : [];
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
  const styles = new Map();
  const classes = new Map();

  function glyphClass(code) {
    if (classes.has(code)) return classes.get(code);
    const entry = reference.lookup(code, catalog);
    let value = '';
    if (entry) {
      const file = path.resolve(__dirname, decodeURIComponent(entry.path));
      if (fs.existsSync(file)) {
        if (!styles.has(entry.id)) {
          const className = 'reference-' + styles.size;
          const image = fs.readFileSync(file).toString('base64');
          styles.set(entry.id, { className, image });
        }
        value = ' class="reference-cell ' + styles.get(entry.id).className + '"';
      }
    }
    classes.set(code, value);
    return value;
  }

  const pieces = chart.pieces.map(piece => {
    const body = [...piece.rows].reverse().map(row => {
      const cells = row.cells.map((code, index) => {
        const span = row.spans?.[index] ?? 1;
        if (span === 0) return '';
        if (code === null) return '<td title="뜨지 않는 코" class="unworked"></td>';
        const crossing = cable.parse(code);
        const [symbol, label] = crossing ? [crossing.symbol, crossing.label] : symbols[code];
        const yarn = row.colors?.[index];
        const mark = row.short?.turnAt === index ? ' · 이 코에서 되돌림' : '';
        return '<td title="' + escape(label + (yarn ? ' · 작업 실 ' + yarn : '') + mark) + '"' + glyphClass(code) +
          (span > 1 ? ' colspan="' + span + '"' : '') + '>' + escape(symbol) + '</td>';
      }).join('');
      const rowLabel = row.face === 'RND' ? row.local + '라운드 ←' : row.local + '단 ' + row.face + (row.face === 'RS' ? ' ←' : ' →');
      return '<tr><th>' + rowLabel +
        '</th>' + cells + '</tr>';
    }).join('\n');
    const source = piece.rows.map(row => '<li>' + row.local + '단 · ' + row.face + ' · ' +
      row.pages[0] + '쪽 · ' + escape(row.steps[0]) + '</li>').join('');
    return '<section><h2>' + escape(piece.title) + '</h2><table>' + body +
      '</table><details open><summary>선택한 사이즈의 뜨는 순서</summary><ul>' + source +
      '</ul></details></section>';
  });
  const glyphStyle = [...styles.values()].map(({ className, image }) =>
    '.' + className + '{--reference-image:url(data:image/svg+xml;base64,' + image + ')}'
  ).join('');
  return '<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="color-scheme" content="light dark"><title>뜨기 도식</title>' +
    '<style>:root{background:#fff;color:#222521;color-scheme:light}body{font:16px system-ui;margin:2rem}table{border-collapse:collapse}td{border:1px solid #888;text-align:center;min-width:2.6em;height:2em}.unworked{background:#f2f2ee;border-color:#ddd}@media(prefers-color-scheme:dark){:root{background:#161918;color:#eef3ed;color-scheme:dark}td{border-color:#9da99f}.unworked{background:#333c36;border-color:#84938a}}th{padding-right:1em}details{margin:1em 0}footer{margin-top:2rem;font-size:.875rem}' +
    '.reference-cell{position:relative;color:transparent}.reference-cell::before{content:"";position:absolute;inset:.2em;background:var(--reference-image) center/contain no-repeat}' +
    '@media(prefers-color-scheme:dark){.reference-cell::before{filter:invert(1)}}' + glyphStyle + '</style>' +
    '<h1>사이즈 ' + escape(size) + ' · 뜨기 도식</h1><p>겉면에서 본 기호 · 아래에서 위로 읽기</p>' +
    pieces.join('\n') + '<p>' + Object.values(symbols).map(s => s.join(' ')).join('　') + '</p>' +
    '<footer>© axfehlerlee' + (styles.size ? '<p>대바늘 SVG 기호 출처 · 개인 Symbols 모음</p>' : '') + '</footer></html>';
}
if (require.main === module) {
  try {
    const [input, size, output] = process.argv.slice(2);
    if (!input || !size || !output) throw Error('사용법: node generate.cjs 도안.txt 사이즈 결과.html');
    fs.writeFileSync(output, generate(fs.readFileSync(input, 'utf8'), size), { flag: 'wx' });
  } catch (e) { console.error(e.message); process.exitCode = 1; }
}
module.exports = { generate };

'use strict';
const source = document.querySelector('#source');
const size = document.querySelector('#size');
const statusLine = document.querySelector('#status');
const chart = document.querySelector('#chart');
const sample = source.value;
function element(tag, text) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  return node;
}
function render() {
  chart.replaceChildren();
  statusLine.className = '';
  const pages = source.value.split('\f');
  const sizes = WrittenChart.sizesIn(pages);
  const previous = size.value;
  size.replaceChildren(...(sizes.length ? sizes : ['공통']).map(value => new Option(value,value)));
  if (sizes.includes(previous)) size.value = previous;
  try {
    if (!source.value.trim()) { statusLine.textContent = '왼쪽에 도안을 입력하세요.'; return; }
    const {rows,pending} = WrittenChart.extract(pages,size.value);
    if (pending.length) throw Error('직접 확인할 줄\n' + pending.join('\n'));
    if (!rows) throw Error('변환할 단을 찾지 못했어요. 입력 형식을 확인하세요.');
    const data = WrittenChart.draft({size:size.value,rows,pageCount:pages.length});
    const used = new Set();
    for (const piece of data.pieces) {
      chart.append(element('h3',piece.title));
      const scroll = element('div'), table = element('table');
      scroll.className = 'scroll'; table.setAttribute('aria-label',piece.title+' 단별 차트');
      for (const row of [...piece.rows].reverse()) {
        const tr = table.insertRow(), th = element('th',row.local+'단 '+row.face+(row.face==='RS'?' ←':' →'));
        th.scope='row';tr.append(th);
        for (const code of row.cells) {
          used.add(code);
          const [symbol,name]=StitchSymbols[code],td=tr.insertCell();
          td.textContent=symbol;td.title=name;td.setAttribute('aria-label',name);
        }
      }
      scroll.append(table);chart.append(scroll);
    }
    const legend=element('p',[...used].map(code=>StitchSymbols[code].join(' ')).join('　'));
    legend.className='legend';chart.append(legend);
    statusLine.textContent=size.value+' · '+data.pieces.reduce((n,p)=>n+p.rows.length,0)+'단';
  } catch (error) { chart.replaceChildren();statusLine.className='error';statusLine.textContent=error.message; }
}
source.addEventListener('input',render);
size.addEventListener('change',render);
document.querySelector('#sample').onclick=()=>{source.value=sample;render();};
render();

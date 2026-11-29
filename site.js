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
let pdfPages=null, edition=null;
let pageNumber=1;
function sourcePage(number) {
  if(!pdfPages||number<1||number>pdfPages.length)return;
  pageNumber=number; source.value=pdfPages[number-1];
  document.dispatchEvent(new CustomEvent('pdf-page',{detail:number}));
}
function render(follow=false) {
  chart.replaceChildren();
  statusLine.className = '';
  source.readOnly=Boolean(edition);
  document.querySelector('#viewer label').textContent=edition?'현재 페이지의 원문 텍스트':'현재 페이지의 추출 텍스트 · 수정 가능';
  const pages = pdfPages || source.value.split('\f');
  const sizes = edition ? jacketSizes[edition] : WrittenChart.sizesIn(pages);
  const previous = size.value;
  size.replaceChildren(...(sizes.length ? sizes : ['공통']).map(value => new Option(value,value)));
  if (sizes.includes(previous)) size.value = previous;
  if(edition){showJacketChart(edition,size.value);return;}
  try {
    if (!pages.some(page=>page.trim())) { statusLine.textContent = pdfPages?'추출할 텍스트가 없어요. 원문을 보며 현재 페이지에 단별 지시를 입력하세요.':'왼쪽에 도안을 입력하세요.'; return; }
    const {rows,pending} = WrittenChart.extract(pages,size.value);
    if (pending.length) throw Error('직접 확인할 줄\n' + pending.join('\n'));
    if (!rows) throw Error('변환할 단을 찾지 못했어요. 입력 형식을 확인하세요.');
    const data = WrittenChart.draft({size:size.value,rows,pageCount:pages.length});
    const used = new Set();
    if(pdfPages && follow===true)sourcePage(data.pieces[0].rows[0].pages[0]);
    for (const piece of data.pieces) {
      chart.append(element('h3',piece.title));
      const scroll = element('div'), table = element('table');
      scroll.className = 'scroll'; table.setAttribute('aria-label',piece.title+' 단별 차트');
      for (const row of [...piece.rows].reverse()) {
        const tr = table.insertRow(), th = element('th',row.local+'단 '+row.face+(row.face==='RS'?' ←':' →'));
        th.scope='row';tr.append(th);
        if(pdfPages){const button=element('button',th.textContent+' · '+row.pages[0]+'쪽');button.className='row-link';button.onclick=()=>sourcePage(row.pages[0]);th.replaceChildren(button);}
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
source.addEventListener('input',()=>{if(pdfPages)pdfPages[pageNumber-1]=source.value;render();});
size.addEventListener('change',()=>render(true));
document.querySelector('#sample').onclick=()=>{document.dispatchEvent(new Event('pdf-reset'));source.value=sample;render();};
render();

document.addEventListener('pdf-ready',event=>{pdfPages=event.detail.pages;edition=event.detail.edition;sourcePage(1);render(true);});
document.addEventListener('pdf-go',event=>sourcePage(event.detail));
document.addEventListener('pdf-reset',()=>{pdfPages=null;edition=null;pageNumber=1;source.value='';render();});

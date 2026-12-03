'use strict';
const source = document.querySelector('#source');
const size = document.querySelector('#size');
const statusLine = document.querySelector('#status');
const sourceHint = document.querySelector('#hint');
const modelReturn = document.querySelector('#model-return');
const chart = document.querySelector('#chart');
const chartReview = document.querySelector('#chart-review');
const reviewPreview = document.querySelector('#review-preview');
const reviewReset = document.querySelector('#review-reset');
const reviewNotes = document.querySelector('#review-notes');
const reviewLabels = new Map([
  ['partial-repeat','마지막 반복을 일부 뜨는 해석 보기'],
  ['brioche-knit','실이 얹힌 코를 BRK로 뜨는 해석 보기'],
]);
const sampleLanguage = document.querySelector('#sample-language');
const samples = {
  ko: '1단 (겉면): 겉뜨기 3코, 안뜨기 2코.\n2단 (안면): 안뜨기 5코.',
  en: source.value,
  fr: 'Rang 1 (endroit) : 3 mailles endroit, 2 mailles envers.\nRang 2 (envers) : 5 mailles envers.',
  de: 'Reihe 1 (Hinreihe): 3 M rechts, 2 M links.\nReihe 2 (Rückreihe): 5 M links.',
  ja: '1段目（表側）：表編み3目、裏編み2目。\n2段目（裏側）：裏編み5目。',
};
const scopeControls = document.querySelector('#scope-controls');
const useSelection = document.querySelector('#use-selection');
const useAll = document.querySelector('#use-all');
const scopeContext = document.querySelector('#scope-context');
const startStitchesInput = document.querySelector('#start-stitches');
const markersInput = document.querySelector('#start-markers');
const shortRowMethodInput = document.querySelector('#short-row-method');
function element(tag, text) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  return node;
}
function drawGlyph(container, symbol, entry) {
  if(!entry){
    container.textContent=symbol;
    return;
  }
  const fallback=element('span',symbol);
  fallback.className='reference-fallback';
  const image=element('img');
  image.className='reference-glyph';
  image.alt='';
  image.onload=()=>container.classList.add('reference-loaded');
  image.onerror=()=>image.remove();
  container.replaceChildren(fallback,image);
  image.src=entry.path;
}
let pdfPages=null, edition=null, documentTitle='', sourceKey=null;
let pageNumber=1;
let selection=null;
const reviews = new Set();
let modelText=null;
let sourceSize="";
let previewSize="";
let sourceDocument=null;
const wholeDocumentView=window.WrittenDocumentUI?.create({chart,statusLine,sourcePage});
function updateSelectionButton() {
  useSelection.disabled=!source.value.slice(source.selectionStart,source.selectionEnd).trim();
}
function sourcePage(number) {
  if(!pdfPages||number<1||number>pdfPages.length)return;
  pageNumber=number; source.value=pdfPages[number-1];
  updateSelectionButton();
  document.dispatchEvent(new CustomEvent('pdf-page',{detail:number}));
}
function render(follow=false) {
  chart.replaceChildren();
  statusLine.className = '';
  const previewing=modelText!==null;
  const currentSelection=previewing?null:selection;
  const sourceEdition=previewing?null:edition;
  const reviewIsActive=Boolean(currentSelection&&reviews.size);
  const pages=previewing?modelText.split('\f'):pdfPages||source.value.split('\f');
  const wholeDocument=!previewing&&!sourceEdition&&wholeDocumentView&&(pdfPages||window.WrittenWhole?.supportsPaste(pages))
    ?window.WrittenWhole?.identify(pages,{title:documentTitle,sourceKey}):null;
  if(!previewing)sourceDocument=wholeDocument;
  chartReview.hidden=!reviewIsActive;
  reviewPreview.hidden=true;
  reviewReset.hidden=!reviewIsActive;
  reviewNotes.hidden=true;
  reviewNotes.replaceChildren();
  source.readOnly=Boolean(edition);
  scopeControls.hidden=Boolean(edition)||previewing;
  useAll.hidden=!currentSelection;
  scopeContext.hidden=!currentSelection;
  modelReturn.hidden=!previewing;
  updateSelectionButton();
  document.querySelector('#viewer label').textContent=edition?'현재 쪽의 글':'현재 쪽의 글 · 수정할 수 있음';
  sourceHint.textContent=pdfPages?(edition?'차트의 단 번호를 누르면 해당 원문을 볼 수 있어요.'
    :wholeDocument&&!currentSelection?'전체 도식에서 작업 구간을 고르고 단 번호를 눌러 원문으로 이동할 수 있어요. 필요한 단의 글만 선택해서 그릴 수도 있어요.'
    :'그릴 단의 텍스트를 선택한 뒤 선택한 단 그리기를 누르세요. 글이 나오지 않으면 원문을 보며 입력할 수 있어요. PDF는 브라우저 안에서 읽습니다.')
    :'단 번호와 겉면·안면을 적으면 차트가 나타납니다. 필요한 단만 선택해 그릴 수도 있어요.';
  const documentScope=wholeDocument&&!currentSelection;
  const sizes = sourceEdition?jacketSizes[sourceEdition]:documentScope?wholeDocument.sizes:WrittenChart.sizesIn(pages);
  const previous = previewing?previewSize:sourceSize;
  size.replaceChildren(...(sizes.length ? sizes : ['공통']).map(value => new Option(value,value)));
  if (sizes.includes(previous)) size.value = previous;
  if(previewing)previewSize=size.value;
  else if(!wholeDocument||documentScope)sourceSize=size.value;
  if(sourceEdition){showJacketChart(sourceEdition,size.value);return;}
  const scope=previewing?'모델 결과 미리보기 · ':currentSelection?currentSelection.page+'쪽 선택 구간 · ':'';
  try {
    if(documentScope){
      wholeDocumentView.render(window.WrittenWhole.build(pages,size.value,{title:documentTitle,sourceKey}),{linkSource:Boolean(pdfPages),follow});
      return;
    }
    if (!pages.some(page=>page.trim())) { statusLine.textContent = pdfPages?'추출할 텍스트가 없어요. 원문을 보며 현재 페이지에 단별 지시를 입력하세요.':'왼쪽에 도안을 입력하세요.'; return; }
    const {rows,pending} = WrittenChart.extract(pages,size.value,currentSelection);
    if (pending.length) throw Error('직접 확인할 줄\n' + pending.join('\n'));
    if (!rows) throw Error('변환할 단을 찾지 못했어요. 단의 시작 줄과 사이즈를 확인하세요.');
    const startStitches=currentSelection&&startStitchesInput.value?Number(startStitchesInput.value):null;
    const markers=currentSelection&&markersInput.value.trim()?markersInput.value.split(/[,，]/).map(value=>Number(value.trim())):[];
    const shortRowMethod=currentSelection?shortRowMethodInput.value:'plain';
    const data = WrittenChart.draft({
      size:size.value,rows,pageCount:pages.length,startStitches,markers,shortRowMethod,
      reviews:currentSelection?[...reviews]:[],
    });
    const used = new Map();
    const images = new Map();
    const yarnNames=[...new Set(data.pieces.flatMap(piece=>piece.rows.flatMap(row=>row.colors||[])))].filter(Boolean).sort();
    const yarns=new Map(yarnNames.map((name,index)=>[name,'yarn-'+index]));
    if(pdfPages && !previewing && follow===true)sourcePage(data.pieces[0].rows[0].pages[0]);
    for (const piece of data.pieces) {
      chart.append(element('h3',piece.title));
      const scroll = element('div'), table = element('table');
      scroll.className = 'scroll'; table.setAttribute('aria-label',piece.title+' 단별 차트');
      for (const row of [...piece.rows].reverse()) {
        for(const note of row.notes??[]){
          const rowName=row.local+(row.face==='RND'?'라운드':'단');
          reviewNotes.append(element('li',rowName+' · '+note));
        }
        const tr = table.insertRow();
        const rowLabel = row.face==='RND'?row.local+'라운드 ←':row.local+'단 '+row.face+(row.face==='RS'?' ←':' →');
        const th = element('th',rowLabel);
        th.scope='row';tr.append(th);
        if(currentSelection){
          const count=row.short?row.short.worked+' / '+row.before+'코':row.before===row.after?row.after+'코':row.before+' → '+row.after+'코';
          const countNote=element('small',count);
          if(row.short)countNote.title='이 단에서 뜨는 코수 / 바늘의 전체 코수';
          th.append(countNote);
        }
        if(pdfPages&&!previewing){const button=element('button',rowLabel+' · '+row.pages[0]+'쪽');button.className='row-link';button.onclick=()=>sourcePage(row.pages[0]);th.firstChild.replaceWith(button);}
        for (const [i,code] of row.cells.entries()) {
          const span=row.spans?.[i]??1;
          if(span===0)continue;
          const td=tr.insertCell();
          if(!code){
            td.className='unworked';
            td.setAttribute('aria-label','뜨지 않는 코');
            continue;
          }
          const crossing=WrittenCable.parse(code);
          const [symbol,name]=crossing?[crossing.symbol,crossing.label]:StitchSymbols[code];
          if(!images.has(code))images.set(code,window.ReferenceGlyphs?.lookup(code,window.ChartAssets));
          const entry=images.get(code);
          used.set(code,[symbol,name,entry,span]);
          if(span>1){
            td.colSpan=span;
            td.style.minWidth=(span*36)+'px';
          }
          drawGlyph(td,symbol,entry);
          td.title=name;
          const yarn=row.colors?.[i];
          if(yarn){
            td.title+=' · 작업 실 '+yarn;
            td.dataset.yarn=yarn;
            if(!code.startsWith('slip'))td.classList.add(yarns.get(yarn));
          }
          if(row.markers?.includes(i+span)){
            td.classList.add('marker-after');
            td.title+=' · 다음 코 앞 마커';
          }
          if(row.short?.turnAt===i){
            td.classList.add('turn-at');
            td.title+=' · 이 코에서 되돌림';
          }
          td.setAttribute('aria-label',td.title);
        }
      }
      scroll.append(table);chart.append(scroll);
    }
    reviewNotes.hidden=!reviewNotes.childElementCount;
    const legend=element('p');
    legend.className='legend chart-legend';
    for(const [symbol,name,entry,span] of used.values()){
      const item=element('span');
      item.className='chart-legend-item';
      const mark=element('span');
      mark.className='chart-legend-mark';
      if(entry)mark.style.minWidth=(20*span)+'px';
      drawGlyph(mark,symbol,entry);
      item.append(mark,' '+name);
      legend.append(item);
    }
    chart.append(legend);
    if(yarns.size){
      const colorLegend=element('p');
      colorLegend.className='legend yarn-legend';
      for(const [yarn,style] of yarns){
        const item=element('span','실 '+yarn);
        item.classList.add(style);
        colorLegend.append(item);
      }
      chart.append(colorLegend);
    }
    statusLine.textContent=scope+size.value+' · '+data.pieces.reduce((n,p)=>n+p.rows.length,0)+'단'
      +(reviewIsActive?' · 해석 미리보기':'');
  } catch (error) {
    chart.replaceChildren();
    statusLine.className='error';
    const located=/^\d+쪽(?=\s|$)|^직접 확인할 줄/.test(error.message);
    statusLine.textContent=(previewing||!located?scope:'')+error.message;
    if(currentSelection&&error.reviewKey&&reviewLabels.has(error.review)){
      chartReview.hidden=false;
      reviewPreview.hidden=false;
      reviewPreview.dataset.review=error.reviewKey;
      reviewPreview.textContent=reviewLabels.get(error.review);
    }
  }
}
source.addEventListener('select',updateSelectionButton);
document.addEventListener('selectionchange',()=>{if(document.activeElement===source)updateSelectionButton();});
useSelection.onclick=()=>{
  const {value,selectionStart,selectionEnd}=source;
  if(!value.slice(selectionStart,selectionEnd).trim())return;
  const selected=value.slice(selectionStart,selectionEnd);
  if(!pdfPages&&selected.includes('\f')){
    statusLine.className='error';
    statusLine.textContent='한 쪽 안에서 그릴 단을 선택해 주세요.';
    return;
  }
  const offset=pdfPages||selectionStart===0?0:value.lastIndexOf('\f',selectionStart-1)+1;
  const page=pdfPages?pageNumber:value.slice(0,offset).split('\f').length;
  const start=selectionStart===offset?offset:Math.max(offset,value.lastIndexOf('\n',selectionStart-1)+1);
  const lastBreak=value.indexOf('\n',selectionEnd-1);
  const pageBreak=pdfPages?-1:value.indexOf('\f',selectionEnd-1);
  const end=Math.min(lastBreak<0?value.length:lastBreak,pageBreak<0?value.length:pageBreak);
  selection={page,start:start-offset,end:end-offset};
  reviews.clear();
  startStitchesInput.value='';
  markersInput.value='';
  shortRowMethodInput.value='plain';
  render();
};
useAll.onclick=()=>{selection=null;reviews.clear();render();};
reviewPreview.onclick=()=>{
  if(!selection||reviewPreview.hidden)return;
  reviews.add(reviewPreview.dataset.review);
  render();
  statusLine.focus();
};
reviewReset.onclick=()=>{
  reviews.clear();
  render();
  reviewPreview.focus();
};
for(const field of [startStitchesInput,markersInput]){
  field.addEventListener('input',()=>{
    reviews.clear();
    render();
  });
}
source.addEventListener('input',()=>{
  modelText=null;
  if(pdfPages)pdfPages[pageNumber-1]=source.value;
  selection=null;
  reviews.clear();
  render();
});
shortRowMethodInput.addEventListener('change',()=>{
  reviews.clear();
  render();
});
size.addEventListener('change',()=>{
  if(modelText!==null)previewSize=size.value;
  else if(!selection||!sourceDocument)sourceSize=size.value;
  if(selection&&modelText===null){
    reviews.clear();
    startStitchesInput.value='';
    markersInput.value='';
  }
  render(true);
});
document.addEventListener('model-preview',event=>{
  modelText=event.detail.text;
  previewSize='';
  render();
});
modelReturn.onclick=()=>{
  modelText=null;
  render();
  document.querySelector('#model-preview').focus();
};
document.querySelector('#sample').onclick=()=>{
  const editedSource=source.value.trim()&&!Object.values(samples).includes(source.value);
  if((pdfPages||editedSource)
      &&!window.confirm('예제를 열면 열어 둔 PDF와 입력한 원문이 바뀌어요. 예제를 열까요?'))return;
  document.dispatchEvent(new Event('pdf-reset'));
  source.value=samples[sampleLanguage.value];
  render();
};
render();

document.addEventListener('pdf-ready',event=>{
  pdfPages=event.detail.pages;
  edition=event.detail.edition;
  sourceKey=event.detail.sourceKey;
  documentTitle=(event.detail.fileName||'').replace(/\.pdf$/i,'').replace(/^purlsoho\.com-/i,'').replace(/_/g,' ').trim();
  sourcePage(1);
  render(true);
});
document.addEventListener('pdf-go',event=>sourcePage(event.detail));
document.addEventListener('pdf-reset',()=>{pdfPages=null;edition=null;documentTitle='';sourceKey=null;pageNumber=1;selection=null;reviews.clear();modelText=null;wholeDocumentView?.reset();source.value='';render();});

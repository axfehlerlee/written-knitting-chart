const fileInput=document.querySelector('#pdf-file');
const viewer=document.querySelector('#viewer');
const message=document.querySelector('#pdf-status');
const label=document.querySelector('#page-label');
const prev=document.querySelector('#prev'),next=document.querySelector('#next');
let doc=null,loading=null,rendering=null,revision=0,paint=0,current=1;
const library=new URL('./vendor/pdfjs/',import.meta.url);
function reset(){
  ++revision;++paint;rendering?.cancel();rendering=null;
  if(loading)loading.destroy().catch(()=>{});
  doc=null;loading=null;viewer.hidden=true;message.textContent='';fileInput.value='';
}
document.addEventListener('pdf-reset',reset);
function extractLines(items){
  let lines=[],line='',last=null;
  for(const item of items){
    if(typeof item.str!=='string')continue;
    const x=item.transform[4],y=item.transform[5];
    if(last&&Math.abs(y-last.y)>Math.max(2,item.height*.6)){lines.push(line);line='';last=null;}
    if(last&&x-last.end>Math.max(1,item.height*.16)&&!line.endsWith(' '))line+=' ';
    line+=item.str;
    last={y,end:x+item.width};
    if(item.hasEOL){lines.push(line);line='';last=null;}
  }
  lines.push(line);return lines.join('\n');
}
async function show(number){
  if(!doc)return;
  const stamp=++paint;current=number;
  label.textContent=number+' / '+doc.numPages+'쪽';prev.disabled=number===1;next.disabled=number===doc.numPages;
  rendering?.cancel();
  const old=document.querySelector('#page-image');if(old.dataset.page===String(number) && old.dataset.revision===String(revision)){
    old.hidden=false;
    queueMicrotask(()=>{if(stamp===paint)document.dispatchEvent(new CustomEvent('page-painted',{detail:{number,canvas:old}}));});return;
  }
  old.hidden=true;
  try{
    const page=await doc.getPage(number);
    if(stamp!==paint)return;
    const base=page.getViewport({scale:1});
    const width=Math.min(2000,Math.max(1800,viewer.clientWidth*devicePixelRatio));
    const viewport=page.getViewport({scale:Math.min(width/base.width,2400/base.height)});
    const canvas=document.createElement('canvas');canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
    const task=page.render({canvas,viewport});rendering=task;await task.promise;
    if(stamp!==paint)return;
    canvas.dataset.page=number;canvas.dataset.revision=revision;canvas.id='page-image';canvas.setAttribute('aria-label',number+'쪽 원문');old.replaceWith(canvas);
    document.dispatchEvent(new CustomEvent("page-painted",{detail:{number,canvas}}));
  }catch(error){if(stamp===paint)message.textContent='원문 페이지를 표시할 수 없어요.';}
}
document.addEventListener('pdf-page',event=>show(event.detail));
prev.onclick=()=>document.dispatchEvent(new CustomEvent('pdf-go',{detail:current-1}));
next.onclick=()=>document.dispatchEvent(new CustomEvent('pdf-go',{detail:current+1}));
document.querySelector('#close-pdf').onclick=()=>document.dispatchEvent(new Event('pdf-reset'));
export async function openPdfFile(file){
  if(!file)return false;
  document.dispatchEvent(new Event('pdf-reset'));const stamp=revision;
  message.textContent='PDF를 읽는 중…';
  try{
    const pdf=await import('./vendor/pdfjs/build/pdf.min.mjs');
    pdf.GlobalWorkerOptions.workerSrc=new URL('build/pdf.worker.min.mjs',library).href;
    const bytes=await file.arrayBuffer();if(stamp!==revision)return false;
    const digest=await crypto.subtle.digest("SHA-256",bytes);
    if(stamp!==revision)return false;
    const key=Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,"0")).join("");
    const task=pdf.getDocument({data:new Uint8Array(bytes),isEvalSupported:false,enableXfa:false,
      cMapUrl:new URL('cmaps/',library).href,cMapPacked:true,standardFontDataUrl:new URL('standard_fonts/',library).href,wasmUrl:new URL('wasm/',library).href});
    loading=task;
    const opened=await task.promise;const pages=[];
    for(let n=1;n<=opened.numPages;n++){
      if(stamp!==revision)return false;
      const page=await opened.getPage(n);pages.push(extractLines((await page.getTextContent()).items));
    }
    if(stamp!==revision)return false;
    doc=opened;viewer.hidden=false;message.textContent=file.name;
    document.dispatchEvent(new CustomEvent('pdf-ready',{detail:{pages,edition:jacketEditions[key],fileName:file.name,sourceKey:key}}));
    return true;
  }catch(error){
    if(stamp===revision){reset();message.textContent=error.name==='PasswordException'?'암호를 해제한 PDF를 선택하세요.':'PDF를 열 수 없어요. 파일을 확인하세요.';}
    return false;
  }
}
fileInput.onchange=()=>openPdfFile(fileInput.files[0]);
let crop=null;
document.addEventListener('pdf-reset',()=>{crop=null;});
document.addEventListener('chart-crop',event=>{crop=event.detail;});
document.addEventListener('page-painted',event=>{
  if(!crop || !crop.image.isConnected || crop.part.page!==event.detail.number)return;
  const {part,n,image}=crop,{canvas}=event.detail;
  const coords=part.box(n);
  const strip=coords.map((v,i)=>v*(i%2?canvas.height:canvas.width));
  // 격자선 양쪽의 원본 픽셀 보존. 소수 좌표 재표본화로 가는 기호가 흐려지는 현상 방지.
  const x=Math.floor(strip[0]),y=Math.floor(strip[1]);
  const w=Math.ceil(strip[0]+strip[2])-x,h=Math.ceil(strip[1]+strip[3])-y;
  image.width=Math.max(1,Math.round(part.vertical?h:w));
  image.height=Math.max(1,Math.round(part.vertical?w:h));
  const ctx=image.getContext('2d');
  if(part.vertical){ctx.translate(0,image.height);ctx.rotate(-Math.PI/2);}
  ctx.drawImage(canvas,x,y,w,h,0,0,w,h);
  image.setAttribute('aria-label',part.name+' '+n+'단');
  image.dataset.ready='true';
});

// 원본 판본별 차트 위치. 좌표 기준은 원본 페이지 축소본의 너비와 높이.
const jacketEditions = {
  e30e1dc40101dbe4e0800db93d68ce5951d7deeef994674d213aa34e865fa8d5: 'bag',
  e2c379319af1b5ade4a48f97d34d801436d96dd9078fb763a5a39d44fe4d613c: 'esther'
};
const jacketSizes = {bag:['1','2','3','4'], esther:['XXS','XS','S','M','L','XL','2XL','3XL','4XL','5XL']};
function jacketParts(edition,size) {
  const index=jacketSizes[edition].indexOf(size);
  if(edition==='bag'){
    const wide=index>=2;
    return [
      ['뒤판',8,wide?61:128,429,wide?769:634,4,[78,72,82,76][index]],
      ['오른쪽 앞판',9,269,505,wide?548:482,5.54,[66,60,70,64][index]],
      ['왼쪽 앞판',10,wide?99:165,494,wide?548:482,5.54,[66,60,70,64][index]],
      ['소매 무늬',11,135,419.14,585,8.86,24]
    ].map(([name,page,x,bottom,width,pitch,count])=>({name,page,count,
      box:n=>[x/893,(bottom-(n+1)*pitch)/632,width/893,pitch/632]}));
  }
  const big=index>=4;
  return [
    ['뒤 요크',big?10:9,big?74:67,big?392:397,31,big?552:543,big?50:48],
    ['오른쪽 어깨·앞판',big?12:11,big?72:67,big?385:397,326,264,big?51:49],
    ['왼쪽 어깨·앞판',big?12:11,big?73:67,big?389:397,big?25:31,big?267:262,big?51:49]
  ].map(([name,page,x,end,y,height,count])=>({name,page,count,vertical:true,
    box:n=>[(x+(n-1)*(end-x)/count)/447,y/632,(end-x)/count/447,height/632]}))
  .concat({name:'소매 무늬',page:13,count:big?20:16,box:n=>{
    const bottom=big?536:238,pitch=(bottom-(big?330:43))/(big?20:16);
    return [29/447,(bottom-n*pitch)/632,256/447,pitch/632];
  }});
}
function reviewedParts(edition,size){
  const parts=jacketParts(edition,size);
  if ((edition==='bag' && size==='3') || (edition==='esther' && size==='L')){
    const sizePt=edition==='bag'?[1190.55,841.89]:[595.276,841.89];
    // 원본 격자 경계의 PDF 포인트 좌표. 첫 단 시작선과 끝 단 종료선.
    const grids=edition==='bag'?[
      [567.17,131.17,79,1110],[666.2,148.9,356,1092],[651.84,134.7,129,866],[546.84,263.34,177,964]
    ]:[[98.84,522.17,38,781],[96,511.34,432,790],[97.67,516.67,31,392],[714.17,439.17,36,387]];
    parts.forEach((part,i)=>{
      const [first,last,lo,hi]=grids[i],step=(last-first)/part.count;
      part.box=n=>{
        const a=first+(n-1)*step,b=first+n*step;
        const low=Math.min(a,b)-0.48,span=Math.abs(step)+0.96;
        const rect=part.vertical?[low,lo,span,hi-lo]:[lo,low,hi-lo,span];
        return rect.map((v,j)=>v/sizePt[j%2]);
      };
    });
  }
  if(edition==='bag' && size==='3'){
    const setup=parts.map(part=>({...part,name:part.name+' 준비단',count:part.page===11?2:1,
      box:n=>part.box(n-(part.page===11?2:1))}));
    parts.push(...setup);
  }
  parts.push(...writtenJacketParts(edition,size));
  return parts;
}
function showJacketChart(edition,size){
  const parts=reviewedParts(edition,size);
  const select=element('select');select.id='chart-part';select.setAttribute('aria-label','차트 구간');
  parts.forEach((part,i)=>select.add(new Option(part.name,i)));
  const image=element('canvas');image.id='row-preview';
  const buttons=element('div');buttons.className='row-buttons';
  const written=element('div');written.className='written-chart';
  const key=element('details'),keyTitle=element('summary','원본 기호 범례');
  key.append(keyTitle,...jacketLegend(edition).map(text=>element('p',text)));
  for(const page of (edition==='bag'?[3,8,9]:[8])){
    const link=element('button',page+'쪽 원문 보기');link.onclick=()=>sourcePage(page);key.append(link);
  }
  chart.append(select,image,written,buttons,key);
  function showPart(){
    const part=parts[select.selectedIndex];buttons.replaceChildren();
    image.hidden=!!part.rows;written.hidden=!part.rows;
    statusLine.textContent=size+' · '+(part.rows?'서술 도식 · 뜨는 순서로 왼쪽부터 · │ 겉, ─ 안, [ ]↻ 반복':'원본에 그려진 무늬단');
    function highlight(n){
      for(const button of buttons.children)button.setAttribute('aria-pressed',String(Number(button.value)===n));
      image.dataset.ready='false';
      const face=jacketFace(edition,part,n);
      const direction=face==='안면'?'왼쪽에서 오른쪽으로 →':face?'오른쪽에서 왼쪽으로 ←':'';
      statusLine.textContent=[size,face,direction,part.rows?'서술 도식 · │ 겉뜨기, ─ 안뜨기 (작업 기호)':'원본 차트'].filter(Boolean).join(' · ');
      if(!part.rows){
        const ws=face==='안면';
        const blankIsKnit=edition==='esther'?!ws:ws;
        const mark=edition==='esther'?'점':'세로선';
        statusLine.textContent+=' · 빈칸 '+(blankIsKnit?'겉뜨기':'안뜨기')+' · '+mark+' '+(blankIsKnit?'안뜨기':'겉뜨기');
      }
      if(part.rows){
        const groups=shapedGroups(part,n,edition);
        const cells=groups||writtenCells(part,n,edition);
        const simple=!!groups||cells.every(cell=>/^(?:│|─|Sl1wy[bf]|YO|k2tog)$/.test(cell));
        written.classList.toggle('from-right',simple && face!=='안면' && !!face);
        if(edition==='esther' && part.name==='오른쪽 앞단' && n===3)statusLine.textContent+=' · 구멍 사이 코수 = (실제 주운 코수 − 12) ÷ 4 · 원문 6–7쪽';
        if(!simple)statusLine.textContent+=' · 아래 지시는 뜨는 순서로 읽으세요';
        written.replaceChildren(...(simple?cells:[part.rows[n-1]]).map(token=>element('span',token)));
      }
      sourcePage(part.page);
      if(!part.rows)document.dispatchEvent(new CustomEvent('chart-crop',{detail:{part,n,image}}));
    }
    for(let n=1;n<=part.count;n++){
      const steps=/준비와|코줍기|몸통 연결|시작과 앞목|38cm까지|마무리|단춧구멍/.test(part.name);
      const button=element('button',steps && part.rows?'지시 '+n:n+'단');button.className='row-link';button.value=n;
      button.onclick=()=>highlight(n);buttons.append(button);
    }
    highlight(1);
  }
  select.onchange=showPart;showPart();
}

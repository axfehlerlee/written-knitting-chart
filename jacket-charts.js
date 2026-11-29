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
function showJacketChart(edition,size){
  const parts=jacketParts(edition,size);
  const select=element('select');select.id='chart-part';select.setAttribute('aria-label','차트 구간');
  parts.forEach((part,i)=>select.add(new Option(part.name,i)));
  const image=element('canvas');image.id='row-preview';
  const buttons=element('div');buttons.className='row-buttons';
  chart.append(select,image,buttons);
  function showPart(){
    const part=parts[select.selectedIndex];buttons.replaceChildren();
    statusLine.textContent=size+' · 원본에 그려진 무늬단';
    function highlight(n){
      for(const button of buttons.children)button.setAttribute('aria-pressed',String(Number(button.value)===n));
      image.dataset.ready='false';
      sourcePage(part.page);
      document.dispatchEvent(new CustomEvent('chart-crop',{detail:{part,n,image}}));
    }
    for(let n=1;n<=part.count;n++){
      const button=element('button',n+'단');button.className='row-link';button.value=n;
      button.onclick=()=>highlight(n);buttons.append(button);
    }
    highlight(1);
  }
  select.onchange=showPart;showPart();
}

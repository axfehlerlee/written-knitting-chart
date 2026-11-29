// 뜨는 순서 기준의 압축 기호차트. 대괄호는 반복 단위.
function writtenJacketParts(edition,size){
  const parts=[];
  function add(name,page,rows){parts.push({name,page,count:rows.length,rows});}
  const repeat=(count,rule)=>Array.from({length:count},(_,i)=>rule(i+1));
  const knit='│',purl='─',rib='[│ ─]↻',reverse='[─ │]↻',pattern='기존 무늬';
  const right='Sl1wyb '+rib+' │ │',wrong='Sl1wyf '+reverse+' ─ ─';
  if(edition==='bag' && size==='3'){
    add('뒤판 · 준비와 어깨 분리',5,['CO36 · 안면 준비단','47단 · 양끝 각 3코 보류 · 가운데 무늬']);
    add('앞판 코줍기',5,['오른앞 46코 · 안면 준비단','왼앞 46코 · 안면 준비단']);
    add('몸통 연결 · 57cm까지',5,['왼앞 71단 · CO1 · 뒤 83단 · CO1 · 오른앞 71단','차트 반복 · 겨드랑이 멍석 · 57cm까지']);
    add('오른앞 단춧구멍 · 61단부터 22단마다',5,[pattern+' · YO k2tog ─ │ │']);
    add('밑단 · 준비 후 6cm까지',6,['Sl1wyb '+rib+' · 뒤 중앙 k2tog · '+reverse+' │',wrong,right]);
    add('목밴드 준비 · 안면',6,['─ ─ '+rib+' ─']);
    add('목밴드',6,repeat(24,n=>{
      if(n===7)return 'Sl1wyb │ ─ │ YO k2tog '+reverse+' │';
      if(n===13)return 'BO9 '+rib+' │ BO9';
      if(n>=14)return n%2?rib+' │':reverse+' ─';
      return n%2?right:wrong;
    }));
    add('오른 소매 준비',6,['멍석 → 마커 6코 전 · 차트 준비 1 · 멍석','멍석 · 차트 준비 2 · 멍석']);
    add('왼 소매 준비',6,['멍석 12코 · 차트 준비 1 · 멍석','멍석 · 차트 준비 2 · 멍석']);
    add('소매 · 준비 2단 이후',7,repeat(108,n=>n%13===0?'무늬 맞춰 2코모아 · 멍석/차트 · 무늬 맞춰 2코모아':'멍석 · 소매 차트 반복 · 멍석'));
    add('소맷단 · 6cm까지',7,[rib]);
    add('마무리',6,['목밴드 접기 · 마주 보는 코 연결']);
    add('마무리 · 코막음',7,['소맷단 Ruke BO','실 정리 · 세탁 · 단추 달기']);
  }
  if(edition==='esther' && size==='L'){
    add('뒤 요크 준비',3,['─ ×31']);
    for(const [part,page,inc] of [['뒤 요크',3,'│ M1L · 무늬 · M1R │'],['오른앞',4,'│ M1L · 무늬'],['왼앞',4,'무늬 · M1R │']])
      add(part+' 암홀',page,repeat(6,n=>n%2?inc:pattern));
    add('오른쪽 어깨 · 시작과 앞목',3,['30코 줍기 · 안면부터','26단 끝 CO7']);
    add('왼쪽 어깨 · 시작과 앞목',4,['30코 줍기 · 안면부터','26단 끝 CO7']);
    add('몸통 연결 · 50cm까지',5,['왼앞 · CO5 · 뒤 · CO5 · 오른앞','무늬 반복 · 반/한 무늬 후 안면 종료']);
    add('밑단 · 7cm까지',5,[knit+' '+reverse,purl+' '+rib]);
    const double1='[│ Sl1wyf]↻ │',double2='[Sl1wyf │]↻ Sl1wyf';
    add('밑단 더블니팅',5,[double1,double2]);
    add('소매 코줍기',5,['68코 줍기 · 겨드랑이 중앙에서 원형 연결']);
    add('소매 · 38cm까지',6,['│ · 멍석 21 · 차트 25 · 멍석 21','16단마다 시작코 중심 CDD · 총 6회']);
    add('소맷단 · 7cm까지',6,[rib]);
    add('소맷단 더블니팅',6,['[│ Sl1wyf]↻','[Sl1wyb ─]↻']);
    const hole='2코 비틀어 되돌림 · YO p2tog-tbl';
    add('오른쪽 앞단',7,[rib+' CO1','│ '+rib,'│ ─ [계산 간격만큼 고무단 · '+hole+']×4 │ ─ ─','│ '+rib,rib+' ─',double2,double1]);
    add('왼쪽 앞단',7,['CO1 후 ─ '+reverse,reverse+' │','─ '+reverse,reverse+' │','─ '+reverse,double2,double1]);
    add('목둘레단',8,['CO1 후 ─ '+reverse+' ─ CO1','│ '+rib+' │ │','─ '+reverse+' · 마지막 5코: '+hole+' │ ─ ─','│ '+rib+' │ │','─ '+reverse+' ─ ─',double2,double1]);
  }
  if(edition==='esther' && size==='L')add('마무리',8,['실 정리 · 왼쪽 앞단과 목둘레에 단추 5개']);
  return parts;
}

// 확정된 코수의 반복 전개. 길이 목표와 간격 조정 구간은 반복 단위 유지.
function writtenCells(part,n,edition){
  const line=part.rows[n-1];
  let count;
  if(edition==='bag'){
    if(part.name.startsWith('목밴드') && n!==13)count=part.name==='목밴드' && n>=14?93:111;
    if(part.name.startsWith('밑단') && n>1)count=255;
  }else{
    if(part.name.startsWith('밑단'))count=195;
    if(part.name==='소맷단 더블니팅'||part.name.startsWith('소맷단 ·'))count=56;
  }
  const match=/^(.*?)\[([^\]]+)\]↻(.*)$/.exec(line);
  if(!match||!count)return line.split(/ +/);
  const split=text=>text.trim()?text.trim().split(/ +/):[];
  const before=split(match[1]),after=split(match[3]),unit=split(match[2]);
  const repeats=(count-before.length-after.length)/unit.length;
  if(!Number.isInteger(repeats)||repeats<0)return line.split(/ +/);
  return [...before,...Array.from({length:repeats},()=>unit).flat(),...after];
}

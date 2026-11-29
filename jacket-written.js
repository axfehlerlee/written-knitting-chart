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
    add('오른앞 단춧구멍 · 61단부터 22단마다',5,['마지막 5코 전까지 무늬 · YO k2tog ─ │ │']);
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
    add('소매 · 준비 2단 이후',7,repeat(108,n=>n%13===0?'시작 2코 K2tog/P2tog · 멍석/차트 · 마지막 2코 K2tog/P2tog':'멍석 · 소매 차트 반복 · 멍석'));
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
    const hole='각각 겉뜨기 방향으로 1코씩 걸러 두 코 되돌림 · YO p2tog-tbl';
    add('오른쪽 앞단',7,[rib+' CO1','│ '+rib,'│ ─ [(주운 코수 − 12) ÷ 4코 고무단 · '+hole+']×4 │ ─ ─','│ '+rib,rib+' ─',double2,double1]);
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
  if(!match||!count)return operationGroups(line);
  const split=text=>text.trim()?text.trim().split(/ +/):[];
  const before=split(match[1]),after=split(match[3]),unit=split(match[2]);
  const repeats=(count-before.length-after.length)/unit.length;
  if(!Number.isInteger(repeats)||repeats<0)return operationGroups(line);
  return [...before,...Array.from({length:repeats},()=>unit).flat(),...after];
}

// 원문에 명시된 시작 면과 작업 방식
function jacketFace(edition,part,n){
  const name=part.name;
  if(/마무리/.test(name))return '';
  if(!part.rows){
    if(/소매/.test(name))return '원형';
    if(/준비단/.test(name))return '안면';
    const startsWS=edition==='esther' && /어깨/.test(name);
    return Boolean(n%2)!==startsWS?'겉면':'안면';
  }
  if(/소매 코줍기/.test(name))return '겉면';
  if(/소매|소맷단/.test(name))return '원형';
  if(/몸통 연결/.test(name))return n===1?'겉면':'';
  if(name.includes('시작과 앞목'))return n===1?'':'겉면';
  if(name.includes('준비와 어깨'))return n===1?'안면':'겉면';
  if(name.includes('앞판 코줍기'))return '';
  if(name==='뒤 요크 준비'||name==='목밴드 준비 · 안면')return '안면';
  if(edition==='esther' && ['오른쪽 앞단','왼쪽 앞단','목둘레단'].includes(name))return n%2?'안면':'겉면';
  return n%2?'겉면':'안면';
}

// 시술 단위 구분: 반복 묶음과 설명 어절 보존
function operationGroups(line){
  return line.match(/\[[^\]]+\](?:↻|×\d+)|[^\s]+/g)||[];
}

function jacketLegend(edition){
  if(edition==='esther')return [
    '빈칸은 겉면에서 겉뜨기, 안면에서 안뜨기입니다. 점은 겉면에서 안뜨기, 안면에서 겉뜨기입니다.',
    '회색은 코 없음, 곡선은 감아코입니다. 가지가 오른쪽으로 향한 기호는 M1R, 왼쪽으로 향한 기호는 M1L입니다.'
  ];
  return [
    '원본의 빈칸은 겉면 안뜨기·안면 겉뜨기, 세로선은 겉면 겉뜨기·안면 안뜨기입니다. 꼬아뜨기는 겉면 K1tbl·안면 P1tbl입니다.',
    'R·L은 M1R·M1L, RP·LP는 M1RP·M1LP입니다. P가 붙으면 안뜨기로 늘립니다. CO는 감아코, YO는 바늘비우기, K2tog는 겉뜨기 2코 모아뜨기입니다. Sf·Sb는 실을 각각 앞·뒤에 두고 1코 걸러뜨기입니다.',
    '1/1 LCTP·RCTP는 꼬아뜨는 코와 안뜨는 코를 교차합니다. 2/1 LC·RC와 2/2 LC·RC는 겉코 교차, 2/1 LCP·RCP는 뒤에 놓인 한 코를 안뜨는 교차입니다. L은 왼쪽, R은 오른쪽 교차입니다.'
  ];
}

// 위치가 중요한 조작의 시작·반복·끝 경계
function shapedGroups(part,n,edition){
  const name=part.name;
  if(edition==='bag'){
    if(name.startsWith('오른앞 단춧구멍'))return ['마지막 5코 전까지 무늬','YO','k2tog','─','│','│'];
    if(name==='소매 · 준비 2단 이후' && n%13===0)return ['시작 2코 K2tog/P2tog','무늬 유지','끝 2코 K2tog/P2tog'];
  }else{
    if(name.endsWith(' 암홀') && n%2){
      const left=['│','M1L'],right=['M1R','│'];
      return [...(name.startsWith('왼앞')?[]:left),'기존 무늬',...(name.startsWith('오른앞')?[]:right)];
    }
    if(n===3 && (name==='오른쪽 앞단'||name==='목둘레단')){
      const hole='두 코를 각각 겉뜨기 방향으로 걸러 되돌림 → YO → p2tog-tbl';
      return name==='오른쪽 앞단'?['│','─',...Array.from({length:4},(_,i)=>['간격만큼 고무단','구멍 '+(i+1)+' · '+hole]).flat(),'│','─','─']:
        ['─','고무단 · 마지막 5코 전까지',hole,'│','─','─'];
    }
  }
  return null;
}

(()=>{
'use strict';

const browser=typeof module!=='object'||!module.exports;
const repeats=browser?window.WrittenRepeat:require('./written-repeat.js');
const shortRows=browser?window.ShortRow:require('./short-row.js');
const cable=browser?window.WrittenCable:require('./written-cable.js');
const clean=s=>s.normalize('NFC').trim();
const sizeHeading=/^(?:size|사이즈)(?:\s*([:：])\s*|\s+)([\w-]+)\s*$/i;
const sizeValue=/^(?:\d+(?:XL|XS)?|X*[SML]|OS)$/i;
function sectionSize(line){
 const match=line.match(sizeHeading);
 return match&&(match[1]||sizeValue.test(match[2]))?match[2].toUpperCase():null;
}
const pieceHeading=/^(?:뒤판|앞판|왼쪽 앞판|오른쪽 앞판|몸통|소매|back|front|body|sleeves?)$/i;
const instructionStart=/^(?:(?:rows?|rounds?|rnds?)\s*\d|\d+\s*(?:단|라운드)|repeat\b|반복)/i;
const writtenRow=/^(?:(row|round|rnd)\s*(\d+)|(\d+)\s*(단|라운드))\s*(?:[(（]?\s*(RS|WS|right\s+side|wrong\s+side|겉면|안면)\s*[)）]?\s*)?[:：]\s*(.+)$/i;
const localizedRow=/^(?:(rang|tour|reihe|runde)\s+(\d+)|(\d+)\s*(段目?|周目?))\s*(?:[(（]\s*(endroit|envers|hinreihe|rückreihe|表|裏|表側|裏側)\s*[)）])?\s*[:：]\s*(.+)$/i;
const localizedInstructionStart=/^(?:(?:rang|tour|reihe|runde)\s+\d|\d+\s*(?:段|周))/i;

function localizedRowHeader(line) {
 const match=localizedRow.exec(line);
 if(!match)return line;
 const [,kind,westernNumber,japaneseNumber,japaneseKind,side,work]=match;
 const round=/^(tour|runde|周目?)$/i.test(kind||japaneseKind);
 const face=side?(/^(endroit|hinreihe|表側?)$/i.test(side)?' RS':' WS'):'';
 return (round?'Rnd ':'Row ')+(westernNumber||japaneseNumber)+face+': '+work;
}

const briocheRow=/^brioche\s+(?:set[- ]?up\s+(?:rnd|round)\s+([12])|(knit|purl)\s+(?:rnd|round))\s*[:：]\s*(.+)$/i;
const castOnColor=/^with\s+(?:main\s+color\s+|MC)(\d)\b.*\bcast on\b/i;
const roundRepeatTail=/\b(?:repeat|until the|end of)\s*$/i;
const roundRepeatContinues=/^(?:between\b|to\b|until\b|(?:the\s+)?end of\b|(?:the\s+)?round\b)/i;

function briocheRound(match,previous) {
 const kind=match[1]?'setup-'+match[1]:match[2].toLowerCase();
 if(kind==='setup-1')return {kind,n:1};
 if(kind==='setup-2'&&previous?.brioche==='setup-1')return {kind,n:2};
 if((kind==='knit'&&['setup-2','purl'].includes(previous?.brioche))||(kind==='purl'&&previous?.brioche==='knit')){
  return {kind,n:previous.n+1};
 }
 return null;
}

function briocheText(text,kind,castColor) {
 const work=text
  .replace(/^join\s+on\s+(?:main\s+color\s+|MC)(\d)\s+and\s+/i,(_,n)=>'With MC'+n+' ')
  .replace(/\.\s+drop\s+(?:main\s+color\s+|MC)\d,\s+do\s+not\s+cut[.。]?$/i,'');
 return kind==='setup-1'&&castColor&&work.startsWith('*')?'With MC'+castColor+' '+work:work;
}
const trailingComma=/[,，、]$/;
const unfinishedPhrase=/\b(?:to (?:the )?last(?:\s+\d+)?|to the|as you come(?: to)?|remove|place)\s*$/i;
const continuationPhrase=/^(?:코가?\s*)?남을\s*때까지(?=\s|$)|^(?:stitches?|sts)\s+on the (?:left )?needle\b/i;
const stitchContinuation=/^(?:[KP]\d+\b|M1[LR]\b|(?:겉|안)\s*\d+|[（(]\s*(?:\d|see Notes\b)|,|，)/i;
const sentenceEnd=/[.!?。;:：]$/;
const repeatContinuation=/^repeat\s+from\s+\*/i;
const constantRound=/^(knit|purl)\s+every\s+round\s+(?:for|until)\s+.+[.。]$/i;
const repeatPair=/^rows\s+(\d+)\s+(?:and|&)\s+(\d+)\s*:\s*(with\s+(?:yarn|colou?r)\s+[a-z])\s*,\s*repeat\s+rows\s+(\d+)\s+(?:and|&)\s+(\d+)\s*[.。]?$/i;
const yarnPrefix=/^with\s+(?:(?:yarn|colou?r)\s+[a-z]|(?:MC\d?|CC\d?))\s*[,，]\s*/i;

function sizesIn(pages){
 const found=new Set();
 for(const text of pages)for(const line of text.split('\n')){
  const m=clean(line).match(/^(?:sizes?|사이즈|치수)(?:\s*[:：]\s*|\s+)(.+)$/i);
  if(!m)continue;
  const tokens=m[1].replace(/[(),/·]/g,' ').trim().split(/\s+/);
  if(tokens.every(v=>/^(?:\d+(?:XL|XS)?|[X]*[SML])$/i.test(v)))tokens.forEach(v=>found.add(v.toUpperCase()));
 }
 return [...found];
}
function selectSize(instruction,index,total){
 if(index<0||total<2)return instruction;
 return instruction
  .replace(/\d+(?:\s*\(\s*\d+(?:[, \t]+\d+)*\s*\)|\s+\d+){1,}/g,(original)=>{
   const values=original.match(/\d+/g);
   return values.length===total?values[index]:original;
  });
}

function extract(pages,size,selection=null){
 const selectedSize=size.toUpperCase();
 const sizes=sizesIn(pages);
 const index=sizes.indexOf(selectedSize);
 const faces=new Map();
 const references=new Map();
 let active='';
 let piece=selection?'선택 구간':'본체';
 const rows=[];
 const pending=[];
 let firstPendingAfter=null;
 const addPending=message=>{
  firstPendingAfter??=rows.length;
  pending.push(message);
 };
 const input=selection?pages.slice(0,selection.page):pages;
 input.forEach((page,i)=>{
  const selectedPage=!selection||i+1===selection.page;
  const firstLine=selection&&selectedPage?page.slice(0,selection.start).split('\n').length-1:0;
  const lastLine=selection&&selectedPage?page.slice(0,selection.end).split('\n').length-1:Infinity;
  const lines=page.split('\n').map(clean);
  let castColor=null;
  for(let j=0;j<lines.length;j++){
   if(j>lastLine)break;
   const line=localizedRowHeader(lines[j]);
   const heading=sectionSize(line);
   if(heading){
    castColor=null;
    active=heading;
    piece=selection?'선택 구간':'본체';
    faces.clear();
    references.clear();
    continue;
   }
   if(active&&active!==selectedSize)continue;
   if(pieceHeading.test(line)){castColor=null;piece=line;continue;}
   const sample=selection&&selectedPage&&j===firstLine&&firstLine===lastLine?line.match(constantRound):null;
   if(sample){
    rows.push(['원형 반복 표본',i+1,1,'RND',sample[1]].join(' | '));
    continue;
   }
   const pair=line.match(repeatPair);
   if(pair){
    const [,first,second,yarn,fromFirst,fromSecond]=pair;
    const relevant=selectedPage&&j>=firstLine;
    const source=references.get(piece);
    const earlier=[source?.get(Number(fromFirst)),source?.get(Number(fromSecond))];
    const last=faces.get(piece);
    if(Number(second)===Number(first)+1&&Number(fromSecond)===Number(fromFirst)+1&&last?.n===Number(first)-1&&earlier.every(Boolean)){
     const pairRows=earlier.map(row=>[row.face,row.ops.replace(yarnPrefix,'')]);
     if(pairRows.every(([,ops])=>!/\bwith\s+(?:yarn|colou?r|MC\d?\b|CC\d?\b)/i.test(ops))){
      for(const [offset,[face,ops]] of pairRows.entries()){
       const n=Number(first)+offset;
       const colorOps=yarn+', '+ops;
       source.set(n,{face,ops:colorOps});
       faces.set(piece,{n,face});
       if(relevant)rows.push([piece,i+1,n,face,colorOps].join(' | '));
      }
      continue;
     }
    }
    if(relevant)addPending((i+1)+'쪽 · 어느 단을 새 실로 반복할지 확인해 주세요.');
    continue;
   }
   const cast=line.match(castOnColor);
   if(cast)castColor={line:j,color:cast[1]};
   const match=line.match(writtenRow);
   const named=line.match(briocheRow);
   if(!match&&!named){
    if(selectedPage&&j>=firstLine&&(instructionStart.test(line)||localizedInstructionStart.test(line)))addPending((i+1)+'쪽 '+line);
    continue;
   }
   const previous=faces.get(piece);
   const brioche=named?briocheRound(named,previous):null;
   if(named&&!brioche){
    if(selectedPage&&j>=firstLine)addPending((i+1)+'쪽 · 브리오슈 준비 라운드부터의 순서를 확인해 주세요.');
    continue;
   }
   const start=j;
   const round=Boolean(brioche)||(match[1]&&match[1].toLowerCase()!=='row')||match[4]==='라운드';
   const n=brioche?.n??Number(match[2]||match[3]);
   const label=match?.[5];
   if(previous?.n>=n||!references.has(piece))references.set(piece,new Map());
   const face=round?'RND':label?(/^(RS|right\s+side|겉면)$/i.test(label)?'RS':'WS')
    :previous?.n===n-1&&previous.face==='RS'?'WS':previous?.n===n-1&&previous.face==='WS'?'RS':null;
   faces.set(piece,{n,face,brioche:brioche?.kind});
   let instruction=brioche?named[3]:match[6];
   for(let next=lines[j+1];next;next=lines[j+1]){
    const inlineRepeat=trailingComma.test(instruction)&&instruction.split('*').length===2&&repeatContinuation.test(next);
    const wholeRepeat=instruction.split('*').length>=3&&(
     (roundRepeatTail.test(instruction)&&roundRepeatContinues.test(next))||
     (/\*\s*$/.test(instruction)&&/^repeat\b/i.test(next))
    );
    const yarnNote=brioche&&/\bdo not$/i.test(instruction)&&/^cut[.。]?$/i.test(next);
    if(!inlineRepeat&&!wholeRepeat&&(instructionStart.test(next)||localizedInstructionStart.test(next)||briocheRow.test(next)||sectionSize(next)||pieceHeading.test(next)))break;
    const continues=wholeRepeat||yarnNote||(!sentenceEnd.test(instruction)&&(continuationPhrase.test(next)||stitchContinuation.test(next)));
    if(!trailingComma.test(instruction)&&!unfinishedPhrase.test(instruction)&&!continues)break;
    instruction+=' '+next;
    j++;
   }
   const inheritedColor=castColor&&start-castColor.line<=4?castColor.color:'';
   castColor=null;
   const ops=selectSize(brioche?briocheText(instruction,brioche.kind,inheritedColor):instruction,index,sizes.length);
   const incomplete=trailingComma.test(instruction)||unfinishedPhrase.test(instruction);
   if(face&&!incomplete)references.get(piece).set(n,{face,ops});
   if(!selectedPage||j<firstLine)continue;
   const prefix=(i+1)+'쪽 '+n+(round?'라운드':'단')+' · ';
   if(start<firstLine||j>lastLine){
    addPending(prefix+'줄바꿈된 지시를 처음부터 끝까지 선택해 주세요.');
    continue;
   }
   if(!face){
    addPending(prefix+'첫 단의 겉면·안면을 확인해 주세요.');
    continue;
   }
   if(incomplete){
    addPending(prefix+'쉼표 뒤에 이어지는 뜨기 지시를 확인해 주세요.');
    continue;
   }
   const fields=[piece,i+1,n,face,ops];
   if(brioche?.kind==='knit')fields.push('brioche-knit');
   rows.push(fields.join(' | '));
  }
 });
 return {rows:rows.join('\n'),pending,firstPendingAfter};
}
const shaping = {
 M1L: ['RS', 'm1lk', 0, 1],
 M1R: ['RS', 'm1rk', 0, 1],
 M1LP: ['WS', 'm1lp', 0, 1],
 M1RP: ['WS', 'm1rp', 0, 1],
 K2TOG: ['RS', 'k2tog', 2, 1],
 SKP: ['RS', 'skp', 2, 1],
 CDD: ['RS', 'cdd', 3, 1],
 S2KP: ['RS', 'cdd', 3, 1],
 PFB: ['RS', 'pfb', 1, 2, 2],
 KTBL: ['RS', 'ktbl', 1, 1],
 SL1YO: ['RS', 'slipOver', 1, 1],
 BRK: ['RS', 'brk', 1, 1],
 BRK1: ['RS', 'brk', 1, 1],
 BRP: ['RS', 'brp', 1, 1],
 BRP1: ['RS', 'brp', 1, 1],
};
const countAnnotation=/\s*[（(\[]\s*(\d+)\s*(?:코\s*(늘어남|증가|줄어듦|감소)|(?:sts?|stitch(?:es)?)\s+(?:(?:has|have) been\s+)?(increased|decreased))\s*[）)\]]$/i;
const markerToken=/^(?:[KP](?:TOMARKER|BEFOREMARKER\d+)|SM|PM|RM)$/;
const yarnToken=/^YARN-([A-Z]|MC\d?|CC\d?)$/;
const stitchToken=/^([KP])(\d*|ALL|TOMARKER|BEFOREMARKER\d+|LAST\d+)$/;
const slipToken=/^SL(\d+)(F|B)?(K|P)?$/;
const castRemainderCount=/((?:왼쪽\s*)?바늘에\s*)?(\d+)\s*코가?\s*남을\s*때까지\s*(?:(\d+)\s*코\s*)?(겉|안)뜨기/g;

// Translate complete clauses before tokenizing, so their internal punctuation stays intact.
const writtenCableClause=/(^|[\s,，;；])([1-9]\d?)\s*코를\s*보조\s*바늘에\s*옮겨\s*(?:편물\s*)?(앞|뒤)에\s*(?:두고|두기\s*[,，])\s*다음\s*([1-9]\d?)\s*코를\s*(겉|안)뜨기한\s*뒤\s*보조\s*바늘의\s*\2\s*코를\s*(겉|안)뜨기(?=\s*(?:[,，;；.。]|$))/g;

function normalizeTokens(instruction) {
 const knitOrPurl=value=>/^(?:knit|겉)$/i.test(value)?'K':'P';
 return instruction
  .replace(/(^|[\s,，、;；])([1-9]\d*)\s*(?:mailles?\s+)?(endroit|envers)(?=\s*[,，、;；.。]|$)/gi,
   (_,separator,count,side)=>separator+(/^endroit$/i.test(side)?'K':'P')+count)
  .replace(/(^|[\s,，、;；])([1-9]\d*)\s*(?:masche[n]?\s+|m\.?\s+)?(rechts|links)(?=\s*[,，、;；.。]|$)/gi,
   (_,separator,count,side)=>separator+(/^rechts$/i.test(side)?'K':'P')+count)
  .replace(/(^|[\s,，、;；])(表編み|裏編み)\s*([1-9]\d*)\s*目(?=\s*[,，、;；.。]|$)/g,
   (_,separator,side,count)=>separator+(side==='表編み'?'K':'P')+count)
  .replace(/(^|[\s,，、;；])([1-9]\d*)\s*目\s*(表編み|裏編み)(?=\s*[,，、;；.。]|$)/g,
   (_,separator,count,side)=>separator+(side==='表編み'?'K':'P')+count)
  .replace(writtenCableClause,(_,separator,held,side,moved,first,last)=>{
   const direction=side==='앞'?'F':'B';
   const width=Number(held)+Number(moved);
   const token=held===moved&&first==='겉'&&last==='겉'&&[2,4].includes(width)
    ?'C'+width+direction
    :'X'+held+'/'+moved+direction+'-'+knitOrPurl(first)+moved+knitOrPurl(last)+held;
   return separator+token;
  })
  .replace(/(^|[\s,，;；])(MC\d?|CC\d?|[A-Z])\s*색(?:실)?\s*(?:으로|로)(?=\s|[,，])/gi,'$1YARN-$2 ')
  .replace(/[（(]\s*(?:가운데\s*코|center (?:sts|stitches)|see Notes)\s*[）)]/gi,'')
  .replace(/\bwith\s+(?:(?:yarn|colou?r)\s+([a-z])|(MC\d?|CC\d?))\b\s*[,，]?\s*/gi,(_,a,b)=>' YARN-'+(a||b)+' ')
  .replace(/\b(knit|purl)\s+to\s+(?:the\s+)?end of (?:the\s+)?row\s*,\s*slipping\s+(?:the\s+)?marker\s+as\s+you\s+come\s+to\s+it\b/gi,(_,stitch)=>{const k=knitOrPurl(stitch);return k+'TOMARKER SM '+k+'ALL';})
  .replace(/\b(knit|purl)(?:\s+(?:across|to\s+(?:the\s+)?end(?:\s+of\s+(?:the\s+)?(?:row|round))?))?(?=\s*(?:[,，;；.]|$))/gi,(_,stitch)=>knitOrPurl(stitch)+'ALL')
  .replace(/(?:전부|모두|끝까지)\s*(겉|안)뜨기/g,(_,stitch)=>knitOrPurl(stitch)+'ALL')
  .replace(/\b(knit|purl)\s+to\s+(\d+)\s+(?:stitches|stitch|sts?)\s+after\s+(?:the\s+)?last\s+(?:(RS|WS)\s+)?turn\b/gi,
   (_,stitch,n,side)=>knitOrPurl(stitch)+'PASTTURN'+n+(side||''))
  .replace(/\b(knit|purl)\s+to\s+(?:the\s+)?last\s+(?:(\d+)\s+)?(?:stitches|stitch|sts)(?:\s+on the (?:left )?needle)?\b/gi,(_,stitch,n)=>knitOrPurl(stitch)+'LAST'+(n||1))
  .replace(/마지막\s*(?=\d+\s*코\s*남을)/g,'')
  .replace(castRemainderCount,(_,needle,n,explicit,stitch)=>knitOrPurl(stitch)+'LAST'+n+(explicit?'EXPECT'+explicit:''))
  .replace(/\b(knit|purl)\s+to\s+(?:(\d+)\s+)?(?:stitches?|sts)\s+before\s+(?:the\s+)?marker\b/gi,(_,stitch,n)=>knitOrPurl(stitch)+'BEFOREMARKER'+(n||1))
  .replace(/\b(knit|purl)\s+to\s+(?:the\s+|next\s+)?marker\b/gi,(_,stitch)=>knitOrPurl(stitch)+'TOMARKER')
  .replace(/마커까지\s*(겉|안)뜨기/g,(_,stitch)=>knitOrPurl(stitch)+'TOMARKER')
  .replace(/\bslip\s+(?:the\s+)?marker\b|마커\s*넘기기/gi,'SM')
  .replace(/\bremove\s+(?:the\s+)?marker\b/gi,'RM')
  .replace(/\bplace\s+(?:a\s+)?marker\b/gi,'PM')
  .replace(/\bM1([LR])\s*[（(]\s*안\s*[）)]/gi,'M1$1P')
  .replace(/\bslip\s+(\d+)(?:\s+(knitwise|purlwise))?(?:\s+(?:with\s+yarn\s+in\s+(front|back)\s*(?:\(\s*wyi[fb]\s*\))?|(wyif|wyib)))?/gi,
   (_,n,side,yarnDirection,position)=>'SL'+n+(yarnDirection?yarnDirection[0].toUpperCase():position?position.slice(-1).toUpperCase():'')+(side?side[0].toUpperCase():''))
  .replace(/\bturn\b|턴/gi,'TURN')
  .replace(/\bmake\s+(?:a\s+)?(?:DS|double stitch)\b/gi,'MAKEDS')
  .replace(/\b(knit|purl)\s+(?:the\s+)?(?:DS|double stitch)\b/gi,(_,stitch)=>knitOrPurl(stitch)+'DS')
  .replace(/(\d+)\s*코\s*(겉|안)뜨기(?=\s*(?:[,，;；.。]|$))/g,(_,n,stitch)=>knitOrPurl(stitch)+n)
  .replace(/(겉|안)(?:뜨기)?\s+(\d+)(?:\s*코)?(?=\s*[,，;；.。]|$)/g,(_,stitch,n)=>knitOrPurl(stitch)+n)
  .toUpperCase().replace(/겉뜨기|겉/g,'K').replace(/안뜨기|안/g,'P').replace(/코/g,'')
  .split(/[\s,，、·;；]+/).filter(Boolean);
}

function rowTokens(text) {
 const line=text.replace(/[.。]$/,'').trimEnd();
 const countNote=line.match(countAnnotation);
 const expectedChange=countNote?Number(countNote[1])*(/줄어듦|감소|decreased/i.test(countNote[2]||countNote[3])?-1:1):null;
 const instruction=line.replace(countAnnotation,'').replace(/[.。]$/,'').trimEnd();
 if(trailingComma.test(instruction))throw Error('쉼표 뒤에 이어지는 뜨기 지시를 확인해 주세요.');
 const repeat=repeats.parse(instruction);
 return repeat
  ?{tokens:normalizeTokens(repeat.prefix),body:normalizeTokens(repeat.body),suffix:normalizeTokens(repeat.suffix),repeat,expectedChange}
  :{tokens:normalizeTokens(instruction),body:[],suffix:[],repeat:null,expectedChange};
}

function numberOfStitches(token) {
 const n=Number(token||1);
 if(!Number.isSafeInteger(n)||n<1||n>500)throw Error('한 단은 1~500코로 입력해 주세요.');
 return n;
}

function viewedStitch(stitch,fromRight){return (stitch==='K')===fromRight?'knit':'purl';}

function fixedOperation(token,fromRight){
 if(yarnToken.test(token))return null;
 const kl=/^([KP])(\d*)$/.exec(token);
 if(kl){
  const n=numberOfStitches(kl[2]);
  return [viewedStitch(kl[1],fromRight),n,n];
 }
 const slip=slipToken.exec(token);
 if(slip){
  const n=numberOfStitches(slip[1]);
  return ['slip'+(slip[2]||'')+(slip[3]||''),n,n];
 }
 const shape=Object.hasOwn(shaping,token)?shaping[token]:null;
 if(shape&&shape[0]===(fromRight?'RS':'WS'))return shape.slice(1);
 const crossing=fromRight?cable.parse(token):null;
 if(crossing)return [crossing.code,crossing.width,crossing.width,crossing.width];
 throw Error('코 위치나 기호를 확인해 주세요: '+token);
}

function reviewError(message,review,key) {
 const error=Error(message);
 if(review){
  error.review=review;
  if(key)error.reviewKey=review+':'+key;
 }
 return error;
}

function repeatRemainder(body,counts,remainder) {
 // 코 증감이나 교차 없이 끝의 완전한 동작만 사용
 if(!body.every(token=>/^([KP]\d*)$/.test(token)||slipToken.test(token)))return 0;
 let sum=0;
 for(const [i,count] of counts.entries()){
  sum+=count;
  if(sum===remainder)return i+1;
  if(sum>remainder)break;
 }
 return 0;
}

function fixedSuffixWidth(tokens,fromRight){
 try{
  return tokens.reduce((sum,token)=>{
   const operation=fixedOperation(token,fromRight);
   return sum+(operation?operation[1]:0);
  },0);
 }catch{
  return null;
 }
}

function regularOperations(instructions,face,stitches,markers,previousOvers,canReview,namedBriocheKnit) {
 const {tokens,body,suffix,repeat,expectedChange}=instructions;
 const fromRight=face!=='WS';
 const explicitMarkers=[tokens,body,suffix].some(list=>list.some(token=>markerToken.test(token)));
 const workMarkers=fromRight?markers.map(at=>stitches-at).reverse():markers;
 const updatedMarkers=[];
 const cells=[];
 const colors=[];
 const spans=[];
 const notes=[];
 let before=0;
 let nextMarker=0;
 let changed=false;
 let color=null;

 function add(code,consume,produce,span=1) {
  if(!Number.isSafeInteger(consume)||consume<0||cells.length+produce>500)throw Error('한 단은 1~500코로 입력해 주세요.');
  const end=before+consume;
  if(stitches!==null&&end>stitches)throw Error('단의 시작 코수와 뜨는 코수가 맞지 않아요.');
  if(explicitMarkers&&workMarkers[nextMarker]<end)throw Error('마커 위치와 넘기는 순서를 확인해 주세요.');
  before=end;
  changed||=consume!==produce;
  cells.push(...Array(produce).fill(code));
  colors.push(...Array(produce).fill(color));
  const widths=Array(produce).fill(span===1?1:0);
  if(span>1)widths[fromRight?produce-1:0]=span;
  spans.push(...widths);
 }

 function write(list) {
  for(const token of list){
   const yarn=yarnToken.exec(token);
   if(yarn){
    color=yarn[1];
    continue;
   }
   if(token==='SM'||token==='RM'||token==='PM'){
    if(token!=='PM'){
     if(workMarkers[nextMarker]!==before)throw Error('마커 위치와 넘기는 순서를 확인해 주세요.');
     nextMarker++;
    }
    if(token!=='RM')updatedMarkers.push(cells.length);
    continue;
   }
   const stitch=stitchToken.exec(token);
   if(stitch&&/[A-Z]/.test(stitch[2])){
    const spec=stitch[2];
    let count;
    if(spec==='ALL'||spec.startsWith('LAST')){
     if(stitches===null)throw Error('이 지시를 읽으려면 시작 코수를 입력해 주세요.');
     count=stitches-before-(spec==='ALL'?0:Number(spec.slice(4)));
    }else{
     if(nextMarker>=workMarkers.length)throw Error('이 지시를 읽으려면 마커 위치를 확인해 주세요.');
     const reserve=spec==='TOMARKER'?0:Number(spec.slice('BEFOREMARKER'.length));
     count=workMarkers[nextMarker]-before-reserve;
    }
    add(viewedStitch(stitch[1],fromRight),count,count);
    continue;
   }
   add(...fixedOperation(token,fromRight));
  }
 }

 write(tokens);
 if(repeat){
  const counts=body.map(token=>fixedOperation(token,fromRight)?.[1]||0);
  const consumed=counts.reduce((sum,count)=>sum+count,0);
  if(!consumed)throw Error('반복 한 묶음에 실제로 뜨는 코가 있어야 해요.');
  if(repeat.reserve!==null&&stitches===null)throw Error('남길 코수로 반복을 계산하려면 시작 코수를 입력해 주세요.');
  const available=repeat.reserve===null?null:stitches-before-repeat.reserve;
  const times=repeat.times??Math.floor(available/consumed);
  if(times<1||times>500||(stitches!==null&&consumed*times>stitches-before)){
   throw Error('반복 코수가 맞지 않아요. 시작 코수와 남길 코수를 원문과 대조해 주세요.');
  }
  const remainder=available===null?0:available%consumed;
  let partial=0;
  if(remainder){
   const message='반복 코수가 맞지 않아요. 시작 '+stitches+'코에서 앞 '+before+'코와 끝 '+repeat.reserve+'코를 빼면 '+available+'코예요. '+consumed+'코씩 반복하면 '+remainder+'코가 남아요.';
   const fits=repeat.reserve>0&&!changed&&!explicitMarkers&&expectedChange===null
    &&fixedSuffixWidth(suffix,fromRight)===repeat.reserve;
   partial=fits?repeatRemainder(body,counts,remainder):0;
   if(!partial)throw Error(message);
   if(!canReview('partial-repeat'))throw reviewError(message,'partial-repeat');
   notes.push('마지막 반복의 앞 '+remainder+'코를 이어 뜨는 해석');
  }
  for(let i=0;i<times;i++)write(body);
  if(partial)write(body.slice(0,partial));
  write(suffix);
 }
 if(!cells.length||!before)throw Error('단 전체의 뜨기 순서를 입력해 주세요.');
 if(stitches!==null&&before!==stitches)throw Error('단의 시작 코수와 뜨는 코수가 맞지 않아요.');
 if(expectedChange!==null&&cells.length-before!==expectedChange)throw Error('원문에 적힌 코수 증감과 뜨기 지시가 맞지 않아요.');
 if(explicitMarkers&&(nextMarker!==workMarkers.length||updatedMarkers.some((at,i)=>at<1||at>=cells.length||(i>0&&at<=updatedMarkers[i-1])))){
  throw Error('마커 위치와 넘기는 순서를 확인해 주세요.');
 }
 if(markers.length&&changed&&!explicitMarkers)throw Error('코수가 바뀌는 단의 마커를 넘기는 위치를 확인해 주세요.');

 if(fromRight)cells.reverse();
 const overs=verifyBrioche(cells,before,face,previousOvers,changed,canReview,namedBriocheKnit,notes);
 return {
  cells,
  before,
  colors:colors.some(Boolean)?(fromRight?colors.reverse():colors):null,
  spans:spans.some(n=>n>1)?(fromRight?spans.reverse():spans):null,
  markers:!explicitMarkers?markers:fromRight?updatedMarkers.map(at=>cells.length-at).reverse():updatedMarkers,
  overs,
  notes,
 };
}
function verifyBrioche(cells,before,face,previousOvers,changed,canReview,namedBriocheKnit,notes){
 const pending=new Set(previousOvers);
 if(namedBriocheKnit&&!pending.size)throw Error('앞에서 바늘비우기를 한 위치가 필요해요. 준비 라운드부터 함께 선택해 주세요.');
 if(!pending.size&&!cells.some(code=>['brk','brp','slipOver'].includes(code)))return null;
 if(face!=='RND'||before!==cells.length||changed)throw Error('현재는 코수가 일정한 원형 브리오슈 구간을 그릴 수 있어요.');
 const interpreted=namedBriocheKnit&&pending.size*2===cells.length
  &&cells.every((code,i)=>pending.has(i)?code==='knit'||code==='brk':code==='slipOver')
  &&cells.some(code=>code==='knit');
 if(interpreted){
  const count=cells.filter(code=>code==='knit').length;
  const message='이전 라운드에서 실이 얹힌 '+count+'코에 원문은 일반 겉뜨기(K)를 지시해요. 얹힌 실도 함께 뜨는 BRK 표기를 확인해 주세요.';
  if(!canReview('brioche-knit'))throw reviewError(message,'brioche-knit');
  for(const i of pending)if(cells[i]==='knit')cells[i]='brk';
  notes.push('실이 얹힌 '+count+'코의 K를 BRK로 읽는 해석');
 }
 const overs=[];
 for(const [i,code] of cells.entries()){
  const combined=code==='brk'||code==='brp';
  if(combined!==pending.has(i))throw Error('이전 라운드의 바늘비우기와 현재의 BRK·BRP 위치가 맞지 않아요.');
  if(code==='slipOver')overs.push(i);
 }
 return overs;
}

function operations(text,face,stitches,markers,previous,method,previousOvers,canReview,namedBriocheKnit) {
 const instructions=rowTokens(text);
 const turn=instructions.tokens.at(-1)==='TURN';
 const short=turn||instructions.tokens.some(token=>/^[KP]PASTTURN/.test(token))
  ||Boolean(previous&&(previous.turnAt!==null||previous.doubles.length));
 if(!short)return regularOperations(instructions,face,stitches,markers,previousOvers,canReview,namedBriocheKnit);
 if(markers.length||previousOvers.length||instructions.repeat||instructions.expectedChange!==null)throw Error('마커·코수 변동·반복이 섞인 경사뜨기 구간은 원문을 확인해 주세요.');
 const tokens=turn?instructions.tokens.slice(0,-1):instructions.tokens;
 const fromRight=face==='RS';
 const steps=tokens.map(token=>{
  if(token==='MAKEDS')return {kind:'makeDouble',count:1};
  const reference=/^([KP])PASTTURN(\d+)(RS|WS)?$/.exec(token);
  if(reference)return {kind:'pastTurn',code:viewedStitch(reference[1],fromRight),count:Number(reference[2]),targetFace:reference[3]};
  const match=/^([KP])(\d*|ALL|LAST\d+(?:EXPECT\d+)?|DS)$/.exec(token);
  if(!match)throw Error('경사뜨기 기호를 확인해 주세요: '+token);
  const spec=match[2];
  const code=viewedStitch(match[1],fromRight);
  if(spec==='DS')return {kind:'resolveDouble',code,count:1};
  if(spec==='ALL'||spec.startsWith('LAST')){
   const [reserve,expected]=spec.slice(4).split('EXPECT');
   return {kind:'last',code,count:spec==='ALL'?0:Number(reserve),expected:expected?Number(expected):undefined};
  }
  return {kind:'stitch',code,count:numberOfStitches(spec)};
 });
 const state=shortRows.build({width:stitches,face,previous,steps,turn,method});
 return {cells:state.cells,before:stitches,markers:[],short:state};
}

function draft({id,title,hash,size,rows,pageCount,startStitches=null,markers=[],shortRowMethod='plain',reviews=[]}){
 if(typeof size!=='string'||!size.trim()||size.length>40||typeof rows!=='string'||rows.length>120000)throw Error('사이즈와 단별 설명을 확인해 주세요.');
 if(startStitches!==null&&(!Number.isInteger(startStitches)||startStitches<1||startStitches>500))throw Error('시작 코수는 1~500코로 입력해 주세요.');
 if(!Array.isArray(markers)||markers.some((at,i)=>!Number.isInteger(at)||at<1||at>=startStitches||(i>0&&at<=markers[i-1])))throw Error('마커 바로 앞의 코수를 왼쪽부터 순서대로 입력해 주세요.');
 const reviewModes=new Set(reviews);
 const groups=new Map();let total=0;
 for(const [i,line] of rows.trim().split('\n').entries()){
  let location=(i+1)+'번째 입력 줄';
  let reviewKey='';
  try{
   const fields=line.split('|').map(clean);
   const [name,page,local,face,text,notation]=fields,p=Number(page),n=Number(local);
   if(fields.length!==5&&(fields.length!==6||notation!=='brioche-knit'||face!=='RND')){
    throw Error('구간 | 원문 쪽 | 단 | RS 또는 WS | 뜨기 순서 형식을 확인하세요.');
   }
   if(!name||name.length>120||!Number.isInteger(p)||p<1||p>pageCount||!Number.isInteger(n)||n<1||n>9999||!['RS','WS','RND'].includes(face))throw Error('구간·쪽·단·면을 확인하세요.');
   location=p+'쪽 '+n+(face==='RND'?'라운드':'단');
   reviewKey=[p,n,i+1].join(':');
   const canReview=kind=>reviewModes.has(kind+':'+reviewKey);
   const group=groups.get(name)||[],prev=group.at(-1);
   if(prev&&prev.local+1!==n)throw Error('이전 단과 단 번호가 이어지지 않아요.');
   const firstGroup=groups.size===0;
   const {cells,before,markers:nextMarkers,colors,spans,short,overs,notes}=operations(
    text,face,prev?.after??(firstGroup?startStitches:null),prev?.markers??(firstGroup?markers:[]),prev?.short??null,shortRowMethod,prev?.overs??[],canReview,notation==='brioche-knit',
   );
   const after=cells.length;
   if((total+=after)>60000)throw Error('차트 크기가 너무 큽니다.');
   const row={index:group.length+1,local:n,label:'단',phase:name,sectionId:null,face,pages:[p],steps:[text],before,after,change:after-before,min:0,max:after-1,cells};
   if(nextMarkers.length)row.markers=nextMarkers;
   if(colors)row.colors=colors;
   if(spans)row.spans=spans;
   if(short)row.short=short;
   if(overs?.length)row.overs=overs;
   if(notes?.length)row.notes=notes;
   group.push(row);
   groups.set(name,group);
  }catch(e){
   const error=reviewError(location+' · '+e.message,e.review,reviewKey);
   error.inputLine=i;
   throw error;
  }
 }
 const pieces=[...groups].map(([name,rows],i)=>({key:'written-'+i,title:name,cast:rows[0].before,final:rows.at(-1).after,min:0,max:Math.max(...rows.map(r=>r.max)),setup:'원문 대조용 단별 기호 · 각 단의 시작점 기준 정렬',ending:'',rows}));

 return {version:1,written:true,patternTitle:title,size:size.trim(),sourceHash:hash,pieces,input:rows,pageCount};
}
const api={sizesIn,extract,draft};
if(typeof module==='object'&&module.exports)module.exports=api;else window.WrittenChart=api;

})();

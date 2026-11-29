'use strict';
const {createHash}=require('node:crypto');
const clean=s=>s.normalize('NFC').trim();
function sizesIn(pages){
 const found=new Set();
 for(const text of pages)for(const line of text.split('\n')){
  const m=clean(line).match(/^(?:sizes?|사이즈|치수)\s*[:：]\s*(.+)$/i);
  if(!m)continue;
  const tokens=m[1].replace(/[(),/·]/g,' ').trim().split(/\s+/);
  if(tokens.every(v=>/^(?:\d+(?:XL|XS)?|[X]*[SML])$/i.test(v)))tokens.forEach(v=>found.add(v.toUpperCase()));
 }
 return [...found];
}
function extract(pages,size){
 const sizes=sizesIn(pages),index=sizes.indexOf(size.toUpperCase());let active='',piece='본체',rows=[],pending=[];
 pages.forEach((text,i)=>{for(const raw of text.split('\n')){
  const line=clean(raw);let m=line.match(/^(?:size|사이즈)\s*[:：]?\s*([\w-]+)\s*$/i);if(m){active=m[1];continue;}
  if(active&&active.toUpperCase()!==size.toUpperCase())continue;
  if(/^(?:뒤판|앞판|왼쪽 앞판|오른쪽 앞판|몸통|소매|back|front|body|sleeves?)$/i.test(line)){piece=line;continue;}
  m=line.match(/^(?:row\s*(\d+)|(\d+)\s*단)\s*[(（]?(RS|WS|겉면|안면)[)）]?\s*[:：]\s*(.+)$/i);
  if(!m){if(/^(?:rows?\s*\d|\d+\s*단|repeat\b|반복)/i.test(line))pending.push((i+1)+'쪽 '+line);continue;}
  let ops=m[4].replace(/(\d+)\s*\(([\d,\s]+)\)/g,(original,first,rest)=>{
   const values=[first,...rest.trim().split(/[,\s]+/)];
   return index>=0&&values.length===sizes.length?values[index]:original;
  });
  rows.push([piece,i+1,m[1]||m[2],/^(RS|겉면)$/i.test(m[3])?'RS':'WS',ops].join(' | '));
 }});
 return {rows:rows.join('\n'),pending};
}
function operations(text,face){
 const tokens=text.toUpperCase().replace(/겉뜨기|겉/g,'K').replace(/안뜨기|안/g,'P').replace(/코/g,'').replace(/[.。]$/,'').split(/[\s,，·]+/).filter(Boolean);
 let cells=[],before=0;
 for(const token of tokens){
  let match=/^(K|P)(\d*)$/.exec(token),count=1,code;
  if(match){count=Number(match[2]||1);code=(match[1]==='K')===(face==='RS')?'knit':'purl';before+=count;}
  else if(face==='RS'&&['M1L','M1R','K2TOG','SKP','CDD'].includes(token)){
   code={M1L:'m1lk',M1R:'m1rk',K2TOG:'k2tog',SKP:'skp',CDD:'cdd'}[token];before+=token==='CDD'?3:token.startsWith('M1')?0:2;
  }else throw Error('코 위치나 기호를 확인해 주세요: '+token);
  if(!Number.isSafeInteger(count)||count<1||cells.length+count>500)throw Error('한 단은 1~500코로 입력해 주세요.');
  cells.push(...Array(count).fill(code));
 }
 if(!cells.length||!before)throw Error('단 전체의 뜨기 순서를 입력해 주세요.');
 return {cells:face==='RS'?cells.reverse():cells,before};
}
function draft({id,title,hash,size,rows,pageCount}){
 if(typeof size!=='string'||!size.trim()||size.length>40||typeof rows!=='string'||rows.length>120000)throw Error('사이즈와 단별 설명을 확인해 주세요.');
 const groups=new Map();let total=0;
 for(const [i,line] of rows.trim().split('\n').entries()){
  try{
   const fields=line.split('|').map(clean);if(fields.length!==5)throw Error('구간 | 원문 쪽 | 단 | RS 또는 WS | 뜨기 순서 형식을 확인하세요.');
   const [name,page,local,face,text]=fields,p=Number(page),n=Number(local);
   if(!name||name.length>120||!Number.isInteger(p)||p<1||p>pageCount||!Number.isInteger(n)||n<1||n>9999||!['RS','WS'].includes(face))throw Error('구간·쪽·단·면을 확인하세요.');
   const {cells,before}=operations(text,face),after=cells.length;
   if(!groups.has(name))groups.set(name,[]);
   const group=groups.get(name),prev=group.at(-1);
   if(prev&&(prev.local+1!==n||prev.after!==before))throw Error('이전 단과 단 번호·코수가 이어지지 않아요.');
   if((total+=after)>60000)throw Error('차트 크기가 너무 큽니다.');
   group.push({index:group.length+1,local:n,label:'단',phase:name,sectionId:null,face,pages:[p],steps:[text],before,after,change:after-before,min:0,max:after-1,cells});
  }catch(e){throw Error((i+1)+'번째 줄 · '+e.message);}
 }
 const pieces=[...groups].map(([name,rows],i)=>({key:'written-'+i,title:name,cast:rows[0].before,final:rows.at(-1).after,min:0,max:Math.max(...rows.map(r=>r.max)),setup:'원문 대조용 단별 기호 · 각 단의 시작점 기준 정렬',ending:'',rows}));
 const token=createHash('sha256').update(JSON.stringify([id,hash,size,rows,pageCount])).digest('hex');
 return {version:1,written:true,patternTitle:title,size:size.trim(),sourceHash:hash,token,pieces,input:rows,pageCount};
}
module.exports={sizesIn,extract,draft};

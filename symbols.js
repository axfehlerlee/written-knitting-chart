(()=>{
const symbols = {
  knit: ['│', '겉뜨기'], purl: ['─', '안뜨기'],
  m1lk: ['M1L', '왼쪽 늘림'], m1rk: ['M1R', '오른쪽 늘림'],
  m1lp: ['M1LP', '안뜨기로 왼쪽 늘림'], m1rp: ['M1RP', '안뜨기로 오른쪽 늘림'],
  k2tog: ['K2tog', '오른쪽 기울기 줄임'], skp: ['SKP', '왼쪽 기울기 줄임'],
  cdd: ['CDD', '중앙 두 코 줄임'],
  pfb: ['PFB', '한 코의 앞·뒤 고리에 안뜨기하여 1코 늘림'],
  ktbl: ['KtBL', '뒤 고리에 겉뜨기'],
  double: ['DS', '되돌아가며 만든 더블 스티치'],
  slipOver: ['SL1YO', '한 코를 걸러뜨면서 같은 코에 바늘비우기'],
  brk: ['BRK', '코와 얹힌 실을 한 코로 겉뜨기'],
  brp: ['BRP', '코와 얹힌 실을 한 코로 안뜨기'],
  slip: ['SL', '걸러뜨기'],
  slipK: ['SLk', '겉뜨기 방향으로 걸러뜨기'],
  slipP: ['SLp', '안뜨기 방향으로 걸러뜨기'],
  slipF: ['SLf', '실을 작업면 앞에 두고 걸러뜨기'],
  slipB: ['SLb', '실을 작업면 뒤에 두고 걸러뜨기'],
  slipFK: ['SLfk', '실을 작업면 앞에 두고 겉뜨기 방향으로 걸러뜨기'],
  slipBK: ['SLbk', '실을 작업면 뒤에 두고 겉뜨기 방향으로 걸러뜨기'],
  slipFP: ['SLfp', '실을 작업면 앞에 두고 안뜨기 방향으로 걸러뜨기'],
  slipBP: ['SLbp', '실을 작업면 뒤에 두고 안뜨기 방향으로 걸러뜨기'],
};
if(typeof module==='object'&&module.exports)module.exports=symbols;else window.StitchSymbols=symbols;
})();

(()=>{
const symbols = {
  knit: ['│', '겉뜨기'], purl: ['─', '안뜨기'],
  m1lk: ['M1L', '왼쪽 늘림'], m1rk: ['M1R', '오른쪽 늘림'],
  k2tog: ['K2tog', '오른쪽 기울기 줄임'], skp: ['SKP', '왼쪽 기울기 줄임'],
  cdd: ['CDD', '중앙 두 코 줄임'],
};
if(typeof module==='object'&&module.exports)module.exports=symbols;else window.StitchSymbols=symbols;
})();

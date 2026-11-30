(() => {
'use strict';

const balancedCable = /^C([24])([FB])$/;
const stitchSequence = /^X([1-9][0-9]?)\/([1-9][0-9]?)([FB])-((?:[KP][1-9][0-9]?)+)$/;

function holding(held, side) {
  return `${held}코를 보조바늘에 옮겨 편물 ${side === 'F' ? '앞' : '뒤'}에 두기`;
}

function sequenceLabel(runs) {
  return runs.map(([stitch, count]) => `${stitch === 'K' ? '겉' : '안'}${count}`).join(' ');
}

function parse(token) {
  if (typeof token !== 'string' || token !== token.trim()) return null;
  const code = token.toUpperCase();
  if (code === 'C2F-TBL') {
    return {
      code,
      symbol: code,
      label: '왼쪽 2코 교차. 두 번째 코의 뒤 고리를 먼저 겉뜨고 첫 번째 코의 뒤 고리를 겉뜬 뒤 두 코를 함께 바늘에서 빼기',
      width: 2,
    };
  }
  const balanced = balancedCable.exec(code);
  if (balanced) {
    const width = Number(balanced[1]);
    const held = width / 2;
    const label = `${holding(held, balanced[2])}, 다음 ${held}코를 겉뜨기한 뒤 보조바늘의 ${held}코를 겉뜨기`;
    return { code, symbol: code, label, width };
  }

  const explicit = stitchSequence.exec(code);
  if (!explicit) return null;
  const [, heldCount, movedCount, side, sequence] = explicit;
  const held = Number(heldCount);
  const moved = Number(movedCount);
  const width = held + moved;
  if (width > 12) return null;

  const runs = Array.from(sequence.matchAll(/([KP])([1-9][0-9]?)/g), ([, stitch, count]) => [stitch, Number(count)]);
  let stitches = 0;
  let movedEnd = 0;
  for (const [index, [, count]] of runs.entries()) {
    stitches += count;
    if (stitches === moved) movedEnd = index + 1;
  }
  if (!movedEnd || stitches !== width) return null;

  const movedLabel = sequenceLabel(runs.slice(0, movedEnd));
  const heldLabel = sequenceLabel(runs.slice(movedEnd));
  const label = `${holding(held, side)}, 다음 ${moved}코를 ${movedLabel}로 뜬 뒤 보조바늘의 ${held}코를 ${heldLabel}로 뜨기`;
  return { code, symbol: code, label, width };
}

const api = { parse };
if (typeof module === 'object' && module.exports) module.exports = api;
else window.WrittenCable = api;
})();

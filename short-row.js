(() => {
  'use strict';

  const isFace = face => face === 'RS' || face === 'WS';
  const isStitch = code => code === 'knit' || code === 'purl';

  // 겉면 기준 왼쪽부터 0번 열. 다음 단의 출발 열은 직전 단의 마지막 작업 열.
  // previous는 직전 결과 또는 같은 face·next·turnAt·doubles·turns를 가진 상태.
  // stitch는 고정 작업 코수, last는 진행 방향 작업 끝에 남길 코수.
  // pastTurn은 targetFace(기본값은 현재 면)의 마지막 되돌림 코까지 뜬 후 count코 추가.
  // makeDouble과 resolveDouble은 한 코. resolveDouble의 code는 겉면 기준 기호.
  // german은 명시적 makeDouble이 없는 되돌림 단의 첫 코에 더블 스티치 추가.
  // 빈 열은 null, 자연스럽게 반대편 끝까지 뜬 단의 turnAt은 null.
  function build({ width, face, previous = null, steps, turn = false, method = 'plain' }) {
    if (!Number.isInteger(width) || width < 1 || width > 500) {
      throw Error('경사뜨기 구간의 시작 코수를 확인해 주세요.');
    }
    if (!isFace(face) || !Array.isArray(steps) || !steps.length || typeof turn !== 'boolean' ||
        (method !== 'plain' && method !== 'german')) {
      throw Error('경사뜨기 단의 면과 뜨기 순서를 확인해 주세요.');
    }

    const direction = face === 'RS' ? -1 : 1;
    const edge = face === 'RS' ? width - 1 : 0;
    const within = column => Number.isInteger(column) && column >= 0 && column < width;
    const returned = previous !== null && previous.turnAt !== null;
    if (previous !== null && (!isFace(previous.face) || previous.face === face || !within(previous.next) ||
        (returned ? previous.turnAt !== previous.next || previous.next === edge : previous.next !== edge) ||
        !Array.isArray(previous.doubles) || previous.doubles.some(column => !within(column)) ||
        new Set(previous.doubles).size !== previous.doubles.length ||
        (Array.isArray(previous.cells) && previous.cells.length !== width))) {
      throw Error('앞 단의 경사뜨기 위치와 반대로 작업하는 면을 확인해 주세요.');
    }
    const priorTurns = previous?.turns;
    if (priorTurns !== undefined && (priorTurns === null || typeof priorTurns !== 'object' ||
        Array.isArray(priorTurns) || Object.entries(priorTurns).some(([side, column]) =>
          !isFace(side) || !within(column) || column === (side === 'RS' ? 0 : width - 1)) ||
        (returned && Object.hasOwn(priorTurns, previous.face) && priorTurns[previous.face] !== previous.turnAt))) {
      throw Error('앞 단의 경사뜨기 되돌림 위치를 확인해 주세요.');
    }
    const turns = { ...priorTurns };
    if (returned) turns[previous.face] = previous.turnAt;

    const cells = Array(width).fill(null);
    const doubles = new Set(previous?.doubles);
    let cursor = previous?.next ?? edge;
    let worked = 0;
    const remaining = () => direction < 0 ? cursor + 1 : width - cursor;

    function place(code) {
      cells[cursor] = code;
      cursor += direction;
      worked += 1;
    }

    function makeDouble() {
      if (!returned || worked !== 0 || doubles.has(cursor)) {
        throw Error('되돌아가는 단의 첫 더블 스티치 위치를 확인해 주세요.');
      }
      doubles.add(cursor);
      place('double');
    }

    const first = steps[0];
    if (method === 'german' && returned && first?.kind !== 'makeDouble') {
      if (!isStitch(first?.code) || !['stitch', 'last', 'pastTurn'].includes(first.kind)) {
        throw Error('되돌아가는 단의 첫 더블 스티치 지시를 확인해 주세요.');
      }
      makeDouble();
    }

    for (const step of steps) {
      if (!step || !Number.isInteger(step.count)) {
        throw Error('경사뜨기에서 뜨거나 남겨 둘 코수를 확인해 주세요.');
      }
      const { kind, code, count } = step;
      if (kind === 'makeDouble' && count === 1) {
        makeDouble();
        continue;
      }
      if (!isStitch(code)) throw Error('경사뜨기에서 지원하는 뜨기 기호를 확인해 주세요.');
      if (kind === 'resolveDouble' && count === 1) {
        if (!doubles.delete(cursor)) throw Error('한 코로 함께 뜰 더블 스티치 위치를 확인해 주세요.');
        place(code);
        continue;
      }
      let amount = count;
      if (kind === 'pastTurn') {
        const { targetFace = face } = step;
        const anchor = isFace(targetFace) ? turns[targetFace] : undefined;
        const target = anchor + direction * count;
        if (count < 0 || !within(target) || (target - cursor) * direction < 0) {
          throw Error('이전 되돌림 위치와 그 뒤에 더 뜨는 코수를 확인해 주세요.');
        }
        amount = (target - cursor) * direction + 1;
      } else if (kind === 'last' && count >= 0) {
        amount = remaining() - count;
      } else if (kind !== 'stitch' || count < 1) {
        throw Error('경사뜨기에서 지원하는 뜨기 순서를 확인해 주세요.');
      }
      if (step.expected !== undefined && amount !== step.expected) {
        throw Error('짧은 단에 적힌 뜨는 코수와 남기는 코수가 맞지 않아요.');
      }
      if (amount < 0 || amount > remaining()) throw Error('경사뜨기 코수가 바늘의 남은 범위를 벗어나요.');
      for (let offset = 0; offset < amount; offset++) {
        if (doubles.has(cursor) && method !== 'german') {
          throw Error('이 위치의 더블 스티치를 한 코로 뜨는 지시를 확인해 주세요.');
        }
        doubles.delete(cursor);
        place(code);
      }
    }

    if (!worked || (remaining() > 0 && !turn)) {
      throw Error('경사뜨기 단이 바늘 끝에 닿거나 되돌리라는 지시가 있는지 확인해 주세요.');
    }
    const next = cursor - direction;
    const turnAt = remaining() ? next : null;
    if (turnAt !== null) turns[face] = turnAt;
    return {
      cells,
      worked,
      next,
      turnAt,
      face,
      doubles: [...doubles].sort((left, right) => left - right),
      turns,
    };
  }

  const api = { build };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else window.ShortRow = api;
})();

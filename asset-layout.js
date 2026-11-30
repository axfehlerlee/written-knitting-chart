(() => {
  'use strict';

  const panel = document.querySelector('#asset-layout');
  const grid = document.querySelector('#asset-placements');
  const status = document.querySelector('#asset-layout-status');
  const actionStatus = document.querySelector('#library-action-status');
  const link = document.querySelector('#library-layout-link');
  const addRow = document.querySelector('#asset-add-row');
  const undo = document.querySelector('#asset-undo');
  const history = [];
  const placed = [];
  let row = 0;

  function extent(entry) {
    const match = entry.craft === 'knit' && entry.name.match(/^\[(\d+)코(?:\s+(\d+)단)?\]/);
    return match ? { width: Number(match[1]), height: Number(match[2] || 1) } : { width: 1, height: 1 };
  }

  function draw() {
    grid.replaceChildren();
    const height = Math.max(row + 1, ...placed.map(glyph => glyph.row + glyph.height));
    const width = Math.max(1, ...placed.map(glyph => glyph.column + glyph.width));
    grid.style.setProperty('--asset-columns', String(width));
    grid.style.setProperty('--asset-rows', String(height));
    for (const glyph of placed) {
      const image = document.createElement('img');
      image.src = glyph.entry.path;
      image.alt = glyph.entry.name;
      image.title = glyph.entry.name;
      image.className = 'asset-placement';
      image.style.gridRow = (height - glyph.row - glyph.height + 1) + ' / span ' + glyph.height;
      image.style.gridColumn = (glyph.column + 1) + ' / span ' + glyph.width;
      grid.append(image);
    }
    panel.hidden = !placed.length;
    link.hidden = !placed.length;
    addRow.disabled = !placed.some(glyph => glyph.row === row);
    undo.disabled = !history.length;
    status.textContent = (row + 1) + '단에 배치 중 · 기호 ' + placed.length + '개';
  }

  document.addEventListener('insert-reference-glyph', event => {
    const entry = window.ChartAssets?.find(item => item.id === event.detail?.id);
    if (!entry) return;
    const { width, height } = extent(entry);
    let column = Math.max(0, ...placed.filter(glyph => glyph.row === row).map(glyph => glyph.column + glyph.width));
    // 앞선 단에서 위로 이어진 기호의 칸과 겹치는 경우 빈 칸까지 이동
    for (const glyph of [...placed].sort((left, right) => left.column - right.column)) {
      if (glyph.row + glyph.height > row && glyph.column < column + width && glyph.column + glyph.width > column) {
        column = glyph.column + glyph.width;
      }
    }
    placed.push({ entry, row, column, width, height });
    history.push('glyph');
    draw();
    actionStatus.textContent = (row + 1) + '단에 ' + entry.name + ' 기호를 넣었어요.';
  });

  addRow.onclick = () => {
    row++;
    history.push('row');
    draw();
  };
  undo.onclick = () => {
    const removed = history.pop();
    if (removed === 'glyph') placed.pop();
    else if (removed === 'row') row--;
    draw();
  };
})();

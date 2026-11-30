(() => {
  'use strict';

  const library = document.querySelector('#symbol-library');
  if (!library) return;

  const search = library.querySelector('#library-search');
  const filter = library.querySelector('#library-filter');
  const matches = library.querySelector('#library-matches');
  const grid = library.querySelector('#library-grid');
  const actionStatus = library.querySelector('#library-action-status');
  const craftNames = { knit: '대바늘', crochet: '코바늘' };
  const assetDirectory = './private-symbols/';
  const assetRoot = new URL(assetDirectory, document.baseURI).href;
  const assets = new Map();

  function searchText(value) {
    return value.normalize('NFC').toLowerCase().replace(/\s+/gu, '');
  }

  for (const asset of Array.isArray(window.ChartAssets) ? window.ChartAssets : []) {
    if (!asset || !Object.hasOwn(craftNames, asset.craft)) continue;
    const { id, path, name, craft, group } = asset;
    if (![id, path, name, group].every(value => typeof value === 'string' && value.trim()) || assets.has(id)) continue;
    if (!path.startsWith(assetDirectory) || /[\\?#]|%2f|%5c/i.test(path)) continue;
    if (!new URL(path, document.baseURI).href.startsWith(assetRoot)) continue;
    const keywords = [name, group, id, craftNames[craft], craft].map(searchText);
    assets.set(id, { id, name, craft, group, thumbnail: path, keywords });
  }

  if (!search || !filter || !matches || !grid || !actionStatus || !assets.size) {
    library.hidden = true;
    return;
  }
  matches.setAttribute('role', 'status');
  actionStatus.setAttribute('role', 'status');

  function element(tag, className, label) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (label !== undefined) node.textContent = label;
    return node;
  }

  function tile(asset) {
    const item = element('li');
    const button = element('button', 'library-symbol');
    button.type = 'button';
    button.dataset.symbolId = asset.id;
    button.setAttribute('aria-label', asset.name + ' 기호 배치하기');

    const thumbnail = element('span', 'library-thumbnail');
    const image = element('img');
    image.alt = '';
    image.width = 72;
    image.height = 40;
    image.loading = 'lazy';
    image.decoding = 'async';
    image.src = asset.thumbnail;
    thumbnail.append(image);

    button.append(thumbnail, element('span', 'library-symbol-name', asset.name));
    item.append(button);
    return item;
  }

  function render() {
    const terms = search.value.trim().split(/\s+/u).filter(Boolean).map(searchText);
    const grouped = new Map(Object.keys(craftNames).map(craft => [craft, new Map()]));
    let found = 0;
    for (const asset of assets.values()) {
      if (filter.value && filter.value !== 'all' && filter.value !== asset.craft) continue;
      if (!terms.every(term => asset.keywords.some(keyword => keyword.includes(term)))) continue;
      const groups = grouped.get(asset.craft);
      if (!groups.has(asset.group)) groups.set(asset.group, []);
      groups.get(asset.group).push(asset);
      found += 1;
    }

    const content = document.createDocumentFragment();
    for (const [craft, groups] of grouped) {
      if (!groups.size) continue;
      const section = element('section', 'library-craft');
      section.append(element('h3', 'library-craft-title', craftNames[craft]));
      for (const [group, items] of groups) {
        const list = element('ul', 'library-symbols');
        for (const asset of items) list.append(tile(asset));
        section.append(element('h4', 'library-group-title', group), list);
      }
      content.append(section);
    }

    grid.replaceChildren(content);
    matches.textContent = found ? '기호 ' + found.toLocaleString('ko-KR') + '개' : '검색 결과가 없어요.';
    grid.scrollTop = 0;
  }

  search.addEventListener('input', render);
  filter.addEventListener('change', render);
  grid.addEventListener('click', event => {
    const button = event.target.closest('button[data-symbol-id]');
    const asset = button && assets.get(button.dataset.symbolId);
    if (!asset) return;
    actionStatus.classList.remove('error');
    actionStatus.textContent = asset.name + ' 기호를 선택했어요.';
    document.dispatchEvent(new CustomEvent('insert-reference-glyph', { detail: { id: asset.id } }));
  });

  library.hidden = false;
  render();
})();

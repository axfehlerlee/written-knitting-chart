(() => {
  'use strict';

  const landmarks = {
    'document-cast-on': ['＋', '코 잡기'],
    'document-bind-off': ['×', '코막음'],
    'document-hold': ['○', '코를 보류함'],
    'document-pick-up': ['◇', '코 줍기'],
  };
  const faces = { RS: '겉면 ←', WS: '안면 →', RND: '←' };
  const maxRowsPerView = 80;

  function node(tag, text, className) {
    const element = document.createElement(tag);
    if (text) element.textContent = text;
    if (className) element.className = className;
    return element;
  }

  function button(text, callback) {
    const control = node('button', text);
    control.type = 'button';
    control.addEventListener('click', callback);
    return control;
  }

  function faceAt(repeat, index) {
    if (repeat.mode === 'round') return 'RND';
    if (index % 2 === 0) return repeat.startFace;
    return repeat.startFace === 'RS' ? 'WS' : 'RS';
  }

  function rowName(row) {
    const unit = row.face === 'RND' ? '라운드' : '단';
    const number = row.sample ? '반복 예시' : row.local > 0 ? row.local + unit : '';
    const label = number && row.label === '단' ? '' : row.label;
    return [number, label, faces[row.face], row.provisional ? '해석 확인' : ''].filter(Boolean).join(' · ');
  }

  function repeatRow(repeat, index, isSample) {
    const templates = repeat.templateRows ?? [];
    const template = templates.length ? templates[index % templates.length] : null;
    return {
      ...template,
      local: repeat.prefixRows + index + 1,
      face: template?.face ?? faceAt(repeat, index),
      pages: template?.pages ?? [repeat.page],
      before: template?.before ?? repeat.stitches,
      after: template?.after ?? repeat.stitches,
      cells: template?.cells ?? Array(repeat.stitches).fill('knit'),
      colors: template?.colors ?? (repeat.yarn ? Array(repeat.stitches).fill(repeat.yarn) : undefined),
      sample: isSample,
      ...(repeat.previewOnly && {provisional:true}),
    };
  }

  function patternRows(section, count) {
    const { rows, repeat } = section;
    if (!repeat) return { length: rows.length, width: Math.max(0, ...rows.map(row => row.cells.length)), at: index => rows[index] };

    const sampleLength = repeat.templateRows?.length || (repeat.mode === 'round' ? 1 : 2);
    const repeated = count === undefined ? sampleLength : count - repeat.prefixRows;
    const suffix = repeat.suffixRows || [];
    return {
      length: rows.length + repeated + suffix.length,
      width: Math.max(repeat.stitches, ...rows.map(row => row.cells.length), ...suffix.map(row => row.cells.length),
        ...(repeat.templateRows ?? []).map(row => row.cells.length)),
      at(index) {
        if (index < rows.length) return rows[index];
        const offset = index - rows.length;
        if (offset < repeated) return repeatRow(repeat, offset, count === undefined);
        return suffix[offset - repeated];
      },
    };
  }

  function stitchDetails(code) {
    const crossing = window.WrittenCable?.parse(code);
    if (crossing) return [crossing.symbol, crossing.label];
    return landmarks[code] ?? window.StitchSymbols[code]
      ?? window.WrittenSpecial?.symbols?.[code] ?? window.WrittenStripes?.symbols?.[code]
      ?? window.WrittenFit?.symbols?.[code] ?? [code, code];
  }

  function applyStitchImage(cell, code, images) {
    if (!images.has(code)) {
      const entry = window.ReferenceGlyphs?.lookup(code, window.ChartAssets);
      images.set(code, entry?.path ?? null);
    }
    const path = images.get(code);
    if (path) {
      cell.classList.add('document-image-mark');
      cell.style.setProperty('--document-mark', 'url(' + JSON.stringify(path) + ')');
    }
  }

  function stitchCell(row, index, images, palette, span) {
    const code = row.cells[index];
    if (!code) {
      const cell = node('td', '', 'unworked');
      cell.setAttribute('aria-label', '뜨지 않는 위치');
      if (span > 1) cell.colSpan = span;
      return cell;
    }
    const [mark, meaning] = stitchDetails(code);
    const yarn = row.colors?.[index];
    const cell = node('td', mark, code.startsWith('slip') ? '' : palette.get(yarn));
    cell.dataset.stitch = code;
    if (yarn) cell.dataset.yarn = yarn;
    if (span > 1) {
      cell.colSpan = span;
      cell.style.minWidth = span * 22 + 'px';
    }
    let description = meaning + (yarn ? ' · 실 ' + yarn : '');
    if (row.markers?.includes(index + span)) {
      cell.classList.add('marker-after');
      description += ' · 다음 코 앞 마커';
    }
    if (row.markedStitches?.includes(index)) {
      cell.classList.add('document-marked-stitch');
      description += ' · 표시한 코';
    }
    if (row.short?.turnAt === index) {
      cell.classList.add('turn-at');
      description += ' · 이 코에서 되돌림';
    }
    cell.title = description;
    cell.setAttribute('aria-label', description);
    applyStitchImage(cell, code, images);
    return cell;
  }

  function chartRow(row, width, images, goToPage, palette) {
    const tr = node('tr');
    if (row.local > 0 && !row.sample) tr.dataset.row = row.local;
    if (row.sample) tr.classList.add('document-sample-row');
    if (row.provisional) tr.classList.add('document-provisional-row');
    const heading = node('th');
    heading.scope = 'row';
    const name = rowName(row);
    const page = row.pages?.[0];
    if (goToPage && page) {
      const sourceLink = button(name, () => goToPage(page));
      sourceLink.className = 'row-link';
      sourceLink.title = '원문 ' + page + '쪽';
      sourceLink.setAttribute('aria-label', name + ', 원문 ' + page + '쪽 보기');
      heading.append(sourceLink);
    } else heading.append(name);

    const yarns = [...new Set((row.colors ?? []).filter(Boolean))];
    const count = row.short ? row.short.worked + ' / ' + row.before + '코'
      : row.before === row.after ? row.after + '코' : row.before + ' → ' + row.after + '코';
    heading.append(node('small', count + (yarns.length ? ' · 실 ' + yarns.join(' / ') : '')));
    tr.append(heading);
    for (let column = 0; column < width; column++) {
      const span = row.spans?.[column] ?? 1;
      if (span) tr.append(stitchCell(row, column, images, palette, span));
    }
    return tr;
  }

  function appendLegend(container, codes, yarns, images, palette) {
    const legend = node('div', '', 'legend document-legend');
    for (const [yarn, style] of palette) {
      if (yarns.has(yarn)) legend.append(node('span', '실 ' + yarn, 'document-yarn ' + style));
    }
    for (const code of codes) {
      const [mark, meaning] = stitchDetails(code);
      const item = node('span', '', 'document-legend-item');
      const symbol = node('span', mark, 'document-legend-mark');
      symbol.setAttribute('aria-hidden', 'true');
      applyStitchImage(symbol, code, images);
      item.append(symbol, meaning);
      legend.append(item);
    }
    container.append(legend);
  }

  function renderTable(container, section, count, goToPage, palette) {
    const rows = patternRows(section, count);
    if (!rows.length) return;
    const rowsPerView = Math.min(maxRowsPerView, Math.max(1, Math.floor(12800 / Math.max(rows.width, 1))));
    const scroll = node('div', '', 'scroll document-scroll');
    scroll.tabIndex = 0;
    scroll.setAttribute('role', 'region');
    scroll.setAttribute('aria-label', section.title + ' 차트 스크롤');
    const table = node('table', '', 'document-chart');
    table.setAttribute('aria-label', section.title + ' 단별 도식. 아래에서 위로 읽습니다.');
    scroll.append(table);
    const legend = node('div');
    let step = 0;

    function showRows() {
      const first = step * rowsPerView;
      const last = Math.min(rows.length, first + rowsPerView);
      const body = node('tbody');
      const images = new Map();
      const codes = new Set();
      const yarns = new Set();
      for (let index = last - 1; index >= first; index--) {
        const row = rows.at(index);
        for (const code of row.cells) if (code) codes.add(code);
        for (const color of row.colors ?? []) if (color) yarns.add(color);
        body.append(chartRow(row, rows.width, images, goToPage, palette));
      }
      table.replaceChildren(body);
      legend.replaceChildren();
      appendLegend(legend, codes, yarns, images, palette);
      if (range) {
        range.textContent = (first + 1) + '–' + last + '번째 줄 / ' + rows.length;
        earlier.disabled = first === 0;
        later.disabled = last === rows.length;
      }
      scroll.scrollTop = scroll.scrollHeight;
    }

    container.append(node('p', '아래에서 위로 읽어요. 가로로 밀면 이어지는 코를 볼 수 있어요.', 'document-read-hint'));
    let range, earlier, later;
    if (rows.length > rowsPerView) {
      const navigation = node('div', '', 'document-row-navigation');
      range = node('span');
      earlier = button('앞 단 보기', () => { step--; showRows(); });
      later = button('이어지는 단 보기', () => { step++; showRows(); });
      navigation.append(earlier, range, later);
      container.append(navigation);
    }
    container.append(scroll, legend);
    showRows();
  }

  function minimumRepeat(repeat) {
    if (repeat.prefixRows) return repeat.prefixRows;
    return repeat.endFace && repeat.startFace !== repeat.endFace ? 2 : 1;
  }

  function measuredControl(repeat, count, update) {
    if (repeat.previewOnly && !repeat.reviewLabel) {
      return node('p', repeat.lengthLabel + ' 구간 · 원문 해석을 확인할 반복 예시', 'document-measured');
    }
    const unit = repeat.mode === 'round' ? '라운드' : '단';
    const form = node('form', '', 'document-measured');
    form.noValidate = true;
    const caption = node('p', repeat.lengthLabel + '까지 뜨는 구간');
    const label = node('label', repeat.countLabel ?? ('실제로 뜬 ' + unit + ' 수' + (repeat.prefixRows ? ' (준비 단 포함)' : '')));
    label.htmlFor = 'document-measured-count';
    const field = node('input');
    field.id = 'document-measured-count';
    field.type = 'number';
    field.min = minimumRepeat(repeat);
    field.max = 5000;
    field.step = 1;
    field.inputMode = 'numeric';
    field.value = count ?? '';
    field.setAttribute('aria-describedby', 'document-measured-status');
    const apply = node('button', repeat.reviewLabel || '차트에 적용');
    apply.type = 'submit';
    const controls = node('div', '', 'document-measured-input');
    controls.append(label, field, apply);
    const status = node('p');
    status.id = 'document-measured-status';
    status.setAttribute('role', 'status');

    function showStatus(value) {
      status.classList.remove('document-error');
      field.removeAttribute('aria-invalid');
      if (repeat.previewOnly) {
        status.textContent = value === undefined
          ? '원문에서 검토가 필요한 해석으로 반복 예시를 표시합니다. 단수를 입력하면 같은 해석으로 펼칩니다.'
          : value + unit + ' 중 반복에 적용한 해석에 확인 표시가 붙습니다.';
        return;
      }
      status.textContent = value === undefined
        ? '원문에는 길이만 적혀 있어 반복 예시가 표시됩니다. 뜨고 난 뒤 ' + unit + ' 수를 입력하세요.'
        : value + unit + '을 표시합니다. 값을 지운 뒤 적용하면 반복 예시로 돌아갑니다.';
    }

    form.addEventListener('submit', event => {
      event.preventDefault();
      const value = field.valueAsNumber;
      const isEmpty = field.value === '' && !field.validity.badInput;
      let error = '';
      if (!isEmpty && (!Number.isSafeInteger(value) || value < Number(field.min))) {
        error = field.min + ' 이상의 정수를 입력하세요.';
      } else if (!isEmpty && value > Number(field.max)) {
        error = field.max + ' 이하로 입력하세요.';
      } else if (!isEmpty && repeat.cycleLength && (value - repeat.prefixRows) % repeat.cycleLength !== 0) {
        error = '준비 단을 제외한 반복 분량을 ' + repeat.cycleLength + unit + '씩 입력하세요.';
      } else if (!isEmpty && repeat.endFace && faceAt(repeat, value - repeat.prefixRows - 1) !== repeat.endFace) {
        const side = repeat.endFace === 'WS' ? '안면' : '겉면';
        error = '원문의 마치는 면은 ' + side + '입니다. 마지막 ' + unit + '의 면을 확인해 주세요.';
      }
      if (error) {
        status.classList.add('document-error');
        field.setAttribute('aria-invalid', 'true');
        status.textContent = error;
        return;
      }
      const nextCount = isEmpty ? undefined : value;
      showStatus(nextCount);
      update(nextCount);
    });

    showStatus(count);
    form.append(caption, controls, status);
    return form;
  }

  function yarnPalette(sections) {
    const yarns = new Set();
    for (const section of sections) {
      if (section.repeat?.yarn) yarns.add(section.repeat.yarn);
      for (const row of [...section.rows, ...(section.repeat?.templateRows ?? []), ...(section.repeat?.suffixRows ?? [])]) {
        for (const yarn of row.colors ?? []) if (yarn) yarns.add(yarn);
      }
    }
    return new Map([...yarns].sort((left, right) => left.localeCompare(right, undefined, {numeric:true}))
      .map((yarn,index) => [yarn,'yarn-'+index%8]));
  }

  function validLinkedValue(setting, value) {
    return Number.isSafeInteger(value) && value >= setting.min && value <= setting.max &&
      (value - setting.min) % setting.step === 0;
  }

  function linkedMeasurementControl(setting, value, update, goToPage) {
    const form = node('form', '', 'document-measured');
    form.noValidate = true;
    const controls = node('div', '', 'document-measured-input');
    const label = node('label', setting.label);
    label.htmlFor = 'document-linked-measurement';
    const field = node('input');
    field.id = label.htmlFor;
    field.type = 'number';
    field.inputMode = 'numeric';
    field.min = setting.min;
    field.max = setting.max;
    field.step = setting.step;
    field.value = value ?? '';
    field.setAttribute('aria-describedby','document-linked-hint document-linked-status');
    const submit = node('button','연결된 차트에 적용');
    submit.type = 'submit';
    controls.append(label,field,submit);
    if (goToPage && setting.page) controls.append(button('원문 '+setting.page+'쪽',()=>goToPage(setting.page)));
    const hint = node('p',setting.hint);
    hint.id = 'document-linked-hint';
    const range = '입력할 수 있는 단은 '+setting.min+'–'+setting.max+'단이에요.';
    const status = node('p',value === undefined ? range : value+'단을 적용했어요. 입력을 지우고 적용하면 위치 확인 상태로 돌아가요.');
    status.id = 'document-linked-status';
    status.setAttribute('role','status');
    form.addEventListener('submit',event=>{
      event.preventDefault();
      const next = field.value === '' && !field.validity.badInput ? undefined : field.valueAsNumber;
      if (next !== undefined && !validLinkedValue(setting,next)) {
        field.setAttribute('aria-invalid','true');
        status.classList.add('document-error');
        status.textContent = range+(setting.step > 1 ? ' '+setting.min+'부터 '+setting.step+'단 간격이에요.' : '');
        return;
      }
      update(next);
    });
    form.append(hint,controls,status);
    return form;
  }

  function create({ chart, statusLine, sourcePage }) {
    const counts = new Map();
    const measurements = new Map();
    let activeKey = '';

    function render(initial, { linkSource, follow }, focusMeasurement = false) {
      const setting = initial.linkedMeasurement;
      const settingKey = setting && initial.title+'\n'+initial.size+'\n'+setting.key;
      const selected = measurements.get(settingKey);
      const actual = setting && validLinkedValue(setting,selected) ? selected : undefined;
      const data = actual === undefined ? initial : {...initial,...setting.apply(actual)};
      const palette = yarnPalette(data.sections);
      const view = node('div', '', 'document-view');
      const measurementForm = setting && linkedMeasurementControl(setting,actual,value=>{
        if (value === undefined) measurements.delete(settingKey);
        else measurements.set(settingKey,value);
        chart.replaceChildren();
        render(initial,{linkSource,follow:false},true);
      },linkSource ? sourcePage : null);
      const navigation = node('div', '', 'document-navigation');
      const sectionName = node('label', '작업 구간');
      sectionName.htmlFor = 'document-section';
      const select = node('select');
      select.id = 'document-section';
      for (const [index, section] of data.sections.entries()) {
        const review = section.issues?.length ? ' · 원문 확인' : '';
        select.add(new Option((index + 1) + '. ' + section.title + review, section.key));
      }
      if (data.sections.some(section => section.key === activeKey)) select.value = activeKey;
      select.addEventListener('change', () => showSection(linkSource));
      const previous = button('이전', () => step(-1));
      const next = button('다음', () => step(1));
      previous.setAttribute('aria-label', '이전 작업 구간');
      next.setAttribute('aria-label', '다음 작업 구간');
      navigation.append(sectionName, select, previous, next);
      const panel = node('section', '', 'document-section-panel');
      panel.setAttribute('aria-labelledby', 'document-section-title');
      if (measurementForm) view.append(measurementForm);
      view.append(navigation, panel);
      chart.append(view);
      const reviewCount = data.sections.filter(section => section.issues?.length).length;
      const coverage = reviewCount ? ' · 확인 필요 ' + reviewCount + '구간'
        : data.complete === false ? ' · 원문과 범위 대조 필요' : ' · 전체 작업 순서';
      statusLine.textContent = data.title + ' · ' + data.size + ' · ' + data.sections.length + '구간 · 변환한 고정 단 ' + data.fixedRows + '단' + coverage;

      function step(direction) {
        select.selectedIndex += direction;
        showSection(linkSource);
      }

      function showSection(moveToSource) {
        const index = select.selectedIndex;
        const section = data.sections[index];
        activeKey = section.key;
        previous.disabled = index === 0;
        next.disabled = index === data.sections.length - 1;
        const title = node('h3', section.title);
        title.id = 'document-section-title';
        const header = node('div', '', 'document-section-header');
        header.append(title);
        if (linkSource) {
          for (const page of section.pages) header.append(button('원문 ' + page + '쪽', () => sourcePage(page)));
        }
        const notes = node('ul', '', 'document-notes');
        for (const note of section.notes) notes.append(node('li', note));
        panel.replaceChildren(header);
        if (notes.childElementCount) panel.append(notes);
        if (section.issues?.length) {
          const problems = node('details', '', 'document-issues');
          problems.open = true;
          problems.append(node('summary', '원문 확인 ' + section.issues.length + '건'));
          const list = node('ul');
          for (const {page,message} of section.issues) {
            const item = node('li', message);
            if (linkSource && page) item.append(' ', button(page + '쪽 원문', () => sourcePage(page)));
            list.append(item);
          }
          problems.append(list);
          panel.append(problems);
        }

        const countKey = data.size + '\n' + section.key;
        const diagram = node('div', '', 'document-diagram');
        const draw = count => {
          diagram.replaceChildren();
          if (section.rows.length || section.repeat) {
            renderTable(diagram, section, count, linkSource ? sourcePage : null, palette);
          }
        };
        let initialCount = section.repeat?.previewOnly && !section.repeat.reviewLabel ? undefined : counts.get(countKey);
        if (section.repeat) {
          if (initialCount < minimumRepeat(section.repeat)) initialCount = undefined;
          panel.append(measuredControl(section.repeat, initialCount, count => {
            if (count === undefined) counts.delete(countKey);
            else counts.set(countKey, count);
            draw(count);
          }));
        }
        panel.append(diagram);
        draw(initialCount);
        const firstPage = section.rows[0]?.pages?.[0] ?? section.repeat?.page ?? section.pages[0];
        if (moveToSource && firstPage) sourcePage(firstPage);
      }

      showSection(linkSource && follow === true);
      if (focusMeasurement) measurementForm?.querySelector('input')?.focus();
    }

    return { render, reset: () => { counts.clear(); measurements.clear(); activeKey = ''; } };
  }

  window.WrittenDocumentUI = { create };
})();

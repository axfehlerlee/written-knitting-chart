(() => {
  'use strict';

  const api = window.ModelApi;
  const connect = document.querySelector('#model-connect');
  const provider = document.querySelector('#model-provider');
  const custom = document.querySelector('#model-custom');
  const format = document.querySelector('#model-format');
  const endpoint = document.querySelector('#model-endpoint');
  const key = document.querySelector('#model-key');
  const keyHelp = document.querySelector('#model-key-help');
  const selection = document.querySelector('#model-selection');
  const search = document.querySelector('#model-search');
  const choice = document.querySelector('#model-choice');
  const manual = document.querySelector('#model-manual');
  const model = document.querySelector('#model-id');
  const status = document.querySelector('#model-status');
  const input = document.querySelector('#model-input');
  const result = document.querySelector('#model-result');
  const resultPanel = document.querySelector('#model-result-panel');
  const resultOrigin = document.querySelector('#model-response-origin');
  const load = document.querySelector('#model-load');
  const test = document.querySelector('#model-test');
  const send = document.querySelector('#model-send');
  const cancel = document.querySelector('#model-cancel');
  const preview = document.querySelector('#model-preview');
  const chartStatus = document.querySelector('#status');
  const presets = {
    openai: {format:'chat', keyUrl:'https://platform.openai.com/api-keys'},
    anthropic: {format:'anthropic', keyUrl:'https://platform.claude.com/settings/keys'},
    gemini: {format:'gemini', keyUrl:'https://aistudio.google.com/api-keys'},
  };
  const system = [
    '서술형 대바늘 도안의 단별 지시 정리.',
    '사용자가 준 내용으로만 작업하고 코수, 면, 반복 횟수, 순서, 약어의 의미를 임의로 만들지 말 것.',
    '한 줄에 한 단. 예시 형식 Row 1 (RS): K2, P2 또는 1단 (안면): 안4, 원형이면 Rnd 1: K4.',
    '명확한 반복만 전체 코 순서로 풀고, 근거가 부족한 단이 있으면 답변을 검토 필요로 시작해 필요한 정보만 알려줄 것.',
    '차트로 만들 수 있는 답변은 단별 지시 줄만 출력. 제목, 마크다운, 설명 제외.',
  ].join('\n');

  let request = null;
  let availableModels = [];

  function tell(message, error = false) {
    status.textContent = message;
    status.classList.toggle('error', error);
  }

  function controls(busy) {
    for (const button of [load, test, send]) button.disabled = busy;
    cancel.hidden = !busy;
  }

  function stop(message = '') {
    if (request) request.abort.abort();
    request = null;
    controls(false);
    tell(message);
  }

  function renderModelChoices() {
    const filter = search.value.trim().toLowerCase();
    const active = model.value.trim();
    const matches = availableModels.filter(id => id.toLowerCase().includes(filter));
    const displayed = active && !matches.includes(active) ? [active, ...matches] : matches;
    choice.replaceChildren(new Option(matches.length ? '모델을 고르세요' : '검색 결과가 없어요', ''),
      ...displayed.map(id=>new Option(id,id)));
    choice.value = active;
    choice.disabled = !displayed.length;
    selection.hidden = !availableModels.length;
  }

  function clearModels() {
    availableModels = [];
    search.value = '';
    model.value = '';
    renderModelChoices();
  }

  function clearConnection() {
    stop();
    key.value = '';
    clearModels();
  }

  function configureProvider() {
    const preset = presets[provider.value];
    custom.hidden = Boolean(preset);
    endpoint.value = '';
    keyHelp.hidden = !preset;
    if (preset) keyHelp.href = preset.keyUrl;
    else keyHelp.removeAttribute('href');
    clearConnection();
  }

  function focusModel() {
    if (!selection.hidden && !choice.disabled) {
      choice.focus();
    } else {
      manual.open = true;
      model.focus();
    }
  }

  async function run(message, operation) {
    if (request) return;
    const abort = new AbortController();
    const current = {abort};
    request = current;
    const timer = setTimeout(() => {
      if (request === current) stop('응답 시간이 길어 연결을 중단했어요. 다시 시도해 주세요.');
    }, 45000);
    controls(true);
    tell(message);
    try {
      const preset = presets[provider.value];
      if (!preset && !endpoint.value.trim()) {
        endpoint.focus();
        throw Error('직접 연결할 API 주소를 입력해 주세요.');
      }
      if (preset && !key.value.trim()) {
        key.focus();
        throw Error('선택한 서비스의 API 키를 입력해 주세요.');
      }
      const connection = api.connection({
        provider: preset?.format || format.value,
        baseURL: preset ? api.providers[preset.format].baseURL : endpoint.value,
        apiKey: key.value,
      });
      const display = await operation(connection, abort.signal);
      if (request === current) display();
    } catch (error) {
      if (request === current) tell(error.message, true);
    } finally {
      clearTimeout(timer);
      if (request === current) {
        request = null;
        controls(false);
      }
    }
  }

  for (const [id, entry] of Object.entries(api.providers)) format.append(new Option(entry.label,id));
  configureProvider();
  provider.addEventListener('change',configureProvider);
  format.addEventListener('change',clearConnection);
  endpoint.addEventListener('input',clearConnection);
  key.addEventListener('input',()=>{
    stop();
    clearModels();
  });
  search.addEventListener('input',renderModelChoices);
  choice.addEventListener('change',()=>{
    stop();
    model.value = choice.value;
    renderModelChoices();
  });
  model.addEventListener('input',()=>{
    stop();
    renderModelChoices();
  });
  input.addEventListener('input',()=>{
    if (request) stop();
  });
  cancel.addEventListener('click',()=>stop('요청을 취소했어요.'));

  connect.addEventListener('submit', event=>{
    event.preventDefault();
    run('모델 목록을 불러오는 중…', async (connection, signal)=>{
      const models = await api.listModels(connection,{signal});
      return ()=>{
        availableModels = models.sort((a,b)=>a.localeCompare(b, undefined, {numeric:true}));
        search.value = '';
        if (models.length === 1 && !model.value.trim()) model.value = models[0];
        renderModelChoices();
        if (models.length === 1 && model.value === models[0]) tell('모델 한 개를 불러와 선택했어요.');
        else tell(models.length ? models.length+'개 모델을 불러왔어요. 사용할 모델을 고르세요.'
          : '목록이 비어 있어요. 사용할 모델 ID를 직접 입력할 수 있습니다.');
        focusModel();
      };
    });
  });

  test.addEventListener('click',()=>{
    if(!model.value.trim()){
      tell('연결을 확인할 모델을 선택해 주세요.',true);
      focusModel();
      return;
    }
    run('선택한 모델에 연결하는 중…',async (connection, signal)=>{
      await api.send(connection,{model:model.value.trim(),prompt:'Reply with the word OK.',signal});
      return ()=>tell('선택한 모델에서 답변을 받았어요.');
    });
  });

  send.addEventListener('click',()=>{
    const prompt = input.value.trim();
    if(!prompt){
      tell('모델에 보낼 텍스트를 입력해 주세요.',true);
      input.focus();
      return;
    }
    if(!model.value.trim()){
      tell('사용할 모델을 선택해 주세요.',true);
      focusModel();
      return;
    }
    run('모델이 단별 지시를 정리하는 중…',async (connection, signal)=>{
      const modelName = model.value.trim();
      const answer = await api.send(connection,{model:modelName,prompt,system,signal});
      return ()=>{
        resultOrigin.textContent = '응답한 모델 '+modelName;
        const fence = /^```(?:text)?\s*\n([\s\S]*?)\n```$/i;
        result.value = answer.trim().replace(fence,'$1');
        resultPanel.hidden = false;
        tell('답변을 받았어요. 원문과 대조해 주세요.');
        result.focus();
      };
    });
  });

  preview.addEventListener('click',()=>{
    const text = result.value.trim();
    if(!text || /^(?:검토 필요|needs review)/i.test(text)){
      tell('답변에서 검토할 내용을 확인하고 단별 지시를 완성해 주세요.',true);
      return;
    }
    document.dispatchEvent(new CustomEvent('model-preview',{detail:{text}}));
    chartStatus.focus();
  });
})();

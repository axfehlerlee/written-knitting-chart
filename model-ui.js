(() => {
  'use strict';

  const api = window.ModelApi;
  const provider = document.querySelector('#model-provider');
  const endpoint = document.querySelector('#model-endpoint');
  const key = document.querySelector('#model-key');
  const model = document.querySelector('#model-id');
  const options = document.querySelector('#model-list');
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
  const system = [
    '서술형 대바늘 도안의 단별 지시 정리.',
    '사용자가 준 내용으로만 작업하고 코수, 면, 반복 횟수, 순서, 약어의 의미를 임의로 만들지 말 것.',
    '한 줄에 한 단. 예시 형식 Row 1 (RS): K2, P2 또는 1단 (안면): 안4, 원형이면 Rnd 1: K4.',
    '명확한 반복만 전체 코 순서로 풀고, 근거가 부족한 단이 있으면 답변을 검토 필요로 시작해 필요한 정보만 알려줄 것.',
    '차트로 만들 수 있는 답변은 단별 지시 줄만 출력. 제목, 마크다운, 설명 제외.',
  ].join('\n');

  let request = null;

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

  function configureProvider() {
    stop();
    endpoint.value = api.providers[provider.value].baseURL;
    key.value = '';
    model.value = '';
    options.replaceChildren();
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
      const connection = api.connection({provider:provider.value,baseURL:endpoint.value,apiKey:key.value});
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

  for (const [id, entry] of Object.entries(api.providers)) provider.append(new Option(entry.label,id));
  configureProvider();
  provider.addEventListener('change',configureProvider);
  endpoint.addEventListener('input',()=>{
    stop();
    key.value = '';
    model.value = '';
    options.replaceChildren();
  });
  key.addEventListener('input',()=>{
    stop();
    options.replaceChildren();
  });
  model.addEventListener('input',()=>stop());
  input.addEventListener('input',()=>{
    if (request) stop();
  });
  cancel.addEventListener('click',()=>stop('요청을 취소했어요.'));

  load.addEventListener('click',()=>run('모델 목록을 불러오는 중…',async (connection, signal)=>{
    const models = await api.listModels(connection,{signal});
    return ()=>{
      options.replaceChildren(...models.map(id=>new Option(id)));
      if (models.length === 1 && !model.value) model.value = models[0];
      tell(models.length ? models.length+'개 모델을 불러왔어요. 목록에서 고르거나 모델 ID를 입력하세요.'
        : '목록이 비어 있어요. 사용하려는 모델 ID를 직접 입력할 수 있습니다.');
      model.focus();
    };
  }));

  test.addEventListener('click',()=>{
    if(!model.value.trim()){
      tell('연결을 확인할 모델을 선택해 주세요.',true);
      model.focus();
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
      model.focus();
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

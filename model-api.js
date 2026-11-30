(() => {
  'use strict';

  const openAI = 'https://api.openai.com/v1';
  const providers = Object.freeze({
    chat: Object.freeze({ label: 'OpenAI 호환 · Chat Completions', baseURL: openAI, requiresKey: true }),
    responses: Object.freeze({ label: 'OpenAI 호환 · Responses', baseURL: openAI, requiresKey: true }),
    anthropic: Object.freeze({ label: 'Anthropic · Messages', baseURL: 'https://api.anthropic.com/v1', requiresKey: true }),
    gemini: Object.freeze({ label: 'Google Gemini · GenerateContent', baseURL: 'https://generativelanguage.googleapis.com/v1beta', requiresKey: true }),
  });
  const keys = new WeakMap();
  const asArray = value => Array.isArray(value) ? value : [];
  const validModel = model => typeof model === 'string' && model.length > 0 && model.length <= 256 &&
    model.trim() === model && !/[\u0000-\u001f\u007f]/.test(model);
  const geminiName = name => typeof name === 'string' ? name.replace(/^models\//, '') : '';
  const isGeminiModel = name => /^[A-Za-z0-9][A-Za-z0-9._-]{0,255}$/.test(name);

  function connection({ provider, baseURL = '', apiKey = '' } = {}) {
    if (!Object.hasOwn(providers, provider)) throw Error('API 제공 형식을 선택해 주세요.');
    if (typeof baseURL !== 'string') throw Error('API 기본 주소를 확인해 주세요.');
    const address = baseURL.trim() || providers[provider].baseURL;
    const authority = address.match(/^https?:\/\/([^/?#]+)/i)?.[1];
    let url;
    try { url = new URL(address); } catch { throw Error('API 기본 주소를 확인해 주세요.'); }
    const local = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
    if (!authority || authority.includes('@') || /[\\?#\u0000-\u0020\u007f]/.test(address) ||
        url.username || url.password || (url.protocol !== 'https:' && !(local && url.protocol === 'http:'))) {
      throw Error('HTTPS 기본 주소 또는 내 컴퓨터의 HTTP 주소를 사용해 주세요. 로그인 정보나 쿼리는 주소에서 빼 주세요.');
    }
    if (typeof apiKey !== 'string') throw Error('API 키 형식을 확인해 주세요.');
    const key = apiKey.trim();
    if (key && (key.length > 4096 || !/^[\x21-\x7e]+$/.test(key))) throw Error('API 키 형식을 확인해 주세요.');
    if (!key && (provider === 'anthropic' || provider === 'gemini' || url.hostname === 'api.openai.com')) {
      throw Error('이 API에 사용할 키를 입력해 주세요.');
    }
    const handle = Object.freeze({ provider, baseURL: url.href.replace(/\/+$/, '') });
    keys.set(handle, key);
    return handle;
  }

  function checkConnection(handle) {
    if (!keys.has(handle)) throw Error('API 연결 설정을 확인해 주세요.');
  }

  function httpError(status) {
    if (status === 400 || status === 422) return 'API가 요청을 처리할 수 없어요. 제공 형식과 모델을 확인해 주세요.';
    if (status === 401 || status === 403) return 'API 접근이 거절됐어요. 키와 모델 사용 권한을 확인해 주세요.';
    if (status === 404 || status === 405) return 'API 경로를 찾지 못했어요. 기본 주소와 제공 형식 또는 모델을 확인해 주세요.';
    if (status === 429) return 'API 사용 한도에 도달했어요. 제공 서비스의 사용량을 확인해 주세요.';
    if (status >= 500) return 'API 서비스에서 오류가 발생했어요.';
    return 'API 요청을 완료하지 못했어요.';
  }

  async function request(handle, url, { body, fetch: fetchRequest = globalThis.fetch, signal } = {}) {
    const { provider } = handle;
    const key = keys.get(handle);
    const headers = { accept: 'application/json' };
    const hasBody = body !== undefined;
    if (hasBody) headers['content-type'] = 'application/json';
    if (provider === 'anthropic') {
      headers['x-api-key'] = key;
      headers['anthropic-version'] = '2023-06-01';
      headers['anthropic-dangerous-direct-browser-access'] = 'true';
    } else if (provider === 'gemini') {
      headers['x-goog-api-key'] = key;
    } else if (key) {
      headers.authorization = 'Bearer ' + key;
    }
    const cancelled = 'API 요청을 취소했어요.';
    if (signal?.aborted) throw Error(cancelled);
    let response;
    try {
      response = await fetchRequest(url, {
        method: hasBody ? 'POST' : 'GET', headers, body: hasBody ? JSON.stringify(body) : undefined,
        mode: 'cors', redirect: 'error', credentials: 'omit', cache: 'no-store', referrer: '', referrerPolicy: 'no-referrer', signal,
      });
    } catch {
      throw Error(signal?.aborted ? cancelled : 'API에 연결하지 못했어요. 기본 주소와 브라우저 연결 허용 설정을 확인해 주세요.');
    }
    if (signal?.aborted) throw Error(cancelled);
    if (response?.redirected) throw Error('API 기본 주소가 다른 주소로 연결돼요. 최종 기본 주소를 직접 입력해 주세요.');
    if (!response?.ok) throw Error(httpError(response?.status));
    try { return await response.json(); }
    catch { throw Error(signal?.aborted ? cancelled : 'API 응답을 읽을 수 없어요. 제공 형식을 확인해 주세요.'); }
  }

  async function listModels(handle, { fetch: fetchRequest, signal } = {}) {
    checkConnection(handle);
    const { provider, baseURL } = handle;
    const gemini = provider === 'gemini';
    const models = new Set();
    const seenPages = new Set();
    let pageToken = '';
    for (let page = 0; page < 25; page++) {
      const url = new URL(baseURL + '/models');
      if (pageToken) url.searchParams.set(gemini ? 'pageToken' : 'after_id', pageToken);
      const data = await request(handle, url.href, { fetch: fetchRequest, signal });
      const entries = gemini ? data?.models : data?.data;
      if (!Array.isArray(entries)) throw Error('API의 모델 목록 응답을 읽을 수 없어요.');
      for (const item of entries) {
        if (gemini && Array.isArray(item?.supportedGenerationMethods) &&
            !item.supportedGenerationMethods.includes('generateContent')) continue;
        const id = gemini ? geminiName(item?.name) : item?.id;
        if (gemini ? isGeminiModel(id) : validModel(id)) models.add(id);
      }
      pageToken = gemini ? data.nextPageToken : provider === 'anthropic' && data.has_more === true ? data.last_id : '';
      if (!pageToken) return [...models];
      if (typeof pageToken !== 'string' || pageToken.length > 4096 || seenPages.has(pageToken)) break;
      seenPages.add(pageToken);
    }
    throw Error('API의 모델 목록 페이지를 이어서 읽을 수 없어요.');
  }

  function readTextParts(parts, kind) {
    return asArray(parts).flatMap(part => part?.type === kind && typeof part.text === 'string' ? [part.text] : []);
  }

  async function send(handle, { model, prompt, system = '', fetch: fetchRequest, signal } = {}) {
    checkConnection(handle);
    if (!validModel(model)) throw Error('사용할 모델을 선택하거나 입력해 주세요.');
    if (typeof prompt !== 'string' || !prompt.trim() || typeof system !== 'string') {
      throw Error('모델에 보낼 문장을 확인해 주세요.');
    }
    const { provider, baseURL } = handle;
    const post = (path, body) => request(handle, baseURL + path, { body, fetch: fetchRequest, signal });
    const user = { role: 'user', content: prompt };
    let answer;
    if (provider === 'chat') {
      const messages = system ? [{ role: 'system', content: system }, user] : [user];
      const data = await post('/chat/completions', { model, messages });
      const message = asArray(data?.choices)[0]?.message;
      answer = typeof message?.content === 'string' ? message.content : readTextParts(message?.content, 'text').join('');
      if (!answer && typeof message?.refusal === 'string') answer = message.refusal;
    } else if (provider === 'responses') {
      const data = await post('/responses', { model, input: prompt, ...(system && { instructions: system }), store: false });
      answer = typeof data?.output_text === 'string' ? data.output_text : asArray(data?.output)
        .filter(item => item?.type === 'message').flatMap(item => readTextParts(item.content, 'output_text')).join('');
    } else if (provider === 'anthropic') {
      const data = await post('/messages', { model, messages: [user], ...(system && { system }), max_tokens: 4096 });
      answer = readTextParts(data?.content, 'text').join('');
    } else {
      const name = geminiName(model);
      if (!isGeminiModel(name)) throw Error('Gemini 모델 이름을 확인해 주세요.');
      const contents = [{ role: 'user', parts: [{ text: prompt }] }];
      const systemInstruction = system ? { parts: [{ text: system }] } : undefined;
      const data = await post('/models/' + name + ':generateContent', { contents, systemInstruction });
      const content = asArray(data?.candidates)[0]?.content;
      answer = asArray(content?.parts).filter(part => !part?.thought && typeof part?.text === 'string')
        .map(part => part.text).join('');
    }
    if (!answer?.trim()) throw Error('모델이 표시할 텍스트를 반환하지 않았어요.');
    return answer;
  }

  const api = { providers, connection, listModels, send };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else window.ModelApi = api;
})();

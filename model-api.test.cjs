const test = require('node:test');
const assert = require('node:assert/strict');
const { providers, connection, listModels, send } = require('./model-api.js');

const fakeKey = 'synthetic-test-value';
const prompt = '테스트 질문';
const system = '테스트 도우미';
const json = (data, status = 200) => new Response(JSON.stringify(data), { status });

function mockFetch(...replies) {
  const calls = [];
  return {
    calls,
    fetch: async (url, init) => {
      calls.push({ url, ...init, body: JSON.parse(init.body ?? 'null') });
      return json(replies.shift());
    },
  };
}

test('기본 주소 검증과 키를 숨긴 브라우저 메모리 연결', async () => {
  const local = connection({ provider: 'chat', baseURL: 'http://127.0.0.1:1234/api/v1/' });
  assert.equal(local.baseURL, 'http://127.0.0.1:1234/api/v1');
  assert.equal(connection({ provider: 'responses', baseURL: 'http://localhost:1234/v1' }).baseURL, 'http://localhost:1234/v1');
  const custom = connection({ provider: 'chat', baseURL: 'https://compatible.test/v1' });
  const keyed = connection({ provider: 'anthropic', apiKey: fakeKey });
  assert.equal(keyed.baseURL, providers.anthropic.baseURL);
  assert.ok(Object.isFrozen(keyed));
  assert.ok(!JSON.stringify(keyed).includes(fakeKey));
  assert.throws(() => connection({ provider: 'chat' }), /키를 입력/);
  assert.throws(() => connection({ provider: 'gemini' }), /키를 입력/);
  assert.throws(() => connection({ provider: 'not-real', apiKey: fakeKey }), /제공 형식/);
  for (const baseURL of ['http://example.test', 'https://a:b@example.test', 'https://@example.test',
    'https://example.test?key=123', 'https://example.test#fragment', 'https://bad url/v1', 'file:///tmp/api']) {
    assert.throws(() => connection({ provider: 'chat', baseURL, apiKey: fakeKey }), /기본 주소/);
  }
  assert.throws(() => connection({ provider: 'chat', apiKey: 'bad\r\nkey' }), /키 형식/);
  await assert.rejects(listModels({ ...keyed }), /연결 설정/);
  const mock = mockFetch({ data: [{ id: 'custom-name' }] });
  assert.deepEqual(await listModels(custom, mock), ['custom-name']);
  assert.equal(mock.calls[0].headers.authorization, undefined);
});

test('Chat Completions 형식의 모델 목록과 명시적 텍스트 요청', async () => {
  const handle = connection({ provider: 'chat', apiKey: fakeKey });
  const mock = mockFetch({ data: [{ id: 'family/test' }, { id: 'family/test' }, {}] },
    { choices: [{ message: { content: '응답' } }] });
  assert.deepEqual(await listModels(handle, { ...mock, body: '전송하지 않는 입력' }), ['family/test']);
  assert.equal(await send(handle, { ...mock, model: 'family/test', system, prompt, pdf: new Uint8Array([1]) }), '응답');
  assert.deepEqual(mock.calls.map(call => [call.method, call.url, call.body]), [
    ['GET', 'https://api.openai.com/v1/models', null],
    ['POST', 'https://api.openai.com/v1/chat/completions', {
      model: 'family/test', messages: [{ role: 'system', content: system }, { role: 'user', content: prompt }],
    }],
  ]);
  for (const call of mock.calls) {
    assert.equal(call.headers.authorization, 'Bearer ' + fakeKey);
    assert.equal(call.redirect, 'error');
    assert.equal(call.credentials, 'omit');
    assert.equal(call.cache, 'no-store');
    assert.equal(call.referrer, '');
    assert.equal(call.referrerPolicy, 'no-referrer');
    assert.equal(call.mode, 'cors');
  }
});

test('Responses 호환 형식과 결과 조회 저장 비활성화', async () => {
  const handle = connection({ provider: 'responses', baseURL: 'https://responses.test/v1' });
  const mock = mockFetch({ data: [{ id: 'proof' }] }, { output: [
    { type: 'reasoning', content: [{ type: 'output_text', text: '제외' }] },
    { type: 'message', content: [{ type: 'output_text', text: '한 ' }, { type: 'output_text', text: '줄' }] },
  ] });
  assert.deepEqual(await listModels(handle, mock), ['proof']);
  assert.equal(await send(handle, { ...mock, model: 'proof', prompt, system }), '한 줄');
  assert.equal(mock.calls[0].url, 'https://responses.test/v1/models');
  assert.equal(mock.calls[1].url, 'https://responses.test/v1/responses');
  assert.deepEqual(mock.calls[1].body, { model: 'proof', input: prompt, instructions: system, store: false });
});

test('Anthropic Models 페이지 연결과 Messages 요청', async () => {
  const handle = connection({ provider: 'anthropic', apiKey: fakeKey });
  const mock = mockFetch({ data: [{ id: 'model-one' }], has_more: true, last_id: 'cursor/1' },
    { data: [{ id: 'model-two' }], has_more: false },
    { content: [{ type: 'thinking', thinking: '제외' }, { type: 'text', text: '응답' }] });
  assert.deepEqual(await listModels(handle, mock), ['model-one', 'model-two']);
  assert.equal(await send(handle, { ...mock, model: 'model-one', system, prompt }), '응답');
  assert.equal(mock.calls[0].url, 'https://api.anthropic.com/v1/models');
  assert.equal(mock.calls[1].url, 'https://api.anthropic.com/v1/models?after_id=cursor%2F1');
  assert.equal(mock.calls[2].url, 'https://api.anthropic.com/v1/messages');
  for (const { headers } of mock.calls) {
    assert.equal(headers['x-api-key'], fakeKey);
    assert.equal(headers['anthropic-version'], '2023-06-01');
    assert.equal(headers['anthropic-dangerous-direct-browser-access'], 'true');
  }
  assert.deepEqual(mock.calls[2].body, { model: 'model-one', messages: [{ role: 'user', content: prompt }], system, max_tokens: 4096 });
});

test('Gemini 보호된 키 전달과 텍스트 생성 모델 선택', async () => {
  const handle = connection({ provider: 'gemini', apiKey: fakeKey });
  const mock = mockFetch({ models: [
    { name: 'models/text-test', supportedGenerationMethods: ['generateContent'] },
    { name: 'models/embed-only', supportedGenerationMethods: ['embedContent'] },
  ], nextPageToken: 'next + page' }, { models: [{ name: 'models/text-test-2' }] },
  { candidates: [{ finishReason: 'FINISH_REASON_UNSPECIFIED', content: { parts: [{ text: '제외', thought: true }, { text: '응답' }] } }] });
  assert.deepEqual(await listModels(handle, mock), ['text-test', 'text-test-2']);
  assert.equal(await send(handle, { ...mock, model: 'models/text-test', system, prompt }), '응답');
  assert.equal(mock.calls[0].url, 'https://generativelanguage.googleapis.com/v1beta/models');
  assert.equal(new URL(mock.calls[1].url).searchParams.get('pageToken'), 'next + page');
  assert.equal(mock.calls[2].url, 'https://generativelanguage.googleapis.com/v1beta/models/text-test:generateContent');
  assert.ok(mock.calls.every(call => call.headers['x-goog-api-key'] === fakeKey && !call.url.includes(fakeKey)));
  assert.deepEqual(mock.calls[2].body, {
    contents: [{ role: 'user', parts: [{ text: prompt }] }], systemInstruction: { parts: [{ text: system }] },
  });
  await assert.rejects(send(handle, { ...mock, model: '../bad', prompt }), /모델 이름/);
});

test('출력 한도에 걸린 네 가지 형식의 부분 답변 차단', async () => {
  const partial = 'Row 1 (RS): K4';
  const replies = {
    chat: { choices: [{ finish_reason: 'length', message: { content: partial } }] },
    responses: { status: 'incomplete', incomplete_details: { reason: 'max_output_tokens' }, output_text: partial },
    anthropic: { stop_reason: 'max_tokens', content: [{ type: 'text', text: partial }] },
    gemini: { candidates: [{ finishReason: 'MAX_TOKENS', content: { parts: [{ text: partial }] } }] },
  };
  for (const [provider, reply] of Object.entries(replies)) {
    const handle = connection({ provider, apiKey: fakeKey });
    await assert.rejects(send(handle, { ...mockFetch(reply), model: 'synthetic', prompt }), /답변이 끊겼어요/);
  }
});

test('거절과 완료되지 않은 응답의 본문을 차트에 전달하지 않음', async () => {
  const partial = 'Row 1 (RS): K4';
  const refusals = {
    chat: { choices: [{ finish_reason: 'stop', message: { content: partial, refusal: '거절' } }] },
    responses: { status: 'completed', output: [{ type: 'message', content: [
      { type: 'output_text', text: partial }, { type: 'refusal', refusal: '거절' },
    ] }] },
    anthropic: { stop_reason: 'refusal', content: [{ type: 'text', text: partial }] },
    gemini: { promptFeedback: { blockReason: 'SAFETY' } },
  };
  for (const [provider, reply] of Object.entries(refusals)) {
    const handle = connection({ provider, apiKey: fakeKey });
    await assert.rejects(send(handle, { ...mockFetch(reply), model: 'synthetic', prompt }), /답변을 제공하지 않았어요/);
  }
  const responses = connection({ provider: 'responses', apiKey: fakeKey });
  const interrupted = mockFetch({ status: 'in_progress', output_text: partial }, { status: 'completed', output: [
    { type: 'message', status: 'incomplete', content: [{ type: 'output_text', text: partial }] },
  ] });
  for (let attempt = 0; attempt < 2; attempt++) {
    await assert.rejects(send(responses, { ...interrupted, model: 'synthetic', prompt }), /끝까지 생성하지/);
  }
  const quota = mockFetch({ status: 'failed', error: { code: 'rate_limit_exceeded', message: fakeKey } });
  await assert.rejects(send(responses, { ...quota, model: 'synthetic', prompt }), error =>
    /사용 한도/.test(error.message) && !error.message.includes(fakeKey));
});

test('네트워크·인증·리디렉션 오류의 응답 본문 미노출과 취소 요청', async () => {
  const handle = connection({ provider: 'chat', apiKey: fakeKey });
  const options = { model: 'synthetic', prompt };
  const losesSecrets = (regex) => error => regex.test(error.message) && !error.message.includes(fakeKey);
  await assert.rejects(send(handle, { ...options, fetch: async () => json({ error: fakeKey }, 401) }), losesSecrets(/접근이 거절/));
  await assert.rejects(send(handle, { ...options, fetch: async () => { throw Error(fakeKey); } }), losesSecrets(/연결하지 못했어요/));
  await assert.rejects(send(handle, { ...options, fetch: async () => ({ redirected: true }) }), /최종 기본 주소/);
  await assert.rejects(send(handle, { ...options, fetch: async () => new Response('invalid JSON') }), /응답을 읽을 수/);
  await assert.rejects(send(handle, { ...options, fetch: async () => json({ choices: [] }) }), /텍스트를 반환하지/);
  const controller = new AbortController();
  controller.abort();
  let requested = false;
  const fetch = async () => { requested = true; return json({}); };
  await assert.rejects(send(handle, { ...options, fetch, signal: controller.signal }), /취소했어요/);
  await assert.rejects(send(handle, { ...options, fetch, prompt: new Uint8Array([1]) }), /문장을 확인/);
  assert.equal(requested, false);
});

(() => {
  'use strict';

  const find = id => document.getElementById('account-' + id);
  const open = find('open');
  const dialog = find('dialog');
  const title = find('title');
  const close = find('close');
  const status = find('status');
  const emailNotice = find('email-notice');
  const modeActions = find('mode-actions');
  const modeButtons = [...modeActions.querySelectorAll('[data-account-mode]')];
  const form = find('form');
  const emailWrap = find('email-wrap');
  const email = find('email');
  const passwordWrap = find('password-wrap');
  const password = find('password');
  const submit = find('submit');
  const social = find('social');
  const google = find('google');
  const sessionPanel = find('session');
  const identity = find('identity');
  const logout = find('logout');

  const configuration = window.ChartServices?.auth;
  const scriptBase = new URL('./', document.currentScript?.src || location.href);
  const minimumPasswordLength = 6;
  const modes = {
    login: {title:'로그인', submit:'이메일로 로그인', progress:'로그인하는 중…'},
    signup: {title:'회원가입', submit:'가입 확인 메일 보내기', progress:'회원가입을 신청하는 중…'},
    forgot: {title:'비밀번호 찾기', submit:'재설정 링크 보내기', progress:'재설정 링크를 요청하는 중…'},
    recover: {title:'새 비밀번호 설정', submit:'비밀번호 변경', progress:'비밀번호를 바꾸는 중…'},
  };
  const errorMessages = {
    email_not_confirmed:'가입 확인 메일의 링크를 먼저 열어 주세요.',
    invalid_credentials:'로그인하지 못했어요. 이메일과 비밀번호를 확인해 주세요.',
    weak_password:'더 긴 비밀번호나 여러 종류의 문자를 조합해 다시 시도해 주세요.',
    same_password:'현재 비밀번호와 다른 비밀번호를 입력해 주세요.',
    over_email_send_rate_limit:'메일을 여러 번 요청했어요. 잠시 기다렸다가 다시 시도해 주세요.',
    over_request_rate_limit:'요청이 많아요. 잠시 기다렸다가 다시 시도해 주세요.',
    provider_disabled:'이 로그인 방법은 아직 사용할 수 없어요.',
    otp_expired:'이 링크는 만료됐어요. 새 링크를 요청해 주세요.',
  };

  let providerUrl = null;
  try {
    const url = new URL(configuration?.url);
    const loopback = url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname);
    if ((url.protocol === 'https:' || loopback) && !url.username && !url.password
        && url.pathname === '/' && !url.search && !url.hash) providerUrl = url.origin;
  } catch {}
  const configured = Boolean(providerUrl && /^sb_publishable_[a-zA-Z0-9_-]+$/.test(configuration?.publishableKey ?? ''));
  const emailDeliveryEnabled = configuration?.emailDeliveryEnabled !== false;
  const googleEnabled = configured && configuration.googleEnabled === true;
  const callbackUrl = new URL(location.href);
  const callbackHash = new URLSearchParams(callbackUrl.hash.slice(1));
  const callbackCode = callbackUrl.searchParams.has('code');
  const callbackParams = [callbackUrl.searchParams, callbackHash];
  const callbackError = callbackParams.some(params =>
    params.has('error') || params.has('error_code') || params.has('error_description'));
  const callbackErrorCode = callbackParams.map(params => params.get('error_code')).find(Boolean)
    || callbackParams.map(params => params.get('error')).find(Boolean);

  let auth = null;
  let loading = null;
  let busy = false;
  let mode = 'login';
  let user = null;
  let recovering = false;

  function tell(message = '', error = false) {
    status.textContent = message;
    status.classList.toggle('error', error);
  }

  function render() {
    const signedIn = Boolean(user) && !recovering;
    const fieldsVisible = configured && !signedIn;
    const emailVisible = mode !== 'recover';
    const passwordVisible = mode !== 'forgot';
    open.textContent = signedIn ? '내 계정' : '로그인';
    title.textContent = signedIn ? '내 계정' : modes[mode].title;
    modeActions.hidden = !fieldsVisible || recovering || !emailDeliveryEnabled;
    emailNotice.hidden = !fieldsVisible || recovering || emailDeliveryEnabled;
    form.hidden = !fieldsVisible;
    form.setAttribute('aria-busy', String(busy || (configured && !auth && loading !== null)));
    emailWrap.hidden = !emailVisible;
    email.required = emailVisible;
    email.disabled = !emailVisible || busy || !auth;
    passwordWrap.hidden = !passwordVisible;
    password.required = passwordVisible;
    password.disabled = !passwordVisible || busy || !auth;
    password.minLength = mode === 'signup' || mode === 'recover' ? minimumPasswordLength : 0;
    password.autocomplete = mode === 'signup' || mode === 'recover' ? 'new-password' : 'current-password';
    password.setAttribute('aria-label', mode === 'recover' ? '새 비밀번호' : '비밀번호');
    submit.textContent = modes[mode].submit;
    submit.disabled = busy || !auth;
    for (const button of modeButtons) {
      const selected = button.dataset.accountMode === mode;
      button.hidden = selected;
      button.disabled = busy;
    }
    social.hidden = !fieldsVisible || mode !== 'login' || !googleEnabled;
    google.disabled = busy || !auth;
    sessionPanel.hidden = !signedIn;
    identity.textContent = signedIn ? user.email || '로그인한 계정' : '';
    logout.disabled = busy || !auth;
  }

  function changeMode(next) {
    mode = next;
    password.value = '';
    render();
  }

  function showDialog() {
    if (!dialog.open) dialog.showModal();
  }

  function syncAccount(event, session) {
    user = session?.user || null;
    if (event === 'PASSWORD_RECOVERY' && user) {
      recovering = true;
      changeMode('recover');
      showDialog();
      tell('새 비밀번호를 ' + minimumPasswordLength + '자 이상으로 입력해 주세요.');
      password.focus();
    } else if (event === 'SIGNED_OUT') {
      recovering = false;
      changeMode('login');
    } else {
      render();
    }
  }

  function loadClient() {
    if (window.supabase?.createClient) return Promise.resolve(window.supabase);
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = new URL('vendor/supabase/supabase.js', scriptBase).href;
      script.onload = () => window.supabase?.createClient ? resolve(window.supabase) : reject(new Error());
      script.onerror = () => { script.remove(); reject(new Error()); };
      document.head.append(script);
    });
  }

  function clearCallback() {
    const keys = ['code', 'sb_flow_id', 'error', 'error_code', 'error_description'];
    const url = new URL(location.href);
    for (const key of keys) url.searchParams.delete(key);
    if (keys.some(key => callbackHash.has(key))) url.hash = '';
    if (url.href !== location.href) history.replaceState(history.state, '', url);
  }

  function tellCallbackFailure(code) {
    if (code === 'access_denied') {
      tell('로그인을 취소했어요. 다시 시작하려면 로그인 방법을 선택해 주세요.');
    } else if (Object.hasOwn(errorMessages, code)) {
      tell(errorMessages[code], true);
    } else {
      tell('로그인이나 확인 링크를 완료하지 못했어요. 같은 브라우저에서 다시 시작해 주세요.', true);
    }
  }

  function connect() {
    if (loading) return loading;
    loading = loadClient().then(async sdk => {
      auth = sdk.createClient(providerUrl, configuration.publishableKey, {
        auth:{flowType:'pkce', persistSession:true, autoRefreshToken:true},
      }).auth;
      auth.onAuthStateChange(syncAccount);
      const callbackFailure = callbackCode ? (await auth.initialize()).error : null;
      const {data, error:sessionError} = await auth.getSession();
      if (!recovering) user = data?.session?.user || null;
      render();
      if (recovering) return;
      if (callbackCode || callbackError) {
        const exchangeFailed = new URL(location.href).searchParams.has('code');
        clearCallback();
        showDialog();
        if (callbackError || callbackFailure || exchangeFailed || sessionError || !user) {
          tellCallbackFailure(callbackErrorCode || callbackFailure?.code || sessionError?.code);
        } else {
          tell('로그인했어요.');
        }
      } else if (dialog.open && !busy) {
        tell(sessionError ? '이전 로그인을 확인하지 못했어요. 다시 로그인해 주세요.' : '', Boolean(sessionError));
      }
    }).catch(() => {
      auth = null;
      loading = null;
      render();
      if (dialog.open) tell('로그인 기능에 연결하지 못했어요. 이 창을 닫고 다시 열어 주세요.', true);
    });
    render();
    return loading;
  }

  async function run(progress, fallback, operation) {
    if (!auth || busy) return;
    busy = true;
    password.value = '';
    render();
    tell(progress);
    try {
      await operation();
    } catch (error) {
      tell(Object.hasOwn(errorMessages, error?.code) ? errorMessages[error.code] : fallback, true);
    } finally {
      busy = false;
      render();
    }
  }

  open.addEventListener('click', () => {
    showDialog();
    if (!configured) {
      tell('로그인 준비가 끝나면 여기에서 계정을 사용할 수 있어요. 지금도 도안을 열고 차트를 만들 수 있습니다.');
    } else if (!auth) {
      tell('로그인 기능을 연결하는 중…');
      connect();
    } else if (!busy && !recovering && !user) {
      email.focus();
    }
  });
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => { password.value = ''; });
  for (const button of modeButtons) button.addEventListener('click', () => {
    if (busy) return;
    changeMode(button.dataset.accountMode);
    tell(mode === 'signup' ? '비밀번호를 ' + minimumPasswordLength + '자 이상으로 입력해 주세요.' : '');
    email.focus();
  });

  form.addEventListener('submit', event => {
    event.preventDefault();
    const emailValue = email.value.trim();
    const passwordValue = password.value;
    const currentMode = mode;
    if (currentMode !== 'recover' && !emailValue) return;
    if ((currentMode === 'signup' || currentMode === 'recover') && passwordValue.length < minimumPasswordLength) return;
    if (currentMode === 'login' && !passwordValue) return;
    run(modes[currentMode].progress, '요청을 완료하지 못했어요. 입력값과 연결을 확인해 주세요.', async () => {
      if (currentMode === 'signup') {
        const {data, error} = await auth.signUp({email:emailValue, password:passwordValue,
          options:{emailRedirectTo:scriptBase.href}});
        if (error) throw error;
        if (data.session) syncAccount('SIGNED_IN', data.session);
        tell(data.session ? '가입을 완료했어요.' : '받은편지함의 가입 확인 링크를 이 브라우저에서 열어 주세요.');
      } else if (currentMode === 'forgot') {
        const {error} = await auth.resetPasswordForEmail(emailValue, {redirectTo:scriptBase.href});
        if (error) throw error;
        tell('등록된 이메일이라면 재설정 링크가 도착합니다. 받은편지함의 링크를 이 브라우저에서 열어 주세요.');
      } else if (currentMode === 'recover') {
        const {error} = await auth.updateUser({password:passwordValue});
        if (error) throw error;
        recovering = false;
        changeMode('login');
        tell('비밀번호를 변경했어요.');
      } else {
        const {data, error} = await auth.signInWithPassword({email:emailValue, password:passwordValue});
        if (error) throw error;
        syncAccount('SIGNED_IN', data.session);
        tell('로그인했어요.');
      }
    });
  });

  function signInWithGoogle() {
    if (!googleEnabled || busy || !auth) return;
    const source = document.querySelector('#source');
    const hasPdf = document.querySelector('#viewer')?.hidden === false;
    const hasEditedSource = source?.value.trim() && source.value !== source.defaultValue;
    if ((hasPdf || hasEditedSource)
        && !window.confirm('로그인 화면으로 이동하면 열어 둔 PDF와 입력한 원문이 닫혀요. 계속할까요?')) return;
    run('로그인 화면으로 이동하는 중…', '로그인 화면을 열지 못했어요. 다시 시도해 주세요.', async () => {
      const {error} = await auth.signInWithOAuth({provider:'google', options:{redirectTo:scriptBase.href}});
      if (error) throw error;
    });
  }

  google.addEventListener('click', signInWithGoogle);
  logout.addEventListener('click', () => {
    run('로그아웃하는 중…', '로그아웃하지 못했어요. 다시 시도해 주세요.', async () => {
      const {error} = await auth.signOut({scope:'local'});
      if (error && user) throw error;
      syncAccount('SIGNED_OUT');
      email.value = '';
      tell('이 브라우저에서 로그아웃했어요.');
    });
  });

  render();
  if (configured) connect();
})();

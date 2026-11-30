import {openPdfFile} from './pdf-input.js';

const pdfType = 'application/pdf';
const driveScope = 'https://www.googleapis.com/auth/drive.file';
let sdkLoading;
let sdkReady = false;

class DriveError extends Error {}

function loadScript(url) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    const timer = setTimeout(fail, 15000);
    function fail() {
      clearTimeout(timer);
      script.remove();
      reject(new DriveError('Google Drive에 연결하지 못했어요. 인터넷 연결을 확인하고 다시 시도하세요.'));
    }
    script.src = url;
    script.async = true;
    script.addEventListener('load', () => {clearTimeout(timer); resolve();}, {once: true});
    script.addEventListener('error', fail, {once: true});
    document.head.append(script);
  });
}

function loadDrive() {
  sdkLoading ??= Promise.all([
    (async () => {
      if (!window.google?.accounts?.oauth2) await loadScript('https://accounts.google.com/gsi/client');
    })(),
    (async () => {
      if (window.google?.picker) return;
      if (!window.gapi?.load) await loadScript('https://apis.google.com/js/api.js');
      await new Promise((resolve, reject) => {
        const fail = () => reject(new DriveError('Google Drive 파일 선택기를 열 수 없어요. 다시 시도하세요.'));
        window.gapi.load('picker', {callback: resolve, onerror: fail, timeout: 15000, ontimeout: fail});
      });
    })(),
  ]).then(() => {
    if (!window.google?.accounts?.oauth2 || !window.google?.picker) throw new DriveError('Google Drive를 준비하지 못했어요. 다시 시도하세요.');
    sdkReady = true;
  }).catch(error => {
    sdkLoading = undefined;
    throw error;
  });
  return sdkLoading;
}

function abortable(signal, start) {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted();
    function finish(settle, value) {
      signal.removeEventListener('abort', abort);
      settle(value);
    }
    const abort = () => finish(reject, signal.reason);
    signal.addEventListener('abort', abort, {once: true});
    try {
      start(value => finish(resolve, value), error => finish(reject, error));
    } catch (error) {
      finish(reject, error);
    }
  });
}

function driveToken(clientId, signal) {
  const oauth = window.google.accounts.oauth2;
  return abortable(signal, (resolve, reject) => {
    oauth.initTokenClient({
      client_id: clientId,
      scope: driveScope,
      include_granted_scopes: false,
      callback(response) {
        if (response.error === 'access_denied') return resolve(null);
        if (!response.access_token || !oauth.hasGrantedAllScopes(response, driveScope)) {
          reject(new DriveError('Google Drive 접근 권한을 받지 못했어요. 계정과 권한을 확인해 주세요.'));
          return;
        }
        resolve(response.access_token);
      },
      error_callback(error) {
        if (error.type === 'popup_closed') return resolve(null);
        const message = error.type === 'popup_failed_to_open'
          ? 'Google 창을 열지 못했어요. 이 사이트의 팝업을 허용하고 다시 시도하세요.'
          : 'Google Drive에 로그인하지 못했어요. 다시 시도하세요.';
        reject(new DriveError(message));
      },
    }).requestAccessToken({prompt: 'select_account'});
  });
}

async function pickPdf(config, token, signal) {
  const picker = window.google.picker;
  let dialog;
  try {
    return await abortable(signal, (resolve, reject) => {
      const view = new picker.DocsView(picker.ViewId.DOCS)
        .setIncludeFolders(true).setMimeTypes(pdfType).setMode(picker.DocsViewMode.LIST);
      dialog = new picker.PickerBuilder()
        .addView(view)
        .setAppId(config.appId)
        .setDeveloperKey(config.developerKey)
        .setOAuthToken(token)
        .setOrigin(window.location.origin)
        .setLocale('ko')
        .setMaxItems(1)
        .setSelectableMimeTypes(pdfType)
        .setCallback(result => {
          if (result.action === picker.Action.PICKED) resolve(result.docs?.[0] ?? null);
          if (result.action === picker.Action.CANCEL) resolve(null);
          if (result.action === picker.Action.ERROR) reject(new DriveError('Google Drive 파일 선택기에 오류가 발생했어요. 다시 시도하세요.'));
        })
        .build();
      dialog.setVisible(true);
    });
  } finally {
    dialog?.dispose();
  }
}

async function downloadPdf(picked, token, signal) {
  if (typeof picked.id !== 'string' || !/^[\w-]+$/.test(picked.id) || (picked.mimeType && picked.mimeType !== pdfType)) {
    throw new DriveError('Google Drive에서 PDF 파일을 하나 선택해 주세요.');
  }
  const url = new URL(`https://www.googleapis.com/drive/v3/files/${picked.id}`);
  url.searchParams.set('alt', 'media');
  url.searchParams.set('supportsAllDrives', 'true');
  const headers = {Authorization: `Bearer ${token}`};
  if (typeof picked.resourceKey === 'string' && /^[\w-]+$/.test(picked.resourceKey)) {
    headers['X-Goog-Drive-Resource-Keys'] = `${picked.id}/${picked.resourceKey}`;
  }
  const response = await fetch(url, {
    headers, signal, credentials: 'omit', cache: 'no-store', redirect: 'error', referrerPolicy: 'no-referrer',
  });
  if (response.status === 401) {
    throw new DriveError('Google Drive 연결이 만료됐어요. Drive에서 PDF 열기를 다시 눌러 주세요.');
  }
  if (response.status === 429) {
    throw new DriveError('Google Drive 요청이 너무 많아요. 잠시 뒤 다시 시도하세요.');
  }
  if (response.status === 403) {
    const details = (await response.json().catch(() => null))?.error?.errors;
    if (Array.isArray(details) && details.some(detail =>
      ['rateLimitExceeded', 'userRateLimitExceeded', 'downloadQuotaExceeded'].includes(detail?.reason))) {
      throw new DriveError('Google Drive에서 가져오기 한도에 도달했어요. 잠시 뒤 다시 시도하세요.');
    }
    throw new DriveError('선택한 PDF를 가져올 수 없어요. Google Drive에서 해당 파일의 다운로드 권한을 확인해 주세요.');
  }
  if (response.status === 404) {
    throw new DriveError('선택한 PDF를 찾을 수 없어요. 파일이 남아 있는지와 현재 Google 계정의 읽기 권한을 확인해 주세요.');
  }
  if (!response.ok) throw new DriveError('Google Drive에서 PDF를 가져오지 못했어요. 다시 시도하세요.');
  const blob = await response.blob();
  const header = new TextDecoder().decode(await blob.slice(0, 1024).arrayBuffer());
  if (!header.includes('%PDF-')) throw new DriveError('선택한 파일을 PDF로 읽을 수 없어요. 다른 PDF를 선택해 주세요.');
  const name = typeof picked.name === 'string' && picked.name.trim() ? picked.name : 'Drive 도안.pdf';
  return new File([blob], name, {type: pdfType});
}

const button = document.querySelector('#drive-open');
const status = document.querySelector('#drive-status');
const config = window.ChartServices?.drive;

if (button && status) {
  if (!config?.clientId || !config.developerKey || !config.appId) {
    status.textContent = 'Google Drive 연결이 아직 설정되지 않았어요. 이 기기에서 PDF를 열 수 있어요.';
  } else {
    button.disabled = false;
    let active;
    function stop() {
      active?.controller.abort();
    }
    window.addEventListener('pagehide', stop);
    document.addEventListener('pdf-reset', () => {
      if (active?.ownReset) active.ownReset = false;
      else stop();
    });
    button.addEventListener('click', async () => {
      if (active) return;
      const job = {controller: new AbortController(), ownReset: false};
      const {signal} = job.controller;
      active = job;
      button.setAttribute('aria-busy', 'true');
      button.setAttribute('aria-disabled', 'true');
      try {
        if (!sdkReady) {
          status.textContent = 'Google Drive를 준비하는 중…';
          await abortable(signal, (resolve, reject) => loadDrive().then(resolve, reject));
          if (navigator.userActivation?.isActive === false) {
            status.textContent = 'Google Drive가 준비됐어요. 버튼을 다시 눌러 파일을 고르세요.';
            return;
          }
        }
        status.textContent = 'Google 계정에서 PDF 열기 권한을 확인해 주세요.';
        const token = await driveToken(config.clientId, signal);
        if (!token) {
          status.textContent = 'Google Drive 연결을 취소했어요.';
          return;
        }
        status.textContent = 'Google Drive에서 PDF를 하나 선택해 주세요.';
        const picked = await pickPdf(config, token, signal);
        button.focus({preventScroll: true});
        if (!picked) {
          status.textContent = '파일 선택을 취소했어요.';
          return;
        }
        status.textContent = '선택한 PDF를 브라우저로 가져오는 중…';
        const file = await downloadPdf(picked, token, signal);
        signal.throwIfAborted();
        job.ownReset = true;
        const opened = await openPdfFile(file);
        signal.throwIfAborted();
        status.textContent = opened ? 'Google Drive의 PDF를 열었어요.' : '가져온 파일을 PDF로 열지 못했어요.';
      } catch (error) {
        status.textContent = signal.aborted ? '' : error instanceof DriveError ? error.message : 'Google Drive에서 PDF를 열지 못했어요. 다시 시도하세요.';
      } finally {
        active = undefined;
        button.removeAttribute('aria-busy');
        button.removeAttribute('aria-disabled');
      }
    });
  }
}

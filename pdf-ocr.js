const currentButton = document.querySelector('#ocr-current');
const status = document.querySelector('#ocr-progress');
const reviewPanel = document.querySelector('#ocr-review');
const reviewedText = document.querySelector('#ocr-text');
const applyButton = document.querySelector('#ocr-copy');
const dismissButton = document.querySelector('#ocr-dismiss');
const source = document.querySelector('#source');
const viewer = document.querySelector('#viewer');

const assets = new URL('./vendor/tesseract/', import.meta.url);
const asset = name => new URL(name, assets).href;
let activeJob = null;
let reviewPage = null;

function currentPage() {
  const canvas = document.querySelector('#page-image');
  if (viewer.hidden || !canvas || canvas.hidden || !canvas.dataset.page || !canvas.dataset.revision) return null;
  return {canvas, number: Number(canvas.dataset.page), revision: canvas.dataset.revision};
}

function isCurrent(page) {
  const current = currentPage();
  return Boolean(current && page && current.number === page.number && current.revision === page.revision);
}

function syncControls() {
  currentButton.disabled = source.readOnly || !currentPage() || Boolean(activeJob || reviewPage);
  applyButton.disabled = source.readOnly || !isCurrent(reviewPage) || !reviewedText.value.trim();
}

function releaseWorker(job) {
  const worker = job.worker;
  job.worker = null;
  if (worker) worker.terminate().catch(() => {});
}

function clearReview() {
  reviewPage = null;
  reviewedText.value = '';
  reviewPanel.hidden = true;
}

function clearPageResult() {
  const job = activeJob;
  activeJob = null;
  if (job) {
    job.interrupt(Error('OCR interrupted'));
    releaseWorker(job);
  }
  clearReview();
  status.textContent = '';
  syncControls();
}

async function readPage() {
  const page = currentPage();
  if (!page || currentButton.disabled) return;

  const job = {page, worker: null, interrupt: null};
  const interrupted = new Promise((resolve, reject) => { job.interrupt = reject; });
  activeJob = job;
  syncControls();
  status.textContent = '영어 글자를 읽을 준비를 하고 있어요.';
  const timer = window.setTimeout(() => job.interrupt(Error('OCR timeout')), 120000);

  try {
    const {default: tesseract} = await Promise.race([import(asset('tesseract.esm.min.js')), interrupted]);
    const starting = tesseract.createWorker('eng', tesseract.OEM.LSTM_ONLY, {
      workerPath: asset('worker.min.js'),
      corePath: asset('tesseract-core-lstm.wasm.js'),
      langPath: assets.href,
      workerBlobURL: false,
      cacheMethod: 'none',
      errorHandler: reason => job.interrupt(Error(String(reason))),
      logger: ({status: stage, progress}) => {
        if (stage !== 'recognizing text' || activeJob !== job || !isCurrent(page)) return;
        const amount = Math.floor(progress * 10) * 10;
        const label = '영어 글자를 읽고 있어요. ' + amount + '%';
        if (status.textContent !== label) status.textContent = label;
      },
    });

    starting.then(worker => {
      if (activeJob === job && isCurrent(page)) job.worker = worker;
      else worker.terminate().catch(() => {});
    }, () => {});

    const worker = await Promise.race([starting, interrupted]);
    await Promise.race([worker.setParameters({
      tessedit_pageseg_mode: tesseract.PSM.AUTO,
      preserve_interword_spaces: '1',
      user_defined_dpi: '300',
    }), interrupted]);

    const reading = async () => {
      const columns = await window.WrittenVintage?.readScan?.(worker,page.canvas).catch(() => null);
      if (columns || activeJob !== job || !isCurrent(page)) return columns ?? '';
      const {data} = await worker.recognize(page.canvas);
      return data.text ?? '';
    };
    const recognized = await Promise.race([reading(), interrupted]);
    if (activeJob !== job || !isCurrent(page)) return;
    const text = recognized.trim();
    if (!text) {
      status.textContent = '이 쪽에서 읽을 수 있는 영어 글자를 찾지 못했어요.';
      return;
    }
    reviewPage = page;
    reviewedText.value = text;
    reviewPanel.hidden = false;
    status.textContent = '읽은 글의 코수와 뜨기 기호를 원문과 대조해 주세요.';
  } catch {
    if (activeJob === job && isCurrent(page)) status.textContent = '이미지의 글자를 읽지 못했어요. 현재 쪽에서 다시 시도할 수 있습니다.';
  } finally {
    window.clearTimeout(timer);
    releaseWorker(job);
    if (activeJob === job) activeJob = null;
    syncControls();
  }
}

function applyReview() {
  if (applyButton.disabled || !isCurrent(reviewPage)) return;
  const text = reviewedText.value.trim();
  if (!text) return;
  clearReview();
  source.value = text;
  source.dispatchEvent(new Event('input', {bubbles: true}));
  status.textContent = '검토한 글을 현재 쪽 원문 입력칸에 적용했어요.';
  syncControls();
  source.focus();
}

currentButton.addEventListener('click', readPage);
applyButton.addEventListener('click', applyReview);
reviewedText.addEventListener('input', syncControls);
dismissButton.addEventListener('click', () => {
  clearReview();
  status.textContent = '';
  syncControls();
  if (!currentButton.disabled) currentButton.focus();
});
document.addEventListener('pdf-page', event => {
  const held = activeJob?.page ?? reviewPage;
  if (held && held.number !== event.detail) clearPageResult();
  else if (!held) status.textContent = '';
  syncControls();
});
document.addEventListener('page-painted', syncControls);
document.addEventListener('pdf-reset', clearPageResult);
syncControls();

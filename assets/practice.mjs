const page = document.querySelector('[data-scenario]');
const scenario = page.dataset.scenario;
const duration = Number(page.dataset.duration) * 60;
const key = `patchwork-practice-v2:${scenario}`;
const maxAttachmentBytes = 512 * 1024;
const element = (id) => document.getElementById(id);
const form = element('submission');
const submit = form.querySelector('button[type="submit"]');
const clock = element('clock');
const status = element('practice-status');
const begin = element('begin');
const preview = element('preview-review');
const backToPractice = element('back-to-practice');
const work = element('work');
const evidence = element('evidence');
const file = element('artifact');
const mockButtons = [...page.querySelectorAll('[data-open-mock]')];
const restartButtons = [...page.querySelectorAll('[data-restart]')];
const actionButtons = [begin, submit, backToPractice, ...mockButtons, ...restartButtons];
const timerText = (seconds) => `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;

function restoreAttempt() {
  try {
    const stored = localStorage.getItem(key);
    if (stored !== null) {
      const saved = JSON.parse(stored);
      return Number.isSafeInteger(saved?.startedAt) && saved.startedAt > 0 ? saved : null;
    }
    const previous = JSON.parse(localStorage.getItem(`patchwork-practice-v1:${scenario}`));
    if (!previous?.review && Number.isSafeInteger(previous?.startedAt) && previous.startedAt > 0) {
      return { startedAt: previous.startedAt, work: previous.work, evidence: previous.evidence };
    }
  } catch {
    // The current page remains usable when storage is unavailable.
  }
  return null;
}

let attempt = restoreAttempt();
let interval;
let loading = false;
let mockTrigger;
let attachmentUrl;

function save(nextAttempt = attempt) {
  try {
    // Null also records that the user has cleared any earlier saved draft.
    localStorage.setItem(key, JSON.stringify(nextAttempt));
    return true;
  } catch {
    status.textContent = 'This browser couldn’t save your practice work. Check that browser storage is available and try again.';
    return false;
  }
}

function setBusy(busy) {
  loading = busy;
  for (const button of actionButtons) button.disabled = busy;
}

function setView(name) {
  clearInterval(interval);
  for (const view of ['candidate', 'receipt', 'employer']) element(`${view}-view`).hidden = view !== name;
}

function tick() {
  if (!attempt || attempt.submission) return;
  const elapsed = Math.max(0, Math.floor((Date.now() - attempt.startedAt) / 1000));
  const remaining = Math.max(0, duration - elapsed);
  clock.textContent = timerText(remaining);
  clock.classList.toggle('expired', remaining === 0);
  if (remaining === 0) {
    clearInterval(interval);
    element('phase').textContent = 'Time expired';
    if (!loading) status.textContent = 'Time is up. You can still submit your practice work.';
  }
}

function showCandidate() {
  setView('candidate');
  element('ready').hidden = !!attempt;
  form.hidden = !attempt;
  element('phase').textContent = attempt ? 'Attempt in progress' : 'Ready to begin';
  clock.textContent = timerText(duration);
  clock.classList.remove('expired');
  work.value = attempt?.work ?? '';
  evidence.value = attempt?.evidence ?? '';
  if (attempt) {
    interval = setInterval(tick, 250);
    tick();
  }
}

function showReceipt() {
  setView('receipt');
  const { submission } = attempt;
  const seconds = Math.max(0, Math.floor((submission.submittedAt - attempt.startedAt) / 1000));
  element('receipt-time').textContent = `${timerText(seconds)} · ${seconds < duration ? 'On time' : 'After the time limit'}`;
  element('receipt-work').textContent = submission.work;
  element('receipt-work').hidden = !submission.work;
  element('receipt-evidence').textContent = submission.evidence;
  element('receipt-handoff').hidden = !submission.evidence;

  const link = element('receipt-attachment');
  link.hidden = !submission.attachment;
  if (attachmentUrl) {
    URL.revokeObjectURL(attachmentUrl);
    attachmentUrl = null;
  }
  if (submission.attachment) {
    const { name, base64 } = submission.attachment;
    const bytes = Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
    attachmentUrl = URL.createObjectURL(new Blob([bytes], { type: 'application/octet-stream' }));
    link.href = attachmentUrl;
    link.download = name;
    link.textContent = `Download ${name}`;
  } else {
    link.removeAttribute('href');
    link.textContent = '';
  }
}

function showPractice() {
  if (attempt?.submission) showReceipt();
  else showCandidate();
}

async function openReview(trigger) {
  if (loading) return;
  setBusy(true);
  try {
    if (page.dataset.reviewApi) {
      status.textContent = 'Opening the mock review…';
      const response = await fetch(page.dataset.reviewApi, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scenario }),
        signal: AbortSignal.timeout(8000)
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'The mock review is unavailable.');
      if (result.review?.verdict !== element('review-verdict').textContent) {
        throw new Error('The sample has changed. Rebuild the site and try again.');
      }
    }
    status.textContent = '';
    mockTrigger = trigger;
    setView('employer');
    element('employer-heading').focus();
  } catch (error) {
    status.textContent = error.message || 'Could not open the mock review. Try again.';
  } finally {
    setBusy(false);
  }
}

function readAttachment(attachment) {
  if (!attachment) return Promise.resolve(null);
  if (!attachment.size || attachment.size > maxAttachmentBytes) {
    return Promise.reject(new Error('Choose a nonempty attachment up to 512 KB.'));
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('The attachment could not be read.'));
    reader.onload = () => resolve({ name: attachment.name, base64: reader.result.split(',', 2)[1] });
    reader.readAsDataURL(attachment);
  });
}

begin.addEventListener('click', () => {
  attempt = { startedAt: Date.now(), work: '', evidence: '' };
  status.textContent = '';
  save();
  showCandidate();
  element('starter-download').click();
  work.focus();
});

for (const button of mockButtons) {
  button.addEventListener('click', () => openReview(button));
}

for (const input of [work, evidence]) {
  input.addEventListener('input', () => {
    if (!attempt || attempt.submission) return;
    attempt[input.id] = input.value;
    save();
  });
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!attempt || attempt.submission || loading) return;
  const solution = work.value.trim();
  const handoff = evidence.value.trim();
  const attachment = file.files[0];
  if (!solution && !attachment) {
    status.textContent = 'Add your solution or an attachment to submit. You can see the mock review with the canvas blank.';
    work.focus();
    return;
  }

  const submittedAt = Date.now();
  setBusy(true);
  work.readOnly = evidence.readOnly = file.disabled = true;
  status.textContent = '';
  try {
    const savedAttachment = await readAttachment(attachment);
    const nextAttempt = { ...attempt, submission: { submittedAt, work: solution, evidence: handoff, attachment: savedAttachment } };
    if (save(nextAttempt)) {
      attempt = nextAttempt;
      showReceipt();
      element('receipt-heading').focus();
    }
  } catch (error) {
    status.textContent = error.message || 'Could not save your submission. Try again.';
  } finally {
    setBusy(false);
    work.readOnly = evidence.readOnly = file.disabled = false;
  }
});

backToPractice.addEventListener('click', () => {
  status.textContent = '';
  showPractice();
  mockTrigger?.focus();
});

for (const button of restartButtons) {
  button.addEventListener('click', () => {
    attempt = null;
    status.textContent = '';
    save();
    if (attachmentUrl) URL.revokeObjectURL(attachmentUrl);
    attachmentUrl = null;
    file.value = '';
    showCandidate();
    begin.focus();
  });
}

setBusy(false);
showPractice();

const page = document.querySelector('[data-scenario]');
const scenario = page.dataset.scenario;
const duration = Number(page.dataset.duration) * 60;
const key = `patchwork-practice-v2:${scenario}`;
const element = (id) => document.getElementById(id);
const form = element('submission');
const submit = form.querySelector('button[type="submit"]');
const clock = element('clock');
const status = element('practice-status');
const begin = element('begin');
const preview = element('preview-review');
const restart = element('restart');
const timerText = (seconds) => `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;

function restoreAttempt() {
  try {
    const stored = localStorage.getItem(key);
    if (stored !== null) {
      const saved = JSON.parse(stored);
      return Number.isSafeInteger(saved?.startedAt) && saved.startedAt > 0 ? saved : null;
    }
    // Keep old drafts usable, but carry over only the completion marker for old reviews.
    const previous = JSON.parse(localStorage.getItem(`patchwork-practice-v1:${scenario}`));
    if (previous?.review && Number.isSafeInteger(previous.startedAt)) {
      return { startedAt: previous.startedAt, work: '', evidence: '', completed: true };
    }
    if (Number.isSafeInteger(previous?.startedAt) && previous.startedAt > 0) {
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

function save() {
  try {
    // A null value also records that the user has moved on from an older saved attempt.
    localStorage.setItem(key, JSON.stringify(attempt));
  } catch {
    status.textContent = 'This browser couldn’t save the attempt. Keep this tab open until you finish.';
  }
}

function tick() {
  if (!attempt || attempt.completed) return;
  const elapsed = Math.max(0, Math.floor((Date.now() - attempt.startedAt) / 1000));
  const remaining = Math.max(0, duration - elapsed);
  clock.textContent = timerText(remaining);
  clock.classList.toggle('expired', remaining === 0);
  if (remaining === 0) {
    clearInterval(interval);
    element('phase').textContent = 'Time expired';
    if (!loading) status.textContent = 'Time is up. You can still finish and open the mock review.';
  }
}

function sessionView() {
  clearInterval(interval);
  element('candidate-view').hidden = false;
  element('employer-view').hidden = true;
  element('ready').hidden = !!attempt;
  form.hidden = !attempt;
  element('phase').textContent = attempt ? 'Attempt in progress' : 'Ready to begin';
  clock.textContent = timerText(duration);
  clock.classList.remove('expired');
  element('work').value = attempt?.work ?? '';
  element('evidence').value = attempt?.evidence ?? '';
  if (attempt) {
    interval = setInterval(tick, 250);
    tick();
  }
}

function renderReview(moveFocus = false) {
  clearInterval(interval);
  element('candidate-view').hidden = true;
  element('employer-view').hidden = false;
  restart.textContent = attempt?.completed ? 'Start a new attempt' : 'Back to practice';
  if (moveFocus) element('employer-heading').focus();
}

async function openReview(completeAttempt = false) {
  if (loading) return;
  loading = true;
  submit.disabled = preview.disabled = begin.disabled = true;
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
    if (completeAttempt) {
      attempt.completed = true;
      save();
    }
    renderReview(true);
  } catch (error) {
    status.textContent = error.message || 'Could not open the mock review. Try again.';
  } finally {
    loading = false;
    submit.disabled = preview.disabled = begin.disabled = false;
  }
}

begin.disabled = preview.disabled = false;
begin.addEventListener('click', () => {
  attempt = { startedAt: Date.now(), work: '', evidence: '' };
  status.textContent = '';
  save();
  sessionView();
  element('starter-download').click();
  element('work').focus();
});
preview.addEventListener('click', () => openReview());

for (const id of ['work', 'evidence']) {
  element(id).addEventListener('input', ({ target }) => {
    if (!attempt) return;
    attempt[id] = target.value;
    save();
  });
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  if (attempt && !attempt.completed) void openReview(true);
});

restart.addEventListener('click', () => {
  const completed = attempt?.completed;
  status.textContent = '';
  if (completed) {
    attempt = null;
    element('artifact').value = '';
    save();
  }
  sessionView();
  (completed ? begin : preview).focus();
});

if (attempt?.completed) renderReview();
else sessionView();

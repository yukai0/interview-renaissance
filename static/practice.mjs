import { gradeSubmission, MAX_UPLOAD, tasks } from './practice-grader.mjs';

const page = document.querySelector('[data-scenario]');
const scenario = page.dataset.scenario;
const duration = tasks[scenario].seconds;
const key = `patchwork-practice-v1:${scenario}`;
const element = (id) => document.getElementById(id);
const form = element('submission');
const submit = form.querySelector('button[type="submit"]');
const clock = element('clock');
const status = element('practice-status');
const timerText = (seconds) => `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;

let attempt;
let interval;
let artifactUrl;
try {
  attempt = JSON.parse(localStorage.getItem(key));
} catch {
  // Practice can continue for this page session when storage is unavailable.
}
if (!attempt?.startedAt || !Number.isSafeInteger(attempt.startedAt)) attempt = null;

function save() {
  try {
    if (attempt) localStorage.setItem(key, JSON.stringify(attempt));
    else localStorage.removeItem(key);
  } catch {
    status.textContent = 'This browser couldn’t save the attempt. Keep this tab open until you finish.';
  }
}

function elapsedSeconds() {
  return Math.max(0, Math.floor((Date.now() - attempt.startedAt) / 1000));
}

function tick() {
  if (!attempt || attempt.review) return;
  const remaining = Math.max(0, duration - elapsedSeconds());
  clock.textContent = timerText(remaining);
  clock.classList.toggle('expired', remaining === 0);
  if (remaining === 0) {
    clearInterval(interval);
    element('phase').textContent = 'Time expired';
    status.textContent = 'Time is up. You can still submit, and the review will show it as late.';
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

function downloadArtifact(artifact) {
  const download = element('review-download');
  if (artifactUrl) URL.revokeObjectURL(artifactUrl);
  download.hidden = !artifact;
  if (!artifact) {
    download.removeAttribute('href');
    return;
  }
  const bytes = Uint8Array.from(atob(artifact.data), (character) => character.charCodeAt(0));
  artifactUrl = URL.createObjectURL(new Blob([bytes], { type: 'application/octet-stream' }));
  download.href = artifactUrl;
  download.download = artifact.name;
  download.textContent = `Download ${artifact.name}`;
}

function renderReview(moveFocus = false) {
  clearInterval(interval);
  const { review, work, evidence, artifact, reviewSource } = attempt;
  element('candidate-view').hidden = true;
  element('employer-view').hidden = false;
  element('review-source').textContent = `${reviewSource === 'server' ? 'Local backend' : 'Browser'} demo review. It checks for evidence and filenames without running code or verifying claims.`;
  const metrics = element('review-metrics');
  metrics.replaceChildren();
  for (const [label, value] of [
    ['Submission', review.outcome],
    ['Time used', `${timerText(review.elapsed)} · ${review.late ? 'Late' : 'On time'}`]
  ]) {
    const item = document.createElement('div');
    const list = document.createElement('dl');
    const term = document.createElement('dt');
    const description = document.createElement('dd');
    term.textContent = label;
    description.textContent = value;
    list.append(term, description);
    item.append(list);
    metrics.append(item);
  }
  for (const [id, items, empty] of [
    ['strengths', review.strengths, 'No supporting evidence matched the demo checks.'],
    ['flags', review.flags, 'No follow-up flags from the demo checks.']
  ]) {
    element(id).replaceChildren(...(items.length ? items : [empty]).map((item) => {
      const li = document.createElement('li');
      li.textContent = item;
      return li;
    }));
  }
  element('review-work').textContent = work.trim() || 'Work was submitted as an attachment.';
  element('review-evidence').textContent = evidence.trim() || 'No verification notes provided.';
  downloadArtifact(artifact);
  if (moveFocus) element('employer-heading').focus();
}

function readUpload(file) {
  if (!file) return Promise.resolve(null);
  if (file.size > MAX_UPLOAD || file.size < 1) return Promise.reject(new Error('Attach a nonempty file up to 512 KB.'));
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('The attachment could not be read.'));
    reader.onload = () => resolve({ name: file.name, data: reader.result.split(',', 2)[1] });
    reader.readAsDataURL(file);
  });
}

async function requestReview(submission) {
  if (!page.dataset.reviewApi) return { review: gradeSubmission(submission), reviewSource: 'browser' };
  const response = await fetch(page.dataset.reviewApi, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(submission),
    signal: AbortSignal.timeout(8000)
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'The grader couldn’t review this submission.');
  return { review: result.review, reviewSource: 'server' };
}

element('begin').disabled = false;
element('begin').addEventListener('click', () => {
  attempt = { startedAt: Date.now(), work: '', evidence: '' };
  status.textContent = '';
  save();
  sessionView();
  element('starter-download').click();
  element('work').focus();
});

for (const id of ['work', 'evidence']) {
  element(id).addEventListener('input', ({ target }) => {
    attempt[id] = target.value;
    save();
  });
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!attempt || attempt.review || submit.disabled) return;
  const elapsed = elapsedSeconds();
  submit.disabled = true;
  const fields = [element('work'), element('evidence'), element('artifact')];
  for (const field of fields) field.disabled = true;
  status.textContent = 'Reviewing the submission…';
  try {
    const artifact = await readUpload(element('artifact').files[0]);
    const { review, reviewSource } = await requestReview({
      scenario, work: attempt.work, evidence: attempt.evidence, artifact, elapsed
    });
    attempt = { ...attempt, artifact, review, reviewSource };
    status.textContent = '';
    save();
    renderReview(true);
  } catch (error) {
    status.textContent = error.message || 'Could not review the submission. Try again.';
  } finally {
    submit.disabled = false;
    for (const field of fields) field.disabled = false;
  }
});

element('restart').addEventListener('click', () => {
  attempt = null;
  element('artifact').value = '';
  downloadArtifact(null);
  status.textContent = '';
  save();
  sessionView();
  element('begin').focus();
});

if (attempt?.review) renderReview();
else sessionView();

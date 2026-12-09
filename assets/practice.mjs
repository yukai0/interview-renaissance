const page = document.querySelector('[data-scenario]');
const scenario = page.dataset.scenario;
const duration = Number(page.dataset.duration) * 60;
const key = `patchwork-practice-v2:${scenario}`;
const maxAttachmentBytes = 512 * 1024;
const element = (id) => document.getElementById(id);
const form = element('submission');
const submit = page.querySelector('button[form="submission"]');
const clock = element('clock');
const status = element('practice-status');
const begin = element('begin');
const preview = element('preview-review');
const backToPractice = element('back-to-practice');
const work = element('work');
const evidence = element('evidence');
const file = element('artifact');
const projectFile = element('project-file');
const fileButtons = [...page.querySelectorAll('[data-project-file]')];
const panelButtons = [...page.querySelectorAll('[data-workspace-panel]')];
const editorPanel = element('workspace-editor');
const editorHost = element('monaco-editor');
const fallbackEditor = element('editor-fallback');
const editorStatus = element('editor-status');
const starterFiles = new Map([...element('project-starter').content.querySelectorAll('[data-path]')].map((node) => [
  node.dataset.path, { language: node.dataset.language, text: node.textContent }
]));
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
let workspace;
let editorModule;
let workbenchFrame;
let workbenchTried = false;
let activePanel = 'editor';
const compactWorkspace = matchMedia('(max-width: 760px)');
const fitsWorkbench = matchMedia('(min-width: 1000px)');

function selectPanel(panel) {
  activePanel = panel;
  page.dataset.panel = panel;
  for (const button of panelButtons) {
    button.setAttribute('aria-pressed', String(button.dataset.workspacePanel === panel));
  }
  if (panel === 'editor') {
    if (workspace) workspace.layout();
    else if (attempt && !attempt.submission) void enhanceEditor();
  }
}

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
  for (const button of fileButtons) button.disabled = busy;
}

function setView(name) {
  clearInterval(interval);
  page.dataset.practiceMode = name === 'candidate' && attempt ? 'active' : '';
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

function showFile() {
  const path = projectFile.value;
  const starter = starterFiles.get(path);
  const text = attempt?.files?.[path] ?? starter.text;
  element('current-file').textContent = path;
  element('current-language').textContent = { javascript: 'JavaScript', python: 'Python', markdown: 'Markdown', json: 'JSON' }[starter.language];
  for (const button of fileButtons) button.setAttribute('aria-pressed', String(button.dataset.projectFile === path));
  if (workspace) workspace.show(path, text, starter.language);
  else {
    fallbackEditor.value = text;
    fallbackEditor.setAttribute('aria-label', 'Project editor: ' + path);
  }
}

function showChangeCount() {
  const changes = attempt?.files ?? {};
  const count = Object.keys(changes).length;
  element('workspace-changes').textContent = `${count} ${count === 1 ? 'file' : 'files'} changed`;
  for (const button of fileButtons) button.classList.toggle('is-edited', Object.hasOwn(changes, button.dataset.projectFile));
}

function saveEdit(path, text) {
  if (!attempt || attempt.submission || !starterFiles.has(path)) return;
  const edits = attempt.files ??= {};
  if (text === starterFiles.get(path).text) delete edits[path];
  else edits[path] = text;
  showChangeCount();
  save();
}

function enhanceEditor() {
  if (workbenchFrame) return;
  if (!workbenchTried && fitsWorkbench.matches) {
    workbenchTried = true;
    void enhanceWorkbench();
  } else {
    void enhanceMonaco();
  }
}

async function enhanceWorkbench() {
  const currentAttempt = attempt;
  const frame = document.createElement('iframe');
  workbenchFrame = frame;
  frame.className = 'workspace-workbench';
  frame.title = 'Patchwork code workspace';
  frame.hidden = true;
  frame.src = page.dataset.workbenchUrl;
  const current = () => workbenchFrame === frame && attempt === currentAttempt && !attempt.submission;
  const timeout = AbortSignal.timeout(15000);
  try {
    await Promise.race([
      new Promise((_, reject) => timeout.addEventListener('abort', () => reject(timeout.reason), { once: true })),
      new Promise((resolve, reject) => {
        frame.addEventListener('load', async () => {
          if (!current()) return resolve();
          try {
            frame.hidden = false;
            await frame.contentWindow.startPatchworkWorkbench({
              scenario,
              files: [...starterFiles].map(([path, file]) => [path, attempt.files?.[path] ?? file.text]),
              activePath: projectFile.value,
              onEdit(path, content) {
                if (current() && !fallbackEditor.readOnly) saveEdit(path, content);
              },
              onSelect(path) {
                if (current() && starterFiles.has(path)) {
                  projectFile.value = path;
                  attempt.activeFile = path;
                  save();
                }
              }
            });
            resolve();
          } catch (error) {
            reject(error);
          }
        }, { once: true });
        editorPanel.append(frame);
      })
    ]);
  } catch (error) {
    if (current()) {
      console.warn('VS Code workbench could not load.', error);
      workbenchFrame = undefined;
      showFile();
      if (activePanel === 'editor' && !element('candidate-view').hidden) void enhanceMonaco();
    }
    frame.remove();
  }
}

async function enhanceMonaco() {
  const startedAt = attempt.startedAt;
  try {
    editorModule ??= import(page.dataset.editorModule);
    const { createWorkspace } = await editorModule;
    if (workspace || attempt?.startedAt !== startedAt || attempt.submission ||
        element('candidate-view').hidden || activePanel !== 'editor') return;
    const focusedFallback = document.activeElement === fallbackEditor;
    editorHost.hidden = false;
    workspace = createWorkspace(editorHost, saveEdit);
    showFile();
    workspace.setReadOnly(fallbackEditor.readOnly);
    fallbackEditor.hidden = true;
    if (focusedFallback) workspace.focus();
    editorStatus.textContent = 'Monaco Editor · Edits save in this browser. To Tab out, press Ctrl+M (Ctrl+Shift+M on Mac) first.';
  } catch {
    workspace?.dispose();
    workspace = undefined;
    editorHost.hidden = true;
    fallbackEditor.hidden = false;
    editorStatus.textContent = 'Basic editor · Edits save in this browser.';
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
    projectFile.value = starterFiles.has(attempt.activeFile) ? attempt.activeFile : starterFiles.keys().next().value;
    showFile();
    showChangeCount();
    selectPanel(activePanel === 'task' && !compactWorkspace.matches ? 'editor' : activePanel);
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
  const submittedFiles = Object.entries(submission.files ?? {});
  element('receipt-files').replaceChildren(...submittedFiles.map(([path, text]) => {
    const details = document.createElement('details');
    const title = document.createElement('summary');
    const contents = document.createElement('pre');
    title.textContent = path;
    contents.textContent = text || '(Empty file)';
    details.append(title, contents);
    return details;
  }));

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
  activePanel = 'editor';
  status.textContent = '';
  save();
  page.querySelector('.practice-task').open = true;
  showCandidate();
  const activeFileButton = fileButtons.find((button) => button.dataset.projectFile === projectFile.value);
  (activeFileButton?.offsetWidth ? activeFileButton : projectFile).focus();
});

function selectFile(path) {
  if (!attempt || attempt.submission) return;
  projectFile.value = path;
  attempt.activeFile = path;
  showFile();
  save();
}
projectFile.addEventListener('change', () => selectFile(projectFile.value));
for (const button of fileButtons) button.addEventListener('click', () => selectFile(button.dataset.projectFile));
for (const button of panelButtons) button.addEventListener('click', () => selectPanel(button.dataset.workspacePanel));
compactWorkspace.addEventListener('change', (event) => {
  if (!event.matches && activePanel === 'task' && attempt && !attempt.submission &&
      !element('candidate-view').hidden) selectPanel('editor');
});
fallbackEditor.addEventListener('input', () => saveEdit(projectFile.value, fallbackEditor.value));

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
  const editedFiles = { ...attempt.files };
  if (!Object.keys(editedFiles).length && !solution && !attachment) {
    selectPanel('submission');
    status.textContent = 'Edit a project file, add notes, or attach a file to submit. The mock review is available without submitting.';
    work.focus();
    return;
  }

  const submittedAt = Date.now();
  setBusy(true);
  work.readOnly = evidence.readOnly = file.disabled = projectFile.disabled = fallbackEditor.readOnly = true;
  workspace?.setReadOnly(true);
  if (workbenchFrame) workbenchFrame.inert = true;
  status.textContent = '';
  try {
    const savedAttachment = await readAttachment(attachment);
    const nextAttempt = {
      startedAt: attempt.startedAt,
      submission: { submittedAt, work: solution, evidence: handoff, attachment: savedAttachment, files: editedFiles }
    };
    if (save(nextAttempt)) {
      attempt = nextAttempt;
      workbenchFrame?.remove();
      workbenchFrame = undefined;
      showReceipt();
      element('receipt-heading').focus();
    }
  } catch (error) {
    status.textContent = error.message || 'Could not save your submission. Try again.';
  } finally {
    setBusy(false);
    work.readOnly = evidence.readOnly = file.disabled = projectFile.disabled = fallbackEditor.readOnly = false;
    workspace?.setReadOnly(false);
    if (workbenchFrame) workbenchFrame.inert = false;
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
    activePanel = 'editor';
    page.querySelector('.practice-task').open = false;
    workbenchFrame?.remove();
    workbenchFrame = undefined;
    workbenchTried = false;
    workspace?.dispose();
    workspace = undefined;
    editorHost.hidden = true;
    fallbackEditor.hidden = false;
    editorStatus.textContent = 'Edits save in this browser.';
    showCandidate();
    begin.focus();
  });
}

setBusy(false);
if (attempt && !attempt.submission) page.querySelector('.practice-task').open = true;
showPractice();

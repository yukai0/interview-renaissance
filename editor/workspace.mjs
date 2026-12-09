import { editor, Uri } from 'monaco-editor/editor.js';
import 'monaco-editor/features/register.all.js';
import 'monaco-editor/languages/definitions/javascript/register.js';
import 'monaco-editor/languages/definitions/markdown/register.js';
import 'monaco-editor/languages/definitions/python/register.js';
import 'monaco-editor/languages/features/json/register.js';
import { javascriptDefaults } from 'monaco-editor/languages/features/typescript/register.js';

globalThis.MonacoEnvironment = {
  getWorker(_id, label) {
    const worker = label === 'javascript' || label === 'typescript' ? 'typescript' :
      label === 'json' ? 'json' : 'editor';
    return new Worker(new URL(`./${worker}.worker.mjs`, import.meta.url), { type: 'module', name: label });
  }
};

// The starter uses CommonJS. Keep syntax feedback without flagging its Node globals.
javascriptDefaults.setDiagnosticsOptions({ noSemanticValidation: true });

export function createWorkspace(host, onChange) {
  const models = new Map();
  const viewStates = new Map();
  let activePath;
  let applyingChange = false;
  editor.defineTheme('patchwork-dark', {
    base: 'vs-dark',
    inherit: true,
    rules: [],
    colors: { 'editor.background': '#18202d' }
  });
  const instance = editor.create(host, {
    model: null,
    theme: 'patchwork-dark',
    automaticLayout: true,
    ariaLabel: 'Project editor',
    fontSize: 16,
    lineHeight: 23,
    tabSize: 2,
    scrollBeyondLastLine: false,
    wordWrap: 'on',
    minimap: { enabled: false },
    padding: { top: 12, bottom: 12 }
  });

  const changes = instance.onDidChangeModelContent(() => {
    if (!applyingChange) onChange(activePath, instance.getValue());
  });
  return {
    show(path, text, language) {
      if (activePath && activePath !== path) viewStates.set(activePath, instance.saveViewState());
      let model = models.get(path);
      if (!model) {
        model = editor.createModel(text, language, Uri.file('/workspace/' + path));
        models.set(path, model);
      }
      applyingChange = true;
      if (model.getValue() !== text) model.setValue(text);
      if (instance.getModel() !== model) {
        instance.setModel(model);
        const previousView = viewStates.get(path);
        if (previousView) instance.restoreViewState(previousView);
      }
      activePath = path;
      instance.updateOptions({ ariaLabel: 'Project editor: ' + path });
      applyingChange = false;
    },
    layout() { instance.layout(); },
    focus() { instance.focus(); },
    setReadOnly(readOnly) { instance.updateOptions({ readOnly }); },
    dispose() {
      changes.dispose();
      instance.dispose();
      for (const model of models.values()) model.dispose();
    }
  };
}

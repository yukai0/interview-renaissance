import { ICommandService, IEditorService, IModelService, getService, initialize } from '@codingame/monaco-vscode-api';
import { URI } from '@codingame/monaco-vscode-api/vscode/vs/base/common/uri';
import {
  FileSystemProviderErrorCode,
  createFileSystemProviderError
} from '@codingame/monaco-vscode-api/vscode/vs/platform/files/common/files';
import getWorkbench from '@codingame/monaco-vscode-workbench-service-override';
import getExplorer from '@codingame/monaco-vscode-explorer-service-override';
import getSearch from '@codingame/monaco-vscode-search-service-override';
import getConfiguration from '@codingame/monaco-vscode-configuration-service-override';
import getTextMate from '@codingame/monaco-vscode-textmate-service-override';
import getTheme from '@codingame/monaco-vscode-theme-service-override';
import getLanguages from '@codingame/monaco-vscode-languages-service-override';
import {
  RegisteredFileSystemProvider,
  RegisteredMemoryFile,
  registerCustomProvider
} from '@codingame/monaco-vscode-files-service-override';
import '@codingame/monaco-vscode-javascript-default-extension';
import '@codingame/monaco-vscode-python-default-extension';
import '@codingame/monaco-vscode-json-default-extension';
import '@codingame/monaco-vscode-markdown-basics-default-extension';
import '@codingame/monaco-vscode-theme-defaults-default-extension';
import '@codingame/monaco-vscode-theme-seti-default-extension';

window.MonacoEnvironment = {
  getWorker(_moduleId, label) {
    switch (label) {
      case 'TextMateWorker':
        return new Worker(new URL('@codingame/monaco-vscode-textmate-service-override/worker', import.meta.url), { type: 'module' });
      case 'LocalFileSearchWorker':
        return new Worker(new URL('@codingame/monaco-vscode-search-service-override/worker', import.meta.url), { type: 'module' });
      default:
        return new Worker(new URL('@codingame/monaco-vscode-api/workers/editor.worker', import.meta.url), { type: 'module' });
    }
  }
};

class ExerciseFiles extends RegisteredFileSystemProvider {
  async delete() {
    throw createFileSystemProviderError('Starter files must stay in the project.', FileSystemProviderErrorCode.NoPermissions);
  }
  async mkdir() {
    throw createFileSystemProviderError('This exercise uses the provided project files.', FileSystemProviderErrorCode.NoPermissions);
  }
}

window.startPatchworkWorkbench = async ({ scenario, files, activePath, onEdit, onSelect }) => {
  const root = URI.file('/' + scenario);
  const provider = new ExerciseFiles(false);
  const pathsByURI = new Map();
  for (const [path, text] of files) {
    const uri = URI.joinPath(root, path);
    provider.registerFile(new RegisteredMemoryFile(uri, text));
    pathsByURI.set(uri.toString(), path);
  }
  registerCustomProvider('file', provider);

  await initialize({
    ...getConfiguration(),
    ...getWorkbench(),
    ...getExplorer(),
    ...getSearch(),
    ...getTextMate(),
    ...getTheme(),
    ...getLanguages()
  }, document.querySelector('#workbench'), {
    productConfiguration: { nameShort: 'Patchwork', nameLong: 'Patchwork Code Workspace' },
    workspaceProvider: { trusted: true, workspace: { folderUri: root }, open: async () => false },
    configurationDefaults: {
      'editor.fontSize': 16,
      'editor.lineHeight': 23,
      'editor.minimap.enabled': false,
      'editor.scrollBeyondLastLine': false,
      'editor.wordWrap': 'on',
      'explorer.compactFolders': false,
      'files.autoSave': 'afterDelay',
      'files.autoSaveDelay': 750,
      'window.commandCenter': true,
      'window.menuBarVisibility': 'compact',
      'window.title': 'Patchwork ${separator}${rootName}',
      'workbench.activityBar.location': 'top',
      'workbench.auxiliaryBar.defaultVisibility': 'hidden',
      'workbench.colorTheme': 'Dark Modern',
      'workbench.iconTheme': 'vs-seti',
      'workbench.editor.enablePreview': false,
      'workbench.startupEditor': 'none',
      'workbench.colorCustomizations': {
        'activityBarTop.background': '#202a3a',
        'editor.background': '#18202d',
        'editorGroupHeader.tabsBackground': '#202a3a',
        'sideBar.background': '#222e40',
        'tab.activeBackground': '#18202d',
        'tab.activeBorderTop': '#a3b5ff',
        'statusBar.background': '#293452',
        'titleBar.activeBackground': '#202a3a'
      }
    }
  });

  const models = await getService(IModelService);
  function observeModel(model) {
    const path = pathsByURI.get(model.uri.toString());
    if (path) model.onDidChangeContent(() => onEdit(path, model.getValue(undefined, true)));
  }
  models.onModelAdded(observeModel);
  for (const model of models.getModels()) observeModel(model);

  const editors = await getService(IEditorService);
  editors.onDidActiveEditorChange(() => {
    const path = pathsByURI.get(editors.activeEditor?.resource?.toString());
    if (path) onSelect(path);
  });
  const commands = await getService(ICommandService);
  await commands.executeCommand('workbench.view.explorer');
  await editors.openEditor({ resource: URI.joinPath(root, activePath), options: { pinned: true } });
  document.querySelector('#workbench-loading').remove();
};

import * as vscode from 'vscode';
import { EnvProvider } from './envProvider';
import { registerCommands } from './commands';
import { StatusBar } from './statusBar';
import { SECTION } from './settings';

/** How long after a read a window-focus event is treated as redundant. */
const FOCUS_COOLDOWN_MS = 2000;

export function activate(context: vscode.ExtensionContext) {
  const provider = new EnvProvider();
  const statusBar = new StatusBar();

  context.subscriptions.push(
    vscode.window.createTreeView('environmentView', {
      treeDataProvider: provider,
      showCollapseAll: false,
    }),
    provider,
    statusBar,

    provider.onDidLoad(state => statusBar.render(state)),

    // Coming back to the window is when a stale reading matters most: `.env`
    // may have been rewritten by a script outside the editor.
    vscode.window.onDidChangeWindowState(windowState => {
      if (windowState.focused && Date.now() - provider.lastLoadedAt > FOCUS_COOLDOWN_MS) {
        provider.load();
      }
    }),

    vscode.workspace.onDidChangeConfiguration(event => {
      if (event.affectsConfiguration(SECTION)) {
        provider.load();
      }
    }),

    // A folder added or removed changes which root is scanned.
    vscode.workspace.onDidChangeWorkspaceFolders(() => provider.load())
  );

  registerCommands(context, provider);

  provider.load();
}

export function deactivate() {}

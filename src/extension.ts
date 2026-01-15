import * as vscode from 'vscode';
import { EnvSwapProvider, EnvItem } from './envSwapProvider';

const TERMINAL_NAME = 'Environment';

function getConfig() {
  const config = vscode.workspace.getConfiguration('environment');
  return {
    useCommand: config.get<string>('useCommand') || 'npm run env:use',
    syncCommand: config.get<string>('syncCommand') || '',
  };
}

function getWorkspaceRoot(): string | undefined {
  return vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
}

function getOrCreateTerminal(): vscode.Terminal {
  return vscode.window.terminals.find(t => t.name === TERMINAL_NAME)
    ?? vscode.window.createTerminal(TERMINAL_NAME);
}

function runInTerminal(command: string): boolean {
  if (!getWorkspaceRoot()) {
    vscode.window.showErrorMessage('Please open a workspace folder first.');
    return false;
  }

  const terminal = getOrCreateTerminal();
  terminal.show();
  terminal.sendText(command);
  return true;
}

function runUseCommand(envName: string): void {
  const { useCommand } = getConfig();
  runInTerminal(`${useCommand} ${envName} && source .env`);
}

export function activate(context: vscode.ExtensionContext) {
  const provider = new EnvSwapProvider();

  // Status bar item
  const statusBarItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 100);
  statusBarItem.command = 'envSwap.showQuickPick';

  function updateStatusBar() {
    const currentEnv = provider.getCurrentEnv();
    if (currentEnv) {
      statusBarItem.text = `$(database) ${currentEnv}`;
      statusBarItem.tooltip = `Current environment: ${currentEnv} (click to switch)`;
      statusBarItem.show();
    } else {
      statusBarItem.hide();
    }
  }

  // Update status bar when tree data changes
  provider.onDidChangeTreeData(() => updateStatusBar());
  updateStatusBar();

  context.subscriptions.push(
    vscode.window.createTreeView('envSwapView', {
      treeDataProvider: provider,
      showCollapseAll: false
    }),
    provider,
    statusBarItem,
    vscode.commands.registerCommand('envSwap.use', (item: EnvItem) => {
      if (item) {
        runUseCommand(item.envName);
      }
    }),
    vscode.commands.registerCommand('envSwap.sync', () => {
      const { syncCommand } = getConfig();
      if (syncCommand) {
        runInTerminal(syncCommand);
      }
    }),
    vscode.commands.registerCommand('envSwap.showQuickPick', async () => {
      const items = provider.getChildren();
      if (items.length === 0) {
        vscode.window.showInformationMessage('No environments found.');
        return;
      }

      const selected = await vscode.window.showQuickPick(
        items.map(item => ({
          label: item.envName,
          description: item.isCurrent ? '(current)' : undefined,
        })),
        { placeHolder: 'Select environment' }
      );

      if (selected) {
        runUseCommand(selected.label);
      }
    })
  );
}

export function deactivate() {}

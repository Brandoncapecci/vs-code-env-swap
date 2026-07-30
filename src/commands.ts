import * as vscode from 'vscode';
import { EnvItem, EnvProvider } from './envProvider';
import { ENV_PREFIX, EnvState } from './envReader';
import { syncCommand } from './settings';
import { runInTerminal, runUseCommand } from './terminal';

/**
 * Wrap a command so a thrown error reaches the user as a real message rather
 * than VS Code's generic "command failed" with the detail buried in the log.
 */
function guarded(name: string, run: (...args: unknown[]) => Promise<void> | void) {
  return async (...args: unknown[]) => {
    try {
      await run(...args);
    } catch (err) {
      void vscode.window.showErrorMessage(`Environment — ${name}: ${(err as Error).message}`);
    }
  };
}

/**
 * Pick an environment.
 *
 * Returns `undefined` when the user cancelled, so callers can tell that apart
 * from a folder with nothing to offer, which throws instead.
 */
async function pickEnvironment(state: EnvState, placeHolder: string): Promise<string | undefined> {
  if (state.environments.length === 0) {
    throw new Error(`No ${ENV_PREFIX}* files were found in this folder.`);
  }

  const picked = await vscode.window.showQuickPick(
    state.environments.map(env => ({
      label: env.name,
      description: env.isCurrent ? 'current' : undefined,
      detail: `${ENV_PREFIX}${env.name}`,
    })),
    { placeHolder }
  );
  return picked?.label;
}

export function registerCommands(context: vscode.ExtensionContext, provider: EnvProvider): void {
  context.subscriptions.push(
    vscode.commands.registerCommand(
      'environment.use',
      guarded('Use Environment', (item?: unknown) => {
        const name = (item as EnvItem | undefined)?.envName;
        if (!name) {
          // Reached from the palette, where there is no row to act on.
          void vscode.commands.executeCommand('environment.switch');
          return;
        }
        runUseCommand(name, provider.current.workspaceRoot);
      })
    ),

    vscode.commands.registerCommand(
      'environment.switch',
      guarded('Switch Environment', async () => {
        const state = provider.load();
        const name = await pickEnvironment(state, 'Select environment');
        if (name) {
          runUseCommand(name, state.workspaceRoot);
        }
      })
    ),

    vscode.commands.registerCommand(
      'environment.sync',
      guarded('Sync Environments', () => {
        const command = syncCommand();
        if (!command) {
          throw new Error('No sync command is configured. Set `environment.syncCommand`.');
        }
        runInTerminal(command, provider.current.workspaceRoot);
      })
    ),

    vscode.commands.registerCommand(
      'environment.refresh',
      guarded('Re-read', () => {
        provider.refresh();
      })
    ),

    vscode.commands.registerCommand(
      'environment.openFile',
      guarded('Open File', async (item?: unknown) => {
        const file = (item as EnvItem | undefined)?.filePath;
        if (file) {
          await vscode.window.showTextDocument(vscode.Uri.file(file));
        }
      })
    )
  );
}

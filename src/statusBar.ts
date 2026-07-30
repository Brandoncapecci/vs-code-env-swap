import * as vscode from 'vscode';
import { EnvState, verdictFor } from './envReader';
import { verdictCopy } from './envCopy';
import { showStatusBar } from './settings';

/**
 * The always-on surface. Owns the status bar item, driven from
 * `EnvProvider.onDidLoad` so it stays live whether or not the tree view is
 * visible.
 */
export class StatusBar implements vscode.Disposable {
  private readonly item: vscode.StatusBarItem;

  constructor() {
    this.item = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 100);
    this.item.name = 'Environment';
    this.item.command = 'environment.switch';
  }

  render(state: EnvState): void {
    const copy = verdictCopy(verdictFor(state), {
      current: state.current,
      count: state.environments.length,
    });

    // A folder with no environments is not a problem to report; it is a folder
    // this extension has nothing to say about.
    if (!showStatusBar() || !copy.statusText) {
      this.item.hide();
      return;
    }

    this.item.text = `$(${copy.icon}) ${copy.statusText}`;
    this.item.backgroundColor =
      copy.background === 'warning'
        ? new vscode.ThemeColor('statusBarItem.warningBackground')
        : undefined;

    const md = new vscode.MarkdownString(`**${copy.label}**\n\n${copy.detail}\n\n`);
    md.appendMarkdown(`- Environments: ${state.environments.map(env => `\`${env.name}\``).join(', ')}\n`);
    md.appendMarkdown('\nClick to switch.');
    this.item.tooltip = md;
    this.item.show();
  }

  dispose(): void {
    this.item.dispose();
  }
}

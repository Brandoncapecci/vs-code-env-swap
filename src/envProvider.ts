import * as vscode from 'vscode';
import { EnvFile, EnvState, ENV_FILE, readEnvState, verdictFor } from './envReader';
import { ERROR, PASS, verdictCopy } from './envCopy';
import { currentFolder, currentFolderPath } from './settings';

export class EnvItem extends vscode.TreeItem {
  /** Set on rows that stand for a real `.env.<name>` file. */
  envName?: string;
  /** File opened by environment.openFile. */
  filePath?: string;

  constructor(id: string, label: string) {
    super(label, vscode.TreeItemCollapsibleState.None);
    // A stable id keeps selection across the frequent refreshes a file watcher
    // drives; without it VS Code derives identity from the label path and drops
    // the selection under the user mid-switch.
    this.id = id;
  }
}

function icon(id: string, color?: string): vscode.ThemeIcon {
  return new vscode.ThemeIcon(id, color ? new vscode.ThemeColor(color) : undefined);
}

export class EnvProvider implements vscode.TreeDataProvider<EnvItem>, vscode.Disposable {
  private _onDidChangeTreeData = new vscode.EventEmitter<EnvItem | undefined | null | void>();
  readonly onDidChangeTreeData = this._onDidChangeTreeData.event;

  /** Fires after every read so ambient surfaces can react even when hidden. */
  private _onDidLoad = new vscode.EventEmitter<EnvState>();
  readonly onDidLoad = this._onDidLoad.event;

  private watchers: vscode.Disposable[] = [];
  private debounce: NodeJS.Timeout | undefined;
  private watchedRoot: string | undefined;

  private state: EnvState;
  lastLoadedAt = 0;

  constructor() {
    this.state = readEnvState(currentFolderPath());
    this.restartWatcher();
  }

  /**
   * Re-read from disk and publish.
   *
   * Every surface is driven from here rather than from `getChildren`, because
   * VS Code only calls `getChildren` while the view is visible — which would
   * freeze the status bar for the whole life of a window whose Explorer is on
   * another view.
   */
  load(): EnvState {
    this.state = readEnvState(currentFolderPath());
    this.lastLoadedAt = Date.now();
    this.restartWatcher();
    this._onDidLoad.fire(this.state);
    this._onDidChangeTreeData.fire();
    return this.state;
  }

  refresh(): void {
    this.load();
  }

  /**
   * Trailing-edge debounce. A switch rewrites `.env` and often the file it was
   * copied from, and the watcher reports each write separately.
   */
  scheduleLoad(delayMs = 200): void {
    if (this.debounce) {
      clearTimeout(this.debounce);
    }
    this.debounce = setTimeout(() => {
      this.debounce = undefined;
      this.load();
    }, delayMs);
  }

  get current(): EnvState {
    return this.state;
  }

  getTreeItem(element: EnvItem): vscode.TreeItem {
    return element;
  }

  getChildren(element?: EnvItem): EnvItem[] {
    if (element) {
      return [];
    }
    return this.buildRoot(this.state);
  }

  private buildRoot(state: EnvState): EnvItem[] {
    // An empty root is what lets viewsWelcome render its onboarding copy.
    if (state.environments.length === 0) {
      return state.error ? [this.errorItem(state.error)] : [];
    }

    const items: EnvItem[] = [];
    const status = this.statusItem(state);
    if (status) {
      items.push(status);
    }
    items.push(...state.environments.map(env => this.envItem(env)));
    return items;
  }

  /**
   * A headline row for the states where the list alone is misleading: nothing is
   * ticked, and without a reason for it that reads as a bug in the extension.
   */
  private statusItem(state: EnvState): EnvItem | undefined {
    const verdict = verdictFor(state);
    if (verdict !== 'unmatched' && verdict !== 'no-env-file') {
      return undefined;
    }

    const copy = verdictCopy(verdict, { current: state.current, count: state.environments.length });
    const item = new EnvItem('status', copy.label);
    item.description = copy.treeDescription;
    item.iconPath = icon(copy.icon, copy.color);
    item.tooltip = new vscode.MarkdownString(copy.detail);
    if (state.envFile) {
      item.contextValue = 'openable';
      item.filePath = state.envFile;
      item.command = { command: 'environment.openFile', title: `Open ${ENV_FILE}`, arguments: [item] };
    }
    return item;
  }

  private envItem(env: EnvFile): EnvItem {
    const item = new EnvItem(`env:${env.name}`, env.name);
    item.envName = env.name;
    item.filePath = env.file;
    item.description = env.isCurrent ? 'current' : undefined;
    item.iconPath = env.isCurrent ? icon('check', PASS) : icon('circle-outline');
    item.tooltip = new vscode.MarkdownString(
      env.isCurrent
        ? `\`.env\` matches \`.env.${env.name}\`. Click to re-apply it.`
        : `Switch to \`.env.${env.name}\`.`
    );
    item.contextValue = 'switchable openable';
    item.command = { command: 'environment.use', title: 'Use Environment', arguments: [item] };
    return item;
  }

  private errorItem(message: string): EnvItem {
    const item = new EnvItem('error', 'Folder unreadable');
    item.description = message;
    item.iconPath = icon('error', ERROR);
    item.tooltip = new vscode.MarkdownString(`This folder could not be listed: ${message}`);
    return item;
  }

  /**
   * Watch `.env*` in the open folder. Recreated only when the folder actually
   * changes, so an ordinary refresh does not tear down and rebuild the watcher —
   * which can drop events in the gap.
   */
  private restartWatcher(): void {
    const folder = currentFolder();
    if (folder?.uri.fsPath === this.watchedRoot && this.watchers.length > 0) {
      return;
    }
    this.watchedRoot = folder?.uri.fsPath;

    this.disposeWatchers();
    if (!folder) {
      return;
    }

    const watcher = vscode.workspace.createFileSystemWatcher(new vscode.RelativePattern(folder, '.env*'));
    this.watchers.push(
      watcher,
      watcher.onDidChange(() => this.scheduleLoad()),
      watcher.onDidCreate(() => this.scheduleLoad()),
      watcher.onDidDelete(() => this.scheduleLoad())
    );
  }

  private disposeWatchers(): void {
    for (const watcher of this.watchers) {
      watcher.dispose();
    }
    this.watchers = [];
  }

  dispose(): void {
    this.disposeWatchers();
    if (this.debounce) {
      clearTimeout(this.debounce);
    }
    this._onDidChangeTreeData.dispose();
    this._onDidLoad.dispose();
  }
}

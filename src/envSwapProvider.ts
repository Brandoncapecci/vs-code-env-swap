import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';

const EXCLUDED_ENV_FILES = new Set(['.env', '.env.example']);

export class EnvSwapProvider implements vscode.TreeDataProvider<EnvItem>, vscode.Disposable {
  private _onDidChangeTreeData = new vscode.EventEmitter<EnvItem | undefined | null | void>();
  readonly onDidChangeTreeData = this._onDidChangeTreeData.event;

  private watcher: vscode.FileSystemWatcher | undefined;
  private readonly rootPath: string | undefined;

  constructor() {
    this.rootPath = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
    if (this.rootPath) {
      this.setupWatcher();
    }
  }

  private setupWatcher(): void {
    const workspaceFolder = vscode.workspace.workspaceFolders![0];
    const pattern = new vscode.RelativePattern(workspaceFolder, '.env*');
    this.watcher = vscode.workspace.createFileSystemWatcher(pattern);
    this.watcher.onDidChange(() => this.refresh());
    this.watcher.onDidCreate(() => this.refresh());
    this.watcher.onDidDelete(() => this.refresh());
  }

  refresh(): void {
    this._onDidChangeTreeData.fire();
  }

  getTreeItem(element: EnvItem): vscode.TreeItem {
    return element;
  }

  getChildren(): EnvItem[] {
    if (!this.rootPath) {
      return [];
    }

    const environments = this.discoverEnvironments();
    const currentEnv = this.detectCurrentEnv(environments);
    return environments.map(env => new EnvItem(env, env === currentEnv));
  }

  private discoverEnvironments(): string[] {
    if (!this.rootPath) {
      return [];
    }

    try {
      return fs.readdirSync(this.rootPath)
        .filter(file => file.startsWith('.env.') && !EXCLUDED_ENV_FILES.has(file))
        .map(file => file.slice(5)) // Remove '.env.' prefix
        .sort((a, b) => a.localeCompare(b));
    } catch {
      return [];
    }
  }

  getCurrentEnv(): string | null {
    return this.detectCurrentEnv(this.discoverEnvironments());
  }

  private detectCurrentEnv(environments: string[]): string | null {
    if (!this.rootPath) {
      return null;
    }

    const envPath = path.join(this.rootPath, '.env');
    if (!fs.existsSync(envPath)) {
      return null;
    }

    const envContent = fs.readFileSync(envPath, 'utf-8');

    for (const env of environments) {
      const envFilePath = path.join(this.rootPath, `.env.${env}`);
      try {
        const envFileContent = fs.readFileSync(envFilePath, 'utf-8');
        if (envContent === envFileContent) {
          return env;
        }
      } catch {
        continue;
      }
    }

    return null;
  }

  dispose(): void {
    this.watcher?.dispose();
    this._onDidChangeTreeData.dispose();
  }
}

export class EnvItem extends vscode.TreeItem {
  public readonly isCurrent: boolean;

  constructor(
    public readonly envName: string,
    isCurrent: boolean
  ) {
    super(envName, vscode.TreeItemCollapsibleState.None);

    this.isCurrent = isCurrent;
    this.tooltip = isCurrent ? `Current environment: ${envName}` : `Switch to ${envName}`;
    this.iconPath = new vscode.ThemeIcon(
      isCurrent ? 'check' : 'circle-outline',
      isCurrent ? new vscode.ThemeColor('charts.green') : undefined
    );
    this.description = isCurrent ? '(current)' : undefined;
    this.contextValue = 'envItem';
    this.command = {
      command: 'envSwap.use',
      title: 'Use Environment',
      arguments: [this]
    };
  }
}

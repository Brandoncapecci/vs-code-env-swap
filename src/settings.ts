import * as vscode from 'vscode';

export const SECTION = 'environment';

export function config(resource?: vscode.Uri): vscode.WorkspaceConfiguration {
  return vscode.workspace.getConfiguration(SECTION, resource);
}

/**
 * The folder every decision is scoped to.
 *
 * Environments are discovered from a folder's root, so a multi-root window has
 * to pick one. The first folder is what the Explorer view sits under, so that
 * is the one this extension acts on.
 */
export function currentFolder(): vscode.WorkspaceFolder | undefined {
  return vscode.workspace.workspaceFolders?.[0];
}

export function currentFolderPath(): string | undefined {
  return currentFolder()?.uri.fsPath;
}

/**
 * Read a string setting, falling back when it is present but blank.
 *
 * An empty string is a real value in VS Code settings, so `get` alone would
 * hand back `''` for a key the user cleared rather than the default.
 */
function stringSetting(key: string, fallback: string, resource?: vscode.Uri): string {
  const value = config(resource).get<string>(key, fallback).trim();
  return value || fallback;
}

export function useCommand(resource?: vscode.Uri): string {
  return stringSetting('useCommand', 'npm run env:use', resource);
}

/** Empty means the sync button is deliberately hidden. */
export function syncCommand(resource?: vscode.Uri): string {
  return config(resource).get<string>('syncCommand', '').trim();
}

export function sourceAfterUse(resource?: vscode.Uri): boolean {
  return config(resource).get<boolean>('sourceAfterUse', true);
}

export function showStatusBar(): boolean {
  return config().get<boolean>('statusBar', true);
}

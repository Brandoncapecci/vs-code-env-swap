import * as vscode from 'vscode';
import { sourceAfterUse, useCommand } from './settings';

const TERMINAL_NAME = 'Environment';

/**
 * Reuse the extension's own terminal so switching twice does not leave a stack
 * of panels behind, but never borrow one the user is working in.
 */
function getOrCreateTerminal(cwd: string): vscode.Terminal {
  return (
    vscode.window.terminals.find(terminal => terminal.name === TERMINAL_NAME) ??
    vscode.window.createTerminal({ name: TERMINAL_NAME, cwd })
  );
}

/**
 * Quote a value that is about to be interpolated into a shell command line.
 *
 * Environment names come from file names, which can contain spaces and shell
 * metacharacters. Names that are already a single safe token are passed through
 * unquoted, so the common case produces exactly the command a user would type.
 */
export function quoteArg(value: string): string {
  return /^[A-Za-z0-9._-]+$/.test(value) ? value : `'${value.replace(/'/g, `'\\''`)}'`;
}

/**
 * Send a command to the Environment terminal.
 *
 * Throws rather than returning a flag: every caller is wrapped by `guarded`,
 * which puts the message in front of the user.
 */
export function runInTerminal(command: string, workspaceRoot: string | undefined): void {
  if (!workspaceRoot) {
    throw new Error('Open a workspace folder first.');
  }
  const terminal = getOrCreateTerminal(workspaceRoot);
  terminal.show();
  terminal.sendText(command);
}

/**
 * Switch to an environment.
 *
 * The trailing `source .env` exports the new values into the terminal itself,
 * which is what makes the switch take effect for commands typed afterwards. It
 * is POSIX-shell syntax, hence the setting for anyone on PowerShell or fish.
 */
export function runUseCommand(name: string, workspaceRoot: string | undefined): void {
  const base = `${useCommand()} ${quoteArg(name)}`;
  runInTerminal(sourceAfterUse() ? `${base} && source .env` : base, workspaceRoot);
}

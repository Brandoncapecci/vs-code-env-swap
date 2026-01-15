"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.activate = activate;
exports.deactivate = deactivate;
const vscode = __importStar(require("vscode"));
const envSwapProvider_1 = require("./envSwapProvider");
const TERMINAL_NAME = 'Environment';
function getConfig() {
    const config = vscode.workspace.getConfiguration('environment');
    return {
        useCommand: config.get('useCommand') || 'npm run env:use',
        syncCommand: config.get('syncCommand') || '',
    };
}
function getWorkspaceRoot() {
    return vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
}
function getOrCreateTerminal() {
    return vscode.window.terminals.find(t => t.name === TERMINAL_NAME)
        ?? vscode.window.createTerminal(TERMINAL_NAME);
}
function runInTerminal(command) {
    if (!getWorkspaceRoot()) {
        vscode.window.showErrorMessage('Please open a workspace folder first.');
        return false;
    }
    const terminal = getOrCreateTerminal();
    terminal.show();
    terminal.sendText(command);
    return true;
}
function runUseCommand(envName) {
    const { useCommand } = getConfig();
    runInTerminal(`${useCommand} ${envName} && source .env`);
}
function activate(context) {
    const provider = new envSwapProvider_1.EnvSwapProvider();
    // Status bar item
    const statusBarItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 100);
    statusBarItem.command = 'envSwap.showQuickPick';
    function updateStatusBar() {
        const currentEnv = provider.getCurrentEnv();
        if (currentEnv) {
            statusBarItem.text = `$(database) ${currentEnv}`;
            statusBarItem.tooltip = `Current environment: ${currentEnv} (click to switch)`;
            statusBarItem.show();
        }
        else {
            statusBarItem.hide();
        }
    }
    // Update status bar when tree data changes
    provider.onDidChangeTreeData(() => updateStatusBar());
    updateStatusBar();
    context.subscriptions.push(vscode.window.createTreeView('envSwapView', {
        treeDataProvider: provider,
        showCollapseAll: false
    }), provider, statusBarItem, vscode.commands.registerCommand('envSwap.use', (item) => {
        if (item) {
            runUseCommand(item.envName);
        }
    }), vscode.commands.registerCommand('envSwap.sync', () => {
        const { syncCommand } = getConfig();
        if (syncCommand) {
            runInTerminal(syncCommand);
        }
    }), vscode.commands.registerCommand('envSwap.showQuickPick', async () => {
        const items = provider.getChildren();
        if (items.length === 0) {
            vscode.window.showInformationMessage('No environments found.');
            return;
        }
        const selected = await vscode.window.showQuickPick(items.map(item => ({
            label: item.envName,
            description: item.isCurrent ? '(current)' : undefined,
        })), { placeHolder: 'Select environment' });
        if (selected) {
            runUseCommand(selected.label);
        }
    }));
}
function deactivate() { }
//# sourceMappingURL=extension.js.map
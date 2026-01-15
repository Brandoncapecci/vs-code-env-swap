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
exports.EnvItem = exports.EnvSwapProvider = void 0;
const vscode = __importStar(require("vscode"));
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const EXCLUDED_ENV_FILES = new Set(['.env', '.env.example']);
class EnvSwapProvider {
    _onDidChangeTreeData = new vscode.EventEmitter();
    onDidChangeTreeData = this._onDidChangeTreeData.event;
    watcher;
    rootPath;
    constructor() {
        this.rootPath = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
        if (this.rootPath) {
            this.setupWatcher();
        }
    }
    setupWatcher() {
        const workspaceFolder = vscode.workspace.workspaceFolders[0];
        const pattern = new vscode.RelativePattern(workspaceFolder, '.env*');
        this.watcher = vscode.workspace.createFileSystemWatcher(pattern);
        this.watcher.onDidChange(() => this.refresh());
        this.watcher.onDidCreate(() => this.refresh());
        this.watcher.onDidDelete(() => this.refresh());
    }
    refresh() {
        this._onDidChangeTreeData.fire();
    }
    getTreeItem(element) {
        return element;
    }
    getChildren() {
        if (!this.rootPath) {
            return [];
        }
        const environments = this.discoverEnvironments();
        const currentEnv = this.detectCurrentEnv(environments);
        return environments.map(env => new EnvItem(env, env === currentEnv));
    }
    discoverEnvironments() {
        if (!this.rootPath) {
            return [];
        }
        try {
            return fs.readdirSync(this.rootPath)
                .filter(file => file.startsWith('.env.') && !EXCLUDED_ENV_FILES.has(file))
                .map(file => file.slice(5)) // Remove '.env.' prefix
                .sort((a, b) => a.localeCompare(b));
        }
        catch {
            return [];
        }
    }
    getCurrentEnv() {
        return this.detectCurrentEnv(this.discoverEnvironments());
    }
    detectCurrentEnv(environments) {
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
            }
            catch {
                continue;
            }
        }
        return null;
    }
    dispose() {
        this.watcher?.dispose();
        this._onDidChangeTreeData.dispose();
    }
}
exports.EnvSwapProvider = EnvSwapProvider;
class EnvItem extends vscode.TreeItem {
    envName;
    isCurrent;
    constructor(envName, isCurrent) {
        super(envName, vscode.TreeItemCollapsibleState.None);
        this.envName = envName;
        this.isCurrent = isCurrent;
        this.tooltip = isCurrent ? `Current environment: ${envName}` : `Switch to ${envName}`;
        this.iconPath = new vscode.ThemeIcon(isCurrent ? 'check' : 'circle-outline', isCurrent ? new vscode.ThemeColor('charts.green') : undefined);
        this.description = isCurrent ? '(current)' : undefined;
        this.contextValue = 'envItem';
        this.command = {
            command: 'envSwap.use',
            title: 'Use Environment',
            arguments: [this]
        };
    }
}
exports.EnvItem = EnvItem;
//# sourceMappingURL=envSwapProvider.js.map
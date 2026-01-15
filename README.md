# Environment

Quickly switch between environment configurations in VS Code.

## Features

- **Environment Switcher** - Click an environment in the sidebar to switch
- **Status Bar** - Shows current environment, click to quick switch
- **Auto-detection** - Detects current environment by comparing `.env` with `.env.*` files
- **Sync Button** - Pull latest environment variables from 1Password (configurable)

## Setup

1. Create `.env.*` files in your workspace root (e.g., `.env.staging`, `.env.prod`)
2. The extension auto-discovers all `.env.*` files (excludes `.env` and `.env.example`)
3. Click an environment to switch - runs your configured command

## Settings

| Setting | Default | Description |
|---------|---------|-------------|
| `environment.useCommand` | `npm run env:use` | Command to switch environments. Environment name is appended. |
| `environment.syncCommand` | `npm run env:sync` | Command to sync environments. Leave empty to hide sync button. |

## How It Works

1. Scans workspace for `.env.*` files
2. Compares `.env` contents against each `.env.*` to detect current environment
3. On switch, runs: `{useCommand} {envName} && source .env`

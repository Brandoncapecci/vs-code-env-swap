# Environment Hotswap

Switch between `.env.*` configurations from the sidebar, and see at a glance which one you are on. Read from disk on every change, never cached.

## Why

Which environment a project is pointed at lives in one untracked file, `.env`, and nothing displays it. The usual way to find out — open the file and recognise a URL — is a guess, and getting it wrong means running a migration against the wrong database.

This extension answers the question by comparing `.env` against every `.env.*` candidate. When it matches one, that is the environment you are on, as a fact rather than a memory. When it matches none, it says so instead of quietly showing nothing.

## Using it

1. Create `.env.*` files in your workspace root, e.g. `.env.staging`, `.env.prod`.
2. Click one in the **Environment** view, or click the status bar item to pick from a list.
3. The extension runs `{useCommand} {name} && source .env` in a dedicated terminal.

Template files — `.env.example`, `.env.sample`, `.env.template`, `.env.dist`, `.env.defaults` — are never offered, because switching to one would overwrite a working `.env` with placeholders.

## What the view says

| | Meaning |
|---|---|
| `staging` *current* | `.env` matches `.env.staging`. |
| **Modified .env** | `.env` matches no candidate — hand-edited since the last switch, or written by something else. Amber status bar. |
| **No .env** | Environments exist but nothing has been written yet. Amber status bar. |
| *(empty view)* | No `.env.*` files in this folder. The status bar stays out of the way. |

Comparison ignores line endings and trailing blank lines, so an editor that adds a final newline does not turn a correct switch into **Modified .env**.

## Settings

| Setting | Default | Description |
|---|---|---|
| `environment.useCommand` | `npm run env:use` | Command that switches environments. The name is appended. |
| `environment.syncCommand` | `npm run env:sync` | Command that pulls environment files from your source of truth. Empty hides the sync button. |
| `environment.sourceAfterUse` | `true` | Append `&& source .env` so the values apply to the terminal itself. POSIX-shell syntax — turn off on PowerShell, cmd, or fish. |
| `environment.statusBar` | `true` | Show the current environment in the status bar. |

`useCommand` and `syncCommand` are shell commands, so they are ignored from an untrusted workspace — a repo you have not trusted cannot make the sidebar run something of its choosing.

## Commands

| Command | |
|---|---|
| **Environment: Switch Environment** | Quick pick over every environment. Bound to the status bar item. |
| **Environment: Sync Environments** | Runs `syncCommand`. |
| **Environment: Re-read Now** | Forces a re-read; the folder is watched, so this is rarely needed. |

## How it works

`.env*` in the workspace root is watched, and the reading is refreshed on file change, on window focus, and on a settings change — in a single pass over the folder, so painting the tree and the status bar does not read every candidate twice. Nothing is cached between reads: the switch happens in a terminal, outside anything the editor would otherwise notice.

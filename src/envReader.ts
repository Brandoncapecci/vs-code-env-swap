import * as fs from 'fs';
import * as path from 'path';

/**
 * Core data layer. Deliberately free of any `vscode` import so it can be
 * exercised directly under plain node.
 *
 * Nothing here is memoized. Every call reads from disk, because `.env` is
 * rewritten by a command running in a terminal — outside anything the editor
 * knows about — and a cached answer would keep claiming the old environment.
 */

export const ENV_FILE = '.env';
export const ENV_PREFIX = '.env.';

/**
 * Suffixes that name a template rather than an environment.
 *
 * These files exist to be copied and filled in, so offering them as something
 * to switch *to* would overwrite a working `.env` with placeholders.
 */
const TEMPLATE_SUFFIXES = new Set(['example', 'sample', 'template', 'dist', 'defaults']);

export interface EnvFile {
  /** The part after `.env.`, e.g. `staging`. */
  name: string;
  /** Absolute path of the `.env.<name>` file. */
  file: string;
  isCurrent: boolean;
}

export type EnvVerdict =
  /** No folder is open, so there is nothing to read. */
  | 'no-workspace'
  /** A folder is open but declares no `.env.*` files. */
  | 'no-environments'
  /** `.env` matches exactly one `.env.*`. */
  | 'current'
  /** `.env` exists but matches nothing — hand-edited, or from elsewhere. */
  | 'unmatched'
  /** Environments exist but no `.env` has been written yet. */
  | 'no-env-file';

export interface EnvState {
  workspaceRoot: string | undefined;
  environments: EnvFile[];
  /** Name of the environment `.env` currently matches. */
  current: string | undefined;
  /** Absolute path of `.env`, when it exists. */
  envFile: string | undefined;
  /** Set when the folder could not be listed at all. */
  error: string | undefined;
  readAt: Date;
}

/**
 * Compare two env files as the shell would see them.
 *
 * Byte equality is too strict: an editor that adds a trailing newline, or a
 * checkout that normalizes line endings, would make a correctly switched `.env`
 * report as "modified". Nothing else is normalized — a real difference in any
 * value has to keep counting as a difference.
 */
function normalize(contents: string): string {
  return contents.replace(/\r\n/g, '\n').replace(/\n+$/, '');
}

function readIfPresent(file: string): string | undefined {
  try {
    return fs.readFileSync(file, 'utf-8');
  } catch {
    return undefined;
  }
}

/**
 * List the switchable environments in a folder.
 *
 * Directories are skipped: a `.env.d/` would otherwise show up as an
 * environment whose file cannot be read.
 */
function discover(root: string): string[] {
  return fs
    .readdirSync(root, { withFileTypes: true })
    .filter(entry => entry.isFile() || entry.isSymbolicLink())
    .map(entry => entry.name)
    .filter(name => name.startsWith(ENV_PREFIX) && name.length > ENV_PREFIX.length)
    .map(name => name.slice(ENV_PREFIX.length))
    .filter(suffix => !TEMPLATE_SUFFIXES.has(suffix.toLowerCase()))
    .sort((a, b) => a.localeCompare(b));
}

/**
 * Everything the UI needs, from one pass over the folder.
 *
 * Detection and listing used to be separate scans, so painting the tree and the
 * status bar read every `.env.*` file twice for one answer.
 */
export function readEnvState(workspaceRoot: string | undefined): EnvState {
  const readAt = new Date();
  if (!workspaceRoot) {
    return { workspaceRoot, environments: [], current: undefined, envFile: undefined, error: undefined, readAt };
  }

  let names: string[];
  try {
    names = discover(workspaceRoot);
  } catch (err) {
    return {
      workspaceRoot,
      environments: [],
      current: undefined,
      envFile: undefined,
      error: (err as Error).message,
      readAt,
    };
  }

  const envPath = path.join(workspaceRoot, ENV_FILE);
  const active = readIfPresent(envPath);
  const target = active === undefined ? undefined : normalize(active);

  let current: string | undefined;
  const environments = names.map<EnvFile>(name => {
    const file = path.join(workspaceRoot, `${ENV_PREFIX}${name}`);
    // Once a match is found the rest still have to be listed, but they no
    // longer have to be read.
    const contents = current === undefined && target !== undefined ? readIfPresent(file) : undefined;
    const isCurrent = contents !== undefined && normalize(contents) === target;
    if (isCurrent) {
      current = name;
    }
    return { name, file, isCurrent };
  });

  return {
    workspaceRoot,
    environments,
    current,
    envFile: active === undefined ? undefined : envPath,
    error: undefined,
    readAt,
  };
}

export function verdictFor(state: EnvState): EnvVerdict {
  if (!state.workspaceRoot) {
    return 'no-workspace';
  }
  if (state.environments.length === 0) {
    return 'no-environments';
  }
  if (state.current) {
    return 'current';
  }
  return state.envFile ? 'unmatched' : 'no-env-file';
}

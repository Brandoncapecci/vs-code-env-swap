import { EnvVerdict } from './envReader';

/**
 * The single source of truth for how every state is worded and coloured.
 *
 * The tree, the status bar, and the quick pick all describe the same reading;
 * wording each of them at its own call site is how they drift apart. One
 * exhaustive, `default`-less switch means adding a verdict is a compile error
 * until every surface handles it.
 */

// The chart palette renders as unambiguous green/yellow/blue across themes;
// the problems-icon tokens can come through near-white in some dark themes,
// which loses the whole point of colour-coding a warning.
export const PASS = 'charts.green';
export const ERROR = 'charts.red';
export const WARN = 'charts.yellow';

export interface CopyContext {
  current?: string;
  count: number;
}

export interface EnvCopy {
  /** Sentence case: the coloured icon already carries the alarm. */
  label: string;
  icon: string;
  color?: string;
  background?: 'warning';
  /** Dimmed text after the tree label. */
  treeDescription?: string;
  /** Status bar text, excluding the icon. Empty means: show nothing at all. */
  statusText: string;
  /** A full sentence for tooltips. */
  detail: string;
  /** What clicking the headline should do. */
  command: string;
}

export function verdictCopy(verdict: EnvVerdict, ctx: CopyContext): EnvCopy {
  switch (verdict) {
    case 'current':
      return {
        label: ctx.current ?? '',
        icon: 'database',
        color: PASS,
        treeDescription: 'current',
        statusText: ctx.current ?? '',
        detail: `\`.env\` matches \`.env.${ctx.current}\`.`,
        command: 'environment.switch',
      };

    case 'unmatched':
      return {
        label: 'Modified .env',
        icon: 'warning',
        color: WARN,
        background: 'warning',
        treeDescription: 'matches no environment',
        statusText: 'Modified .env',
        detail:
          '`.env` does not match any `.env.*` file. It has been edited by hand since the last switch, or it came from somewhere else — so which environment you are on is not knowable from disk.',
        command: 'environment.switch',
      };

    case 'no-env-file':
      return {
        label: 'No .env',
        icon: 'circle-slash',
        color: WARN,
        background: 'warning',
        treeDescription: `${ctx.count} available`,
        statusText: 'No .env',
        detail: 'No `.env` file has been written yet. Pick an environment to create one.',
        command: 'environment.switch',
      };

    // Nothing to switch between, so the ambient surfaces stay out of the way and
    // the view's welcome content does the talking.
    case 'no-environments':
    case 'no-workspace':
      return {
        label: 'No environments',
        icon: 'circle-outline',
        statusText: '',
        detail: 'No `.env.*` files were found in this folder.',
        command: 'environment.switch',
      };
  }
}

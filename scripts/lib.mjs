/**
 * Helpers shared by scaffold.mjs and validate.mjs. Node standard library only.
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

export const skillDir = join(dirname(fileURLToPath(import.meta.url)), '..');
export const templateDir = join(skillDir, 'assets', 'template');
export const localesDir = join(skillDir, 'assets', 'locales');
export const versions = JSON.parse(readFileSync(join(skillDir, 'assets', 'versions.json'), 'utf8'));

export const MANIFEST = '.scaffold.json';

/** Generated files the agentic review may edit without asking (references/agentic-review.md). */
export const AGENT_EDITABLE = new Set([
  'README.md',
  'src/index.html',
  'src/app/features/home/doc.md',
  'src/app/features/home/home.routes.ts',
  'src/app/features/home/pages/home-page.html',
]);

export const slash = (path) => path.split(sep).join('/');

/** Relative paths (with "/") of every file below a folder, sorted. */
export function listFiles(root) {
  const found = [];
  const visit = (folder) => {
    for (const entry of readdirSync(folder, { withFileTypes: true })) {
      if (entry.name === 'node_modules') continue;
      const path = join(folder, entry.name);
      if (entry.isDirectory()) visit(path);
      else found.push(slash(relative(root, path)));
    }
  };
  visit(root);
  return found.sort();
}

export function languages() {
  return readdirSync(localesDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
}

export function strings(language) {
  return JSON.parse(readFileSync(join(localesDir, language, 'strings.json'), 'utf8'));
}

/** Every file the template writes for a language: [{ path, source }]. */
export function templateFiles(language) {
  const localeDir = join(localesDir, language);
  return [
    ...listFiles(templateDir).map((path) => ({ path, source: join(templateDir, path) })),
    ...listFiles(localeDir)
      .filter((path) => path !== 'strings.json')
      .map((path) => ({ path, source: join(localeDir, path) })),
  ].sort((a, b) => a.path.localeCompare(b.path, 'en'));
}

/** The line of the home doc.md that validate.mjs --record rewrites. */
export const VERIFICATION_LINE = /^- <!-- verification -->.*$/m;

/**
 * Line endings are normalized so that Git's autocrlf does not look like an edit, and the
 * verification line is ignored because the validator itself writes it.
 */
export function hashFile(path) {
  const text = readFileSync(path, 'utf8').replace(/\r\n/g, '\n').replace(VERIFICATION_LINE, '');
  return createHash('sha256').update(text).digest('hex');
}

/**
 * Runs npm or npx. Windows needs a shell for the .cmd shims, so callers must only pass
 * constants or values already validated against a strict pattern.
 */
export function run(command, args, options = {}) {
  const base = { ...options, env: { ...process.env, NG_CLI_ANALYTICS: 'false' } };
  return process.platform === 'win32'
    ? spawnSync([command, ...args].join(' '), { ...base, shell: true })
    : spawnSync(command, args, base);
}

export function nodeIsSupported(version = process.versions.node) {
  const [major, minor] = version.split('.').map(Number);
  return (major === 20 && minor >= 19) || (major === 22 && minor >= 12) || major >= 24;
}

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
const featureDir = join(skillDir, 'assets', 'feature');
const withFeaturesDir = join(skillDir, 'assets', 'with-features');
export const versions = JSON.parse(readFileSync(join(skillDir, 'assets', 'versions.json'), 'utf8'));

export const MANIFEST = '.scaffold.json';

/** Generated files the agentic review may edit without asking (references/agentic-review.md). */
const AGENT_EDITABLE = [
  /^README\.md$/,
  /^src\/index\.html$/,
  /^src\/app\/layout\/app-header\.html$/,
  /^src\/app\/features\/([^/]+)\/(doc\.md|\1\.routes\.ts|pages\/[^/]+\.html)$/,
];

export const isAgentEditable = (path) => AGENT_EDITABLE.some((pattern) => pattern.test(path));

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

const entries = (root, prefix = '') =>
  listFiles(root).map((path) => ({ path: `${prefix}${path}`, source: join(root, path) }));

export const titleCase = (name) =>
  name
    .split('-')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');

function featureFiles(language, feature) {
  const folder = `src/app/features/${feature.name}`;
  const values = {
    FEATURE_NAME: feature.name,
    FEATURE_PATH: feature.path,
    FEATURE_TITLE: feature.title,
    FEATURE_CLASS: titleCase(feature.name).replaceAll(' ', ''),
    FEATURE_CONSTANT: feature.name.replaceAll('-', '_').toUpperCase(),
    FEATURE_MESSAGE: strings(language).featureMessage,
  };
  return [
    ['routes.ts', `${folder}/${feature.name}.routes.ts`],
    ['page.ts', `${folder}/pages/${feature.name}-page.ts`],
    ['page.html', `${folder}/pages/${feature.name}-page.html`],
    [`doc.${language}.md`, `${folder}/doc.md`],
  ].map(([file, path]) => ({ path, source: join(featureDir, file), values }));
}

/**
 * Every file the generator writes: [{ path, source, values? }]. With features, the files in
 * assets/with-features replace the base ones and add the layout.
 */
export function templateFiles(language, features = []) {
  const files = new Map();
  const add = (list) => list.forEach((entry) => files.set(entry.path, entry));
  add(entries(templateDir));
  add(entries(join(localesDir, language)).filter(({ path }) => path !== 'strings.json'));
  if (features.length) add(entries(withFeaturesDir));
  for (const feature of features) add(featureFiles(language, feature));
  return [...files.values()].sort((a, b) => a.path.localeCompare(b.path, 'en'));
}

/** The line of a feature doc.md that validate.mjs --record rewrites. */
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
 * Runs npm, npx or Node itself. Windows needs a shell for the npm and npx .cmd shims, so callers
 * must only pass them constants or values already validated against a strict pattern. Node
 * (process.execPath) runs without a shell, so its arguments may contain any path.
 */
export function run(command, args, options = {}) {
  const base = { ...options, env: { ...process.env, NG_CLI_ANALYTICS: 'false' } };
  return process.platform === 'win32' && command !== process.execPath
    ? spawnSync([command, ...args].join(' '), { ...base, shell: true })
    : spawnSync(command, args, base);
}

export function nodeIsSupported(version = process.versions.node) {
  const [major, minor] = version.split('.').map(Number);
  return (major === 20 && minor >= 19) || (major === 22 && minor >= 12) || major >= 24;
}

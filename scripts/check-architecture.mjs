#!/usr/bin/env node
/**
 * Checks the structure, dependency and naming rules of ONE Angular module.
 *
 * Usage (at the Angular project root):
 *   node check-architecture.mjs src/app/features/<module>
 *        [--naming=project] [--app <app folder>] [--tsconfig <file>]
 *
 * Output: ERROR/WARNING lines; exit code 1 if there is any ERROR, 2 if the usage is invalid.
 * Uses only the Node standard library.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';

const LAYERS = ['pages', 'ui', 'data-access', 'domain'];
const ALLOWED = {
  pages: ['pages', 'ui', 'data-access', 'domain', 'public-api'],
  ui: ['ui', 'domain'],
  'data-access': ['data-access', 'domain'],
  domain: ['domain'],
  'public-api': ['ui', 'data-access', 'domain'],
  root: ['pages', 'ui', 'data-access', 'domain', 'root', 'public-api'],
};
const PLACEHOLDERS = new Set(['.gitkeep', '.keep', '.gitignore', '.ds_store', 'thumbs.db']);
const DATA_ACCESS_SUFFIX = /-(api|store|repository|mapper|dto|guard|resolver|interceptor|token)$/;

const options = { naming: 'skill' };
const positional = [];
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i++) {
  if (!argv[i].startsWith('--')) {
    positional.push(argv[i]);
    continue;
  }
  const [flag, inline] = argv[i].slice(2).split('=');
  options[flag] = inline ?? argv[++i];
}

function usage(message) {
  console.error(message);
  console.error('usage: node check-architecture.mjs src/app/features/<module> [--naming=project] [--app folder] [--tsconfig file]');
  process.exit(2);
}

if (!positional[0]) usage('missing the module folder');
const moduleDir = resolve(positional[0]);
if (!existsSync(moduleDir) || !statSync(moduleDir).isDirectory()) usage(`folder not found: ${moduleDir}`);

const moduleName = basename(moduleDir);
const featuresDir = dirname(moduleDir);
const appDir = resolve(options.app ?? dirname(featuresDir));
const checkNames = options.naming !== 'project';

const slash = (p) => p.split(sep).join('/');
const show = (p) => slash(relative(appDir, p)) || '.';
const errors = [];
const warnings = [];
const err = (rule, path, msg) => errors.push(`ERROR    [${rule}] ${show(path)}: ${msg}`);
const warn = (rule, path, msg) => warnings.push(`WARNING  [${rule}] ${show(path)}: ${msg}`);

function walk(dir, files = [], dirs = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules') continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      dirs.push(path);
      walk(path, files, dirs);
    } else files.push(path);
  }
  return { files, dirs };
}

const STRING_OR_COMMENT =
  /("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\[\s\S]|[^`\\])*`)|\/\/[^\n]*|\/\*[\s\S]*?\*\//g;

/** Removes comments while respecting strings (an "@/*" alias does not open a comment). */
function stripComments(source) {
  return source.replace(STRING_OR_COMMENT, (match, literal) => literal ?? ' ');
}

/** Code without comments or string contents. */
function stripText(source) {
  return source.replace(STRING_OR_COMMENT, (match, literal) => (literal ? "''" : ' '));
}

function hasPendingMark(source, file) {
  const comments = [...source.matchAll(/<!--[\s\S]*?-->/g)].map((m) => m[0]);
  if (!file.endsWith('.html')) {
    for (const m of source.matchAll(STRING_OR_COMMENT)) if (!m[1]) comments.push(m[0]);
  }
  return comments.some((comment) => /\b(TODO|FIXME)\b/.test(comment));
}

function readJson(path) {
  const text = stripComments(readFileSync(path, 'utf8')).replace(
    /("(?:\\.|[^"\\])*")|,(?=\s*[}\]])/g,
    (match, literal) => literal ?? '',
  );
  return JSON.parse(text);
}

function findUp(name, from) {
  let current = from;
  for (;;) {
    const candidate = join(current, name);
    if (existsSync(candidate)) return candidate;
    if (current === dirname(current)) return null;
    current = dirname(current);
  }
}

function loadAliases(path, seen = new Set()) {
  if (!path || !existsSync(path) || seen.has(path)) return [];
  seen.add(path);
  let config;
  try {
    config = readJson(path);
  } catch (error) {
    warn('tsconfig', path, `could not read it (${error.message}); aliases ignored`);
    return [];
  }
  const compiler = config.compilerOptions ?? {};
  if (compiler.paths) {
    const base = resolve(dirname(path), compiler.baseUrl ?? '.');
    return Object.entries(compiler.paths).map(([key, targets]) => ({ key, target: resolve(base, targets[0]) }));
  }
  const parents = [config.extends ?? []].flat().filter((p) => p.startsWith('.'));
  for (const parent of parents) {
    const file = resolve(dirname(path), parent.endsWith('.json') ? parent : `${parent}.json`);
    const aliases = loadAliases(file, seen);
    if (aliases.length) return aliases;
  }
  return [];
}

const tsconfigPath = options.tsconfig ? resolve(options.tsconfig) : findUp('tsconfig.json', appDir);
const aliases = loadAliases(tsconfigPath);

/** Absolute path (without extension) for an internal import; null for an external package. */
function resolveImport(spec, fromFile) {
  if (spec.startsWith('.')) return resolve(dirname(fromFile), spec);
  for (const { key, target } of aliases) {
    const star = key.indexOf('*');
    if (star === -1) {
      if (spec === key) return target;
    } else if (spec.startsWith(key.slice(0, star)) && spec.endsWith(key.slice(star + 1))) {
      const middle = spec.slice(star, spec.length - (key.length - star - 1));
      return resolve(target.replace('*', middle));
    }
  }
  if (spec.startsWith('src/')) {
    const root = findUp('src', appDir);
    if (root) return resolve(dirname(root), spec);
  }
  return null;
}

function importsOf(source) {
  const found = [];
  const statement = /\b(import|export)\b(\s+type\b)?([^'";]*?)\bfrom\s*['"]([^'"\n]+)['"]/g;
  for (const m of source.matchAll(statement)) {
    const named = /^\s*\{([\s\S]*)\}\s*$/.exec(m[3]);
    const allInline = named && named[1].split(',').map((s) => s.trim()).filter(Boolean).every((s) => s.startsWith('type '));
    found.push({ spec: m[4], typeOnly: Boolean(m[2]) || Boolean(allInline) });
  }
  for (const m of source.matchAll(/\bimport\s*\(\s*['"]([^'"\n]+)['"]\s*\)|\bimport\s+['"]([^'"\n]+)['"]/g)) {
    found.push({ spec: m[1] ?? m[2], typeOnly: false });
  }
  return found;
}

const within = (path, dir) => path === dir || path.startsWith(dir + sep);

function layerOf(path) {
  const parts = slash(relative(moduleDir, path)).split('/');
  if (LAYERS.includes(parts[0])) return parts[0];
  return /^public-api(\.ts)?$/.test(parts[0]) ? 'public-api' : 'root';
}

const { files, dirs } = walk(moduleDir);
const sources = files.filter((f) => f.endsWith('.ts') && !f.endsWith('.d.ts'));
const production = sources.filter((f) => !f.endsWith('.spec.ts'));

// ---------- structure ----------
for (const dir of dirs) {
  const inside = walk(dir).files;
  if (inside.length === 0) err('empty-folder', dir, 'folder without files; remove it');
  else if (inside.every((f) => PLACEHOLDERS.has(basename(f).toLowerCase()))) {
    err('empty-folder', dir, 'folder with only a placeholder; remove it');
  }
}
for (const file of files) {
  if (PLACEHOLDERS.has(basename(file).toLowerCase())) err('placeholder', file, 'placeholder file; remove it');
}
for (const file of sources) {
  const code = stripComments(readFileSync(file, 'utf8')).replace(/export\s*\{\s*\}\s*;?/g, '').trim();
  if (!code) err('placeholder', file, 'TypeScript file without code');
}

for (const entry of readdirSync(moduleDir, { withFileTypes: true })) {
  const path = join(moduleDir, entry.name);
  if (entry.isDirectory()) {
    if (!LAYERS.includes(entry.name)) err('layer', path, `unknown folder; use only ${LAYERS.join(', ')}`);
  } else if (!/\.routes(\.spec)?\.ts$|^public-api\.ts$|^doc\.md$/.test(entry.name) && !PLACEHOLDERS.has(entry.name.toLowerCase())) {
    warn('layer', path, 'file at the module root; move it into a layer');
  }
}
for (const dir of dirs) {
  if (slash(relative(moduleDir, dir)).split('/').length === 2) warn('subfolder', dir, 'layers should be flat');
}
for (const layer of LAYERS) {
  const dir = join(moduleDir, layer);
  if (existsSync(dir) && walk(dir).files.filter((f) => f.endsWith('.ts') && !f.endsWith('.spec.ts')).length > 20) {
    warn('size', dir, 'more than 20 files; consider splitting the module');
  }
}

const routesFile = checkNames
  ? files.find((f) => f === join(moduleDir, `${moduleName}.routes.ts`))
  : files.find((f) => dirname(f) === moduleDir && f.endsWith('.routes.ts'));
if (!routesFile) err('required', moduleDir, `missing ${checkNames ? moduleName : '<module>'}.routes.ts at the root`);

const docFile = join(moduleDir, 'doc.md');
if (!existsSync(docFile)) err('required', moduleDir, 'missing doc.md at the root');
else {
  const doc = readFileSync(docFile, 'utf8');
  // "<preencher" is the marker in its Portuguese form: doc.md may be written in Portuguese
  const pending = (doc.match(/<(?:fill in|preencher)/g) ?? []).length;
  if (!doc.trim()) err('doc', docFile, 'empty doc.md');
  if (pending) err('doc', docFile, `${pending} <fill in: …> field(s) left to fill in`);
}

// ---------- dependencies and content ----------
const importedModules = new Set();

for (const file of sources) {
  const raw = readFileSync(file, 'utf8');
  const code = stripComments(raw);
  const layer = layerOf(file);
  const isSpec = file.endsWith('.spec.ts');

  for (const { spec, typeOnly } of importsOf(code)) {
    const target = resolveImport(spec, file);
    if (!target) {
      if (!isSpec) checkPackage(layer, spec, file);
      continue;
    }
    if (within(target, moduleDir)) {
      if (isSpec) continue;
      const targetLayer = layerOf(target);
      const typeException = layer === 'ui' && targetLayer === 'data-access' && typeOnly;
      if (!ALLOWED[layer].includes(targetLayer) && !typeException) {
        err('dependency', file, `${layer} cannot import ${targetLayer} ("${spec}")`);
      }
    } else if (within(target, featuresDir)) {
      const other = slash(relative(featuresDir, target)).split('/')[0];
      importedModules.add(other);
      if (!isPublicApi(target, join(featuresDir, other))) {
        err('module', file, `imports internals of module "${other}" ("${spec}"); use its public-api.ts`);
      }
      if (layer === 'domain') err('dependency', file, `domain imports another module ("${spec}")`);
    } else if (layer === 'domain' && within(target, join(appDir, 'core'))) {
      err('dependency', file, `domain imports core ("${spec}")`);
    }
  }

  if (isSpec) continue;
  if (['domain', 'ui', 'pages'].includes(layer) && /\bHttpClient\b/.test(code)) {
    err('http', file, `HttpClient in ${layer}; HTTP belongs in data-access`);
  }
  const bare = stripText(raw);
  if (['domain', 'ui', 'pages'].includes(layer)) {
    const direct = /\b(localStorage|sessionStorage|indexedDB|XMLHttpRequest)\b|(?<![.\w])fetch\s*\(/.exec(bare);
    if (direct) err('data-access', file, `${direct[1] ?? 'fetch'} in ${layer}; data access belongs in data-access`);
  }
  if (/catchError\s*\(\s*(?:\([^()]*\)|\w+)\s*=>\s*of\s*(?:<[^()]*>)?\s*\(\s*\[\s*\]\s*\)/.test(code)) {
    warn('error-handling', file, 'error turned into an empty list');
  }
  if (/:\s*any\b|\bas\s+any\b|[<,]\s*any\s*(?=[>,[])|\bany\[\]/.test(bare)) warn('types', file, 'use of any');
}

for (const file of files) {
  if (!/\.(ts|html|scss|css)$/.test(file) || file.endsWith('.spec.ts')) continue;
  if (hasPendingMark(readFileSync(file, 'utf8'), file)) {
    err('incomplete', file, 'contains TODO/FIXME; the module must be finished');
  }
}

if (routesFile) {
  if (/\bcomponent\s*:/.test(stripText(readFileSync(routesFile, 'utf8')))) {
    warn('route', routesFile, 'page loaded eagerly; prefer loadComponent');
  }
  const registered = existsSync(appDir) && walk(appDir).files.some(
    (f) => f.endsWith('.ts') && !f.endsWith('.spec.ts') && !within(f, moduleDir) &&
      importsOf(stripComments(readFileSync(f, 'utf8'))).some(({ spec }) => {
        const target = resolveImport(spec, f);
        return target === routesFile.slice(0, -3);
      }),
  );
  if (!registered) err('route', routesFile, 'routes not registered; wire the module into app.routes.ts');
}

function checkPackage(layer, spec, file) {
  if (layer !== 'domain') return;
  if (/^(@angular\/|rxjs($|\/))/.test(spec)) err('dependency', file, `domain imports "${spec}"; it must be pure TypeScript`);
  else warn('dependency', file, `domain imports the package "${spec}"; confirm it is pure`);
}

function isPublicApi(target, otherDir) {
  return /^public-api(\.ts)?$/.test(slash(relative(otherDir, target)));
}

// who is outside the module
for (const file of existsSync(appDir) ? walk(appDir).files : []) {
  if (!file.endsWith('.ts') || file.endsWith('.spec.ts') || within(file, moduleDir)) continue;
  const area = slash(relative(appDir, file)).split('/')[0];
  const otherFeature = within(file, featuresDir) ? slash(relative(featuresDir, file)).split('/')[0] : null;
  for (const { spec } of importsOf(stripComments(readFileSync(file, 'utf8')))) {
    const target = resolveImport(spec, file);
    if (!target || !within(target, moduleDir)) continue;
    if (area === 'core' || area === 'shared') err('dependency', file, `${area} cannot import the module "${moduleName}"`);
    else if (otherFeature && !isPublicApi(target, moduleDir)) {
      err('module', file, `imports internals of "${moduleName}" ("${spec}"); use public-api.ts`);
    }
    if (otherFeature && importedModules.has(otherFeature)) {
      err('cycle', file, `cycle between "${moduleName}" and "${otherFeature}"`);
    }
  }
}

const publicApi = join(moduleDir, 'public-api.ts');
if (existsSync(publicApi)) {
  const code = stripComments(readFileSync(publicApi, 'utf8'));
  if (importsOf(code).some(({ spec }) => /(^|\/)pages\/|\.routes$/.test(spec))) {
    err('public-api', publicApi, 'do not export routes or pages');
  }
  const used = existsSync(appDir) && walk(appDir).files.some(
    (f) => f.endsWith('.ts') && !within(f, moduleDir) &&
      importsOf(readFileSync(f, 'utf8')).some(({ spec }) => {
        const target = resolveImport(spec, f);
        return target && within(target, moduleDir) && isPublicApi(target, moduleDir);
      }),
  );
  if (!used) warn('public-api', publicApi, 'nobody imports it; create it only when there is a consumer');
}

// ---------- names ----------
if (checkNames) checkNaming();

function pascal(name) {
  return name.split('-').map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join('');
}

function checkNaming() {
  const kebab = /^[a-z0-9]+(-[a-z0-9]+)*$/;
  if (!kebab.test(moduleName)) err('naming', moduleDir, 'module folder must be kebab-case');

  let prefix = null;
  const workspace = findUp('angular.json', appDir);
  if (workspace) {
    try {
      const projects = Object.values(readJson(workspace).projects ?? {});
      const owner = projects.find((p) => within(appDir, resolve(dirname(workspace), p.sourceRoot ?? 'src'))) ?? projects[0];
      prefix = owner?.prefix || null;
    } catch (error) {
      warn('naming', workspace, `unreadable angular.json (${error.message}); prefix not checked`);
    }
  }

  for (const file of files) {
    const name = basename(file);
    if (!/\.(ts|html|scss|css)$/.test(name) || name.endsWith('.d.ts')) continue;
    const isRoot = dirname(file) === moduleDir;
    const stem = name.replace(/(\.spec)?\.(ts|html|scss|css)$/, '').replace(isRoot ? /\.routes$/ : /$^/, '');
    if (/\.(component|service|model|pipe|directive|guard|mapper|store|page)(\.|$)/.test(stem)) {
      err('naming', file, 'dotted suffix; use the "-role" pattern (e.g. category-list-page.ts)');
      continue;
    }
    if (!kebab.test(stem)) err('naming', file, 'file must be kebab-case');
    if (/^(utils?|helpers?|manager|data|common|misc)$/.test(stem)) err('naming', file, 'generic name');
    if (!name.endsWith('.ts') || name.endsWith('.spec.ts')) continue;

    const code = stripComments(readFileSync(file, 'utf8'));
    const layer = layerOf(file);
    if (/\binterface\s+I[A-Z]\w*/.test(code)) err('naming', file, 'interface with I prefix');
    if (layer === 'pages' && !stem.endsWith('-page') && /@Component\s*\(/.test(code)) {
      err('naming', file, 'a page must end in -page.ts');
    }
    if (layer === 'data-access' && !DATA_ACCESS_SUFFIX.test(stem)) {
      warn('naming', file, 'no role suffix (-api, -store, -repository, -mapper, -dto…)');
    }
    const classes = [...code.matchAll(/export\s+(?:abstract\s+)?class\s+(\w+)/g)].map((m) => m[1]);
    const namedByClass = /@(Component|Directive|Pipe)\s*\(/.test(code) || /-(api|store|repository)$/.test(stem);
    if (namedByClass && classes.length && !classes.includes(pascal(stem))) {
      err('naming', file, `expected class ${pascal(stem)}, found ${classes.join(', ')}`);
    }
    const selector = /@Component\s*\(\s*\{[\s\S]*?\bselector\s*:\s*['"]([^'"]+)['"]/.exec(code)?.[1];
    if (prefix && selector && !selector.startsWith(`${prefix}-`)) {
      err('naming', file, `selector "${selector}" lacks the "${prefix}-" prefix`);
    }
  }

  if (routesFile) {
    const constant = `${moduleName.replace(/-/g, '_').toUpperCase()}_ROUTES`;
    if (!new RegExp(`export\\s+const\\s+${constant}\\b`).test(readFileSync(routesFile, 'utf8'))) {
      err('naming', routesFile, `export the constant ${constant}`);
    }
  }
}

for (const line of [...errors, ...warnings]) console.log(line);
console.log(
  `\n${moduleName}: ${production.length} TypeScript file(s) · ${errors.length} error(s) · ${warnings.length} warning(s)` +
    (checkNames ? '' : ' · names not checked'),
);
process.exit(errors.length > 0 ? 1 : 0);

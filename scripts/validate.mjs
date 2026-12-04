#!/usr/bin/env node
/**
 * Checks a project created by scaffold.mjs against the scaffold contract, then builds it.
 * It starts no server, runs no test and sends no request to an application API.
 *
 * Usage:
 *   node validate.mjs <project folder> [--skip-build] [--record]
 *
 *   --skip-build  static rules only; the project is not verified until a full run passes
 *   --record      writes the result into each feature's doc.md (needs a build)
 *
 * Output: ERROR/WARNING/INFO lines; exit code 1 if there is any ERROR, 2 if the usage is invalid.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import {
  MANIFEST,
  VERIFICATION_LINE,
  hashFile,
  isAgentEditable,
  languages,
  listFiles,
  run,
  skillDir,
  strings,
  templateFiles,
  versions,
} from './lib.mjs';

const args = process.argv.slice(2);
const flags = args.filter((arg) => arg.startsWith('--'));
const positional = args.filter((arg) => !arg.startsWith('--'));

function usage(message) {
  console.error(message);
  console.error('usage: node validate.mjs <project folder> [--skip-build] [--record]');
  process.exit(2);
}

if (positional.length !== 1) usage('expected exactly one project folder');
const unknown = flags.find((flag) => !['--skip-build', '--record'].includes(flag));
if (unknown) usage(`unknown option: ${unknown}`);
const skipBuild = flags.includes('--skip-build');
const record = flags.includes('--record');
if (skipBuild && record) usage('--record needs a build; remove --skip-build');

const project = resolve(positional[0]);
if (!existsSync(join(project, 'package.json'))) usage(`package.json was not found in ${project}`);

const errors = [];
const warnings = [];
const notes = [];
const err = (rule, path, message) => errors.push(`ERROR    [${rule}] ${path}: ${message}`);
const warn = (rule, path, message) => warnings.push(`WARNING  [${rule}] ${path}: ${message}`);
const note = (rule, path, message) => notes.push(`INFO     [${rule}] ${path}: ${message}`);

const has = (path) => existsSync(join(project, path));
const read = (path) => (has(path) ? readFileSync(join(project, path), 'utf8') : '');

/** JSON that may carry comments and trailing commas, as tsconfig and .vscode files do. */
function readJson(path) {
  if (!has(path)) return null;
  const text = read(path)
    .replace(/("(?:\\.|[^"\\\n])*")|\/\/[^\n]*|\/\*[\s\S]*?\*\//g, (_, literal) => literal ?? ' ')
    .replace(/("(?:\\.|[^"\\])*")|,(?=\s*[}\]])/g, (_, literal) => literal ?? '');
  try {
    return JSON.parse(text);
  } catch (error) {
    err('json', path, `invalid JSON (${error.message})`);
    return null;
  }
}

// ---------- manifest and required files ----------
const manifest = readJson(MANIFEST);
if (!manifest) warn('manifest', MANIFEST, 'missing or unreadable; edits after generation cannot be detected');
const htmlLanguage = /<html[^>]*\blang="([^"]+)"/.exec(read('src/index.html'))?.[1];
const language = [manifest?.language, htmlLanguage].find((value) => languages().includes(value)) ?? 'pt-BR';
const generated = templateFiles(language, manifest?.features ?? []).map(({ path }) => path);

for (const path of [...generated, 'package.json', 'angular.json', 'tsconfig.json']) {
  if (!has(path)) err('required', path, 'missing file');
}

// ---------- toolchain ----------
const packageJson = readJson('package.json') ?? {};
const dependencies = { ...packageJson.dependencies, ...packageJson.devDependencies };
const scripts = packageJson.scripts ?? {};

for (const [name, command] of Object.entries({ start: 'ng serve --port 4200', build: 'ng build' })) {
  if (scripts[name] !== command) err('scripts', 'package.json', `"${name}" must be "${command}"`);
}
for (const name of Object.keys(scripts)) {
  if (!['start', 'build'].includes(name)) warn('scripts', 'package.json', `extra script "${name}" is not part of the contract`);
}

const angularMajor = Number(/\d+/.exec(dependencies['@angular/core'] ?? '')?.[0]);
if (!(angularMajor >= versions.minimumAngularMajor)) {
  err('angular', 'package.json', `@angular/core must be ${versions.minimumAngularMajor} or later`);
}
for (const [name, pinned] of Object.entries(versions.tailwind)) {
  if (!dependencies[name]) err('tailwind', 'package.json', `missing dependency ${name}`);
  else if (dependencies[name] !== pinned) warn('tailwind', 'package.json', `${name} is ${dependencies[name]}; the pinned version is ${pinned}`);
}
const postcss = readJson('.postcssrc.json');
if (postcss && !postcss.plugins?.['@tailwindcss/postcss']) {
  err('tailwind', '.postcssrc.json', 'the @tailwindcss/postcss plugin is not configured');
}
if (!read('src/styles.scss').includes("@use 'tailwindcss';")) {
  err('tailwind', 'src/styles.scss', "must contain @use 'tailwindcss';");
}

// ---------- architecture contract ----------
const tsconfig = readJson('tsconfig.json');
if (tsconfig && tsconfig.compilerOptions?.strict !== true) err('strict', 'tsconfig.json', '"strict" must be true');
if (tsconfig && tsconfig.angularCompilerOptions?.strictTemplates !== true) {
  err('strict', 'tsconfig.json', '"strictTemplates" must be true');
}

const appConfig = read('src/app/app.config.ts');
if (dependencies['zone.js']) err('zoneless', 'package.json', 'zone.js must not be installed');
if (!appConfig.includes('provideZonelessChangeDetection()')) {
  err('zoneless', 'src/app/app.config.ts', 'provideZonelessChangeDetection() is missing');
}
if (!/withInterceptors\(\[[^\]]*\bapiErrorInterceptor\b/.test(appConfig)) {
  err('http', 'src/app/app.config.ts', 'apiErrorInterceptor is not registered');
}
if (dependencies['@angular/ssr'] || has('src/main.server.ts')) err('ssr', 'package.json', 'server-side rendering is not part of the contract');

if (!/\bloadChildren\s*:/.test(read('src/app/app.routes.ts'))) err('route', 'src/app/app.routes.ts', 'features must be loaded with loadChildren');
if (!/\bloadComponent\s*:/.test(read('src/app/features/home/home.routes.ts'))) {
  err('route', 'src/app/features/home/home.routes.ts', 'pages must be loaded with loadComponent');
}

const sources = has('src') ? listFiles(join(project, 'src')).map((path) => `src/${path}`) : [];
for (const path of sources) {
  if (path.endsWith('.spec.ts')) warn('tests', path, 'test file in a project without a test runner');
  else if (path.startsWith('src/app/') && path.endsWith('.ts') && /['"`]https?:\/\//.test(read(path))) {
    err('http', path, 'absolute URL in code; use API_BASE_URL');
  }
}
if (has('tsconfig.spec.json')) warn('tests', 'tsconfig.spec.json', 'leftover of a test runner that is not configured');
for (const path of ['.vscode/launch.json', '.vscode/tasks.json']) {
  if (/npm: test|"script"\s*:\s*"test"/.test(read(path))) warn('tests', path, 'refers to a test script that does not exist');
}
for (const path of generated) {
  if (/__[A-Z]+(?:_[A-Z]+)*__|<(?:fill in|preencher)/.test(read(path))) err('placeholder', path, 'unfilled placeholder');
}

// ---------- structure and names ----------
function findEmptyFolders(folder) {
  const entries = readdirSync(join(project, folder), { withFileTypes: true });
  if (!entries.length) err('structure', folder, 'empty folder; remove it');
  for (const entry of entries) if (entry.isDirectory()) findEmptyFolders(`${folder}/${entry.name}`);
}
if (has('src/app')) findEmptyFolders('src/app');

// inside features the architecture checker covers names, exports and registration
for (const path of sources) {
  if (!path.includes('/features/') && /\.(component|service|model|pipe|directive|guard|resolver|interceptor|token|store|mapper|page)\.[a-z.]+$/.test(path)) {
    err('structure', path, 'dotted role suffix; join the role with a hyphen');
  }
}

// ---------- every feature: layers, dependencies, names and doc.md ----------
const featuresRoot = join(project, 'src', 'app', 'features');
const features = existsSync(featuresRoot)
  ? readdirSync(featuresRoot, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name)
  : [];
for (const name of features) {
  const checker = join(skillDir, 'scripts', 'check-architecture.mjs');
  const result = spawnSync(process.execPath, [checker, join(featuresRoot, name)], { encoding: 'utf8' });
  const lines = `${result.stdout}${result.stderr}`.split('\n').filter((line) => /^(ERROR|WARNING)/.test(line));
  for (const line of lines) (line.startsWith('ERROR') ? errors : warnings).push(line);
  if (result.status !== 0 && !lines.some((line) => line.startsWith('ERROR'))) {
    err('architecture', `features/${name}`, 'the architecture checker failed without a report');
  }
}

// ---------- Angular practices, across the whole application ----------
for (const path of sources.filter((p) => p.startsWith('src/app/') && /\.(ts|html)$/.test(p) && !p.endsWith('.spec.ts'))) {
  const code = read(path).replace(/\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->|^\s*\/\/.*$/gm, ' ');
  const components = code.match(/@Component\s*\(/g)?.length ?? 0;
  if (components > (code.match(/ChangeDetectionStrategy\.OnPush/g)?.length ?? 0)) {
    err('practices', path, 'component without ChangeDetectionStrategy.OnPush');
  }
  if (/@NgModule\s*\(|\bstandalone\s*:\s*false/.test(code)) err('practices', path, 'use standalone APIs, not NgModules');
  if (/\*ng(If|For|Switch)/.test(code)) err('practices', path, 'use @if, @for and @switch');
  if (/@(Input|Output|HostBinding|HostListener)\s*\(/.test(code)) {
    warn('practices', path, 'prefer input(), output() and the host property');
  }
  if (/\bbypassSecurityTrust\w+/.test(code)) warn('security', path, 'sanitizer bypass; justify it or remove it');
  // inside features the architecture checker already reports it
  if (path.endsWith('.ts') && !path.includes('/features/') && /:\s*any\b|\bas\s+any\b|[<,]\s*any\s*(?=[>,[])|\bany\[\]/.test(code)) {
    warn('types', path, 'use of any');
  }
}

// ---------- the agentic boundary ----------
for (const [path, hash] of Object.entries(manifest?.files ?? {})) {
  if (!has(path) || hashFile(join(project, path)) === hash) continue;
  if (isAgentEditable(path)) note('edited', path, 'changed after generation (allowed by the agentic review)');
  else warn('drift', path, 'changed after generation and outside the editable list; it needs approval and an explanation');
}

// ---------- format, build and output ----------
let build = 'not run';
if (!has('node_modules')) {
  err('install', 'node_modules', 'dependencies are not installed; run npm install');
  if (!skipBuild) build = 'failed';
} else {
  const format = run('npx', ['--no-install', 'prettier', '--check', 'src/**/*.{ts,html,scss}'], { cwd: project, encoding: 'utf8' });
  if (format.status !== 0) err('format', 'src', `Prettier check failed:\n${(format.stderr || format.stdout).trim()}`);

  if (!skipBuild) {
    const result = run('npm', ['run', 'build'], { cwd: project, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
    const output = `${result.stdout ?? ''}${result.stderr ?? ''}`;
    console.log(output);
    build = result.status === 0 ? 'ok' : 'failed';
    if (result.status !== 0) err('build', 'npm run build', `failed with exit code ${result.status ?? 'unknown'}`);
    else {
      const buildWarnings = output.match(/\[WARNING\]/g)?.length ?? 0;
      if (buildWarnings) warn('build', 'npm run build', `${buildWarnings} build warning(s); see the output above`);
      const css = has('dist') ? listFiles(join(project, 'dist')).filter((path) => path.endsWith('.css')) : [];
      if (!css.some((path) => read(`dist/${path}`).includes('.max-w-3xl'))) {
        err('tailwind', 'dist', 'no Tailwind utility in the built CSS; Tailwind did not run');
      }
    }
  }
}

if (record) {
  const text = strings(language)[errors.length ? 'verificationFailed' : 'verificationPassed']
    .replace('{errors}', errors.length)
    .replace('{warnings}', warnings.length);
  for (const path of features.map((name) => `src/app/features/${name}/doc.md`).filter(has)) {
    const doc = read(path);
    if (!VERIFICATION_LINE.test(doc)) warn('doc', path, 'verification marker not found; result not recorded');
    else writeFileSync(join(project, path), doc.replace(VERIFICATION_LINE, () => `- <!-- verification --> ${text}`), 'utf8');
  }
}

for (const line of [...errors, ...warnings, ...notes]) console.log(line);
console.log(
  `\n${basename(project)}: ${errors.length} error(s) · ${warnings.length} warning(s) · build ${build}`,
);
console.log('No test, server or application API request was run.');
process.exitCode = errors.length ? 1 : 0;

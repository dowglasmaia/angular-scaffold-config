#!/usr/bin/env node
/**
 * Checks a project created by scaffold.mjs against the scaffold contract, then builds it.
 * It starts no server, runs no test and sends no request to an application API.
 *
 * Usage:
 *   node validate.mjs <project folder> [--skip-build] [--record]
 *
 *   --skip-build  static rules only; the project is not verified until a full run passes
 *   --record      writes the result into src/app/features/home/doc.md (needs a build)
 *
 * Output: ERROR/WARNING/INFO lines; exit code 1 if there is any ERROR, 2 if the usage is invalid.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import {
  AGENT_EDITABLE,
  MANIFEST,
  VERIFICATION_LINE,
  hashFile,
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
const generated = templateFiles(language).map(({ path }) => path);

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

// ---------- the agentic boundary ----------
for (const [path, hash] of Object.entries(manifest?.files ?? {})) {
  if (!has(path) || hashFile(join(project, path)) === hash) continue;
  if (AGENT_EDITABLE.has(path)) note('edited', path, 'changed after generation (allowed by the agentic review)');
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
      if (!css.some((path) => read(`dist/${path}`).includes('.min-h-screen'))) {
        err('tailwind', 'dist', 'no Tailwind utility in the built CSS; Tailwind did not run');
      }
    }
  }
}

// The sibling skill that adds modules must accept what this one generated.
let architecture = 'skipped';
const checker = join(skillDir, '..', 'angular-new-module-scaffold', 'scripts', 'check-architecture.mjs');
if (!existsSync(checker)) note('architecture', 'features/home', 'angular-new-module-scaffold is not installed; its checker was skipped');
else if (has('src/app/features/home')) {
  const result = spawnSync(process.execPath, [checker, join(project, 'src', 'app', 'features', 'home')], { encoding: 'utf8' });
  const lines = `${result.stdout}${result.stderr}`.split('\n').filter((line) => /^(ERROR|WARNING)/.test(line));
  for (const line of lines) (line.startsWith('ERROR') ? errors : warnings).push(line);
  architecture = result.status === 0 ? 'ok' : 'failed';
  if (result.status !== 0 && !lines.length) err('architecture', 'features/home', 'the module checker failed without a report');
}

if (record && has('src/app/features/home/doc.md')) {
  const text = strings(language)[errors.length ? 'verificationFailed' : 'verificationPassed']
    .replace('{errors}', errors.length)
    .replace('{warnings}', warnings.length);
  const path = join(project, 'src/app/features/home/doc.md');
  const doc = readFileSync(path, 'utf8');
  if (!VERIFICATION_LINE.test(doc)) warn('doc', 'src/app/features/home/doc.md', 'verification marker not found; result not recorded');
  else writeFileSync(path, doc.replace(VERIFICATION_LINE, () => `- <!-- verification --> ${text}`), 'utf8');
}

for (const line of [...errors, ...warnings, ...notes]) console.log(line);
console.log(
  `\n${basename(project)}: ${errors.length} error(s) · ${warnings.length} warning(s) · build ${build} · architecture checker ${architecture}`,
);
console.log('No test, server or application API request was run.');
process.exitCode = errors.length ? 1 : 0;

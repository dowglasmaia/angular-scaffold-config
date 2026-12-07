#!/usr/bin/env node
/**
 * Creates a NEW Angular frontend from the Angular CLI plus the template in ../assets.
 * Every file of the result comes from this script; nothing is meant to be written by hand.
 *
 * Usage:
 *   node scaffold.mjs --output <existing parent folder> --project-name <kebab-name>
 *        [--title "<application title>"] [--language pt-BR|en]
 *        [--feature <name>[:<url-path>[:<Title>]]]...   initial structure of a feature, repeatable
 *        [--angular-cli @angular/cli@<21 or later>] [--dry-run]
 *
 * Angular CLI version: the --angular-cli value when given; otherwise the globally installed CLI
 * when it is version 21 or later (run from the machine, not downloaded); otherwise the pin in
 * assets/versions.json.
 *
 * Exit code: 0 done, 1 generation failed, 2 invalid usage or failed preflight (nothing created).
 * The preflight asks the npm registry for the CLI and the pinned packages, so --dry-run needs it too.
 */
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import {
  MANIFEST,
  hashFile,
  languages,
  nodeIsSupported,
  run,
  strings,
  templateFiles,
  titleCase,
  versions,
} from './lib.mjs';

const USAGE =
  'usage: node scaffold.mjs --output <parent folder> --project-name <name> ' +
  '[--title "<title>"] [--language pt-BR|en] [--feature name[:url[:Title]]]... ' +
  '[--angular-cli @angular/cli@<version>] [--dry-run]';

const PROJECT_NAME = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;
const TITLE = /^[\p{L}\p{N}][\p{L}\p{N} ._-]{0,59}$/u;
// Anchored on both ends: this value reaches a shell on Windows.
const ANGULAR_CLI = /^@angular\/cli@(\d{2})(\.\d+){0,2}(-[0-9A-Za-z.]+)?$/;

const RESERVED_FEATURES = ['home', 'core', 'shared', 'layout'];

class UsageError extends Error {}

function parseFeatures(values) {
  const features = values.map((value) => {
    const [name, path = name, title = titleCase(name), ...rest] = value.split(':');
    if (rest.length || !PROJECT_NAME.test(name) || !PROJECT_NAME.test(path) || !TITLE.test(title)) {
      throw new UsageError(`Invalid feature "${value}". Use name[:url-path[:Title]] with kebab-case name and path.`);
    }
    if (RESERVED_FEATURES.includes(name) || path === 'home') {
      throw new UsageError(`"${value}" uses a reserved name (${RESERVED_FEATURES.join(', ')}).`);
    }
    return { name, path, title };
  });
  for (const key of ['name', 'path']) {
    if (new Set(features.map((feature) => feature[key])).size !== features.length) {
      throw new UsageError(`Two features have the same ${key}.`);
    }
  }
  return features;
}

function parseArguments(argv) {
  const flags = {
    '--output': 'output',
    '--project-name': 'projectName',
    '--title': 'title',
    '--language': 'language',
    '--angular-cli': 'angularCli',
  };
  const options = {
    language: 'pt-BR',
    dryRun: false,
    features: [],
  };
  for (let index = 0; index < argv.length; index++) {
    const flag = argv[index];
    if (flag === '--dry-run') {
      options.dryRun = true;
      continue;
    }
    const value = argv[++index];
    const known = Object.hasOwn(flags, flag) || flag === '--feature';
    if (!known || !value || value.startsWith('--')) {
      throw new UsageError(`invalid argument: ${flag}\n${USAGE}`);
    }
    if (flag === '--feature') options.features.push(value);
    else options[flags[flag]] = value;
  }

  if (!options.output || !options.projectName) throw new UsageError(USAGE);
  if (!PROJECT_NAME.test(options.projectName)) {
    throw new UsageError(
      'The project name must be kebab-case: lowercase letters, numbers and single hyphens, starting with a letter.',
    );
  }
  options.features = parseFeatures(options.features);
  options.title ??= titleCase(options.projectName).slice(0, 60).trim();
  if (!TITLE.test(options.title)) {
    throw new UsageError('The title accepts up to 60 letters, numbers, spaces, dots, underscores and hyphens.');
  }
  if (!languages().includes(options.language)) {
    throw new UsageError(`Unsupported language "${options.language}". Available: ${languages().join(', ')}.`);
  }
  const major = Number(ANGULAR_CLI.exec(options.angularCli ?? '')?.[1]);
  if (options.angularCli !== undefined && !(major >= versions.minimumAngularMajor)) {
    throw new UsageError(
      `The Angular CLI must be version ${versions.minimumAngularMajor} or later, for example @angular/cli@${versions.angularCli}.`,
    );
  }
  return options;
}

function findAngularWorkspace(folder) {
  for (let current = folder; ; current = dirname(current)) {
    if (existsSync(join(current, 'angular.json'))) return current;
    if (current === dirname(current)) return null;
  }
}

/** Read-only checks. Anything that fails here leaves the disk untouched. */
function preflight(options) {
  const outputDirectory = resolve(options.output);
  const projectDirectory = join(outputDirectory, options.projectName);
  if (!nodeIsSupported()) {
    throw new UsageError(`Node ${process.versions.node} is not supported. Required: ${versions.node}.`);
  }
  if (run('npm', ['--version'], { stdio: 'ignore' }).status !== 0) throw new UsageError('npm was not found.');
  if (!existsSync(outputDirectory) || !statSync(outputDirectory).isDirectory()) {
    throw new UsageError(`The parent folder does not exist: ${outputDirectory}`);
  }
  if (existsSync(projectDirectory)) {
    throw new UsageError(`Target directory already exists: ${projectDirectory}. Nothing was changed.`);
  }
  const workspace = findAngularWorkspace(outputDirectory);
  if (workspace) {
    throw new UsageError(
      `The parent folder is inside an existing Angular workspace (${workspace}). ` +
        'This skill only creates new projects.',
    );
  }
  options.cli = resolveAngularCli(options);
  const registry = checkRegistry(options);
  return { outputDirectory, projectDirectory, registry };
}

/** The global @angular/cli, if any: its version and the path of its entry script. */
function installedAngularCli() {
  const list = run('npm', ['ls', '--global', '@angular/cli', '--depth=0', '--json'], { encoding: 'utf8' });
  let version;
  try {
    version = JSON.parse(list.stdout || '{}').dependencies?.['@angular/cli']?.version;
  } catch {
    return null;
  }
  if (!version) return null;
  const root = run('npm', ['root', '--global'], { encoding: 'utf8' }).stdout?.trim();
  const bin = root ? join(root, '@angular', 'cli', 'bin', 'ng.js') : '';
  return { version, bin: existsSync(bin) ? bin : null };
}

/**
 * Which Angular CLI creates the project, in order: the version the request passed, the global CLI
 * when it is 21 or later, the pin. The global CLI runs from disk, so it is not downloaded again.
 */
function resolveAngularCli(options) {
  if (options.angularCli) return { spec: options.angularCli, source: 'requested' };
  const minimum = versions.minimumAngularMajor;
  const pinned = (reason) => ({ spec: `@angular/cli@${versions.angularCli}`, source: `pinned: ${reason}` });
  const installed = installedAngularCli();
  if (!installed) return pinned('no global Angular CLI');
  const spec = `@angular/cli@${installed.version}`;
  const major = Number(ANGULAR_CLI.exec(spec)?.[1]);
  if (!(major >= minimum)) return pinned(`the global Angular CLI ${installed.version} is below ${minimum}`);
  if (!installed.bin) return pinned(`the global Angular CLI ${installed.version} has no bin/ng.js`);
  return { spec, source: 'installed globally', bin: installed.bin };
}

// A blocked network fails at connect time (about 20 s on Windows) whatever this limit is. The limit
// itself is generous because corporate mirrors can be slow and package metadata is large
// (tailwindcss is over 10 MB), and a slow registry still works, it only makes generation longer.
const REGISTRY_FLAGS = ['--json', '--fetch-timeout=120000', '--fetch-retries=1'];

/** What the user has to fix, by npm error code. Checked in order. */
const REGISTRY_FAILURES = [
  [
    /E40[13]|ENEEDAUTH/,
    'The registry refused the request. Check the authentication token for this registry in .npmrc.',
  ],
  [
    /SELF_SIGNED_CERT|UNABLE_TO_GET_ISSUER_CERT|UNABLE_TO_VERIFY_LEAF_SIGNATURE|CERT_/,
    'The registry certificate is not trusted, usually because a corporate proxy inspects HTTPS. ' +
      'Point npm to the company certificate: npm config set cafile <path-to-certificate.pem>',
  ],
  [
    /ETIMEDOUT|ESOCKETTIMEDOUT|ECONNREFUSED|ECONNRESET|ENOTFOUND|EAI_AGAIN|ENETUNREACH|EHOSTUNREACH|EPROXY/,
    'The registry could not be reached. Configure the corporate proxy ' +
      '(npm config set proxy <url> and npm config set https-proxy <url>) or an internal registry ' +
      '(npm config set registry <url>).',
  ],
  [
    /E404|ETARGET/,
    'The registry does not have this package or version. If it is an internal mirror, ask for it to be ' +
      'published or proxied there.',
  ],
];

/**
 * Asks the registry for every package the generation will download, before anything is created.
 * Uses the user's npm configuration, so .npmrc registry, proxy and cafile settings apply.
 */
function checkRegistry(options) {
  const registry = run('npm', ['config', 'get', 'registry'], { encoding: 'utf8' }).stdout?.trim() || 'unknown';
  for (const spec of [options.cli.spec, ...pinnedPackages()]) {
    const result = run('npm', ['view', spec, 'version', ...REGISTRY_FLAGS], { encoding: 'utf8', timeout: 300_000 });
    // npm view exits 0 with empty output when the package exists but no version matches.
    if (result.status === 0 && result.stdout.trim()) continue;
    const output = `${result.stderr ?? ''}\n${result.stdout ?? ''}`;
    const known = result.status === 0 ? REGISTRY_FAILURES.at(-1) : REGISTRY_FAILURES.find(([pattern]) => pattern.test(output));
    const advice = known?.[1] ?? 'Check the npm registry, proxy and certificate settings (npm config list).';
    const detail = output
      .split(/\r?\n/)
      .filter((line) => /^npm (error|ERR!)/.test(line))
      .slice(0, 3)
      .join('\n');
    throw new UsageError(
      `Registry check failed for ${spec} (registry: ${registry}). Nothing was created.\n${advice}` +
        (detail ? `\n${detail}` : result.error ? `\n${result.error.message}` : ''),
    );
  }
  return registry;
}

/** The global CLI runs through Node from disk; any other version comes through npx. */
function newProjectCommand(options) {
  const ngNew = [
    'new', options.projectName,
    '--directory', options.projectName,
    '--routing', '--style=scss', '--standalone', '--strict', '--zoneless', '--ssr=false',
    '--skip-tests', '--skip-git', '--package-manager=npm', '--defaults', '--interactive=false', '--ai-config=none',
  ];
  return options.cli.bin
    ? { command: process.execPath, args: [options.cli.bin, ...ngNew], display: `node "${options.cli.bin}" ${ngNew.join(' ')}` }
    : { command: 'npx', args: ['--yes', options.cli.spec, ...ngNew], display: `npx --yes ${options.cli.spec} ${ngNew.join(' ')}` };
}

const pinnedPackages = () => Object.entries(versions.tailwind).map(([name, version]) => `${name}@${version}`);

function printPlan(options, projectDirectory, registry) {
  console.log(`Plan
  target     ${projectDirectory}
  registry   ${registry} (CLI and pinned packages available)
  angular    ${options.cli.spec} (${options.cli.source})
  title      ${options.title}
  language   ${options.language} (screen text, README.md and doc.md)
  features   home${options.features.map(({ name, path }) => `, ${name} (/${path})`).join('')}
  1. ${newProjectCommand(options).display}
  2. remove the CLI sample app and tsconfig.spec.json
  3. apply the template (files below)
  4. set the scripts "start" (port 4200) and "build"
  5. npm install --save-dev --save-exact ${pinnedPackages().join(' ')}
  6. format the template files with the project's Prettier
  7. write ${MANIFEST}

Template files
${templateFiles(options.language, options.features).map(({ path }) => `  + ${path}`).join('\n')}
`);
}

function must(command, args, cwd) {
  const result = run(command, args, { cwd, stdio: 'inherit' });
  if (result.status !== 0) throw new Error(`${command} ${args.join(' ')} failed with exit code ${result.status ?? 'unknown'}.`);
}

const featureRoute = ({ name, path }) => `
  {
    path: '${path}',
    loadChildren: () =>
      import('./features/${name}/${name}.routes').then((m) => m.${name.replaceAll('-', '_').toUpperCase()}_ROUTES),
  },`;

const navLink = ({ path, title }) => `
    <a routerLink="/${path}" routerLinkActive="font-bold text-teal-700" ariaCurrentWhenActive="page"
      >${title}</a
    >`;

function applyTemplate(options, projectDirectory) {
  const text = strings(options.language);
  const shared = {
    APP_TITLE: options.title,
    LANG: options.language,
    HOME_MESSAGE: text.homeMessage,
    NAV_LABEL: text.navLabel,
    NAV_HOME: text.navHome,
    NAV_LINKS: options.features.map(navLink).join(''),
    FEATURE_ROUTES: options.features.map(featureRoute).join(''),
  };
  const written = [];
  for (const { path, source, values: own } of templateFiles(options.language, options.features)) {
    const values = { ...shared, ...own };
    const content = readFileSync(source, 'utf8').replace(/__([A-Z]+(?:_[A-Z]+)*)__/g, (match, key) => {
      if (!Object.hasOwn(values, key)) throw new Error(`Unknown placeholder ${match} in ${source}`);
      return values[key];
    });
    const target = join(projectDirectory, path);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, content, 'utf8');
    written.push(path);
  }
  return written;
}

function setScripts(projectDirectory) {
  const path = join(projectDirectory, 'package.json');
  const packageJson = JSON.parse(readFileSync(path, 'utf8'));
  packageJson.scripts = { start: 'ng serve --port 4200', build: 'ng build' };
  writeFileSync(path, `${JSON.stringify(packageJson, null, 2)}\n`, 'utf8');
}

function writeManifest(options, projectDirectory, written) {
  const tracked = [...written, 'package.json', 'angular.json', 'tsconfig.json', 'tsconfig.app.json'].sort();
  const manifest = {
    skill: 'angular-scaffold-config',
    projectName: options.projectName,
    title: options.title,
    language: options.language,
    features: options.features,
    angularCli: options.cli.spec,
    angularCliSource: options.cli.source,
    pinned: versions.tailwind,
    files: Object.fromEntries(tracked.map((path) => [path, hashFile(join(projectDirectory, path))])),
  };
  writeFileSync(join(projectDirectory, MANIFEST), `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
}

function generate(options, outputDirectory, projectDirectory) {
  const { command, args } = newProjectCommand(options);
  must(command, args, outputDirectory);

  rmSync(join(projectDirectory, 'src', 'app'), { recursive: true, force: true });
  rmSync(join(projectDirectory, 'tsconfig.spec.json'), { force: true });
  const written = applyTemplate(options, projectDirectory);
  setScripts(projectDirectory);
  must('npm', ['install', '--save-dev', '--save-exact', ...pinnedPackages()], projectDirectory);
  must('npx', ['--no-install', 'prettier', '--write', ...written.filter((path) => /\.(ts|html|scss|json)$/.test(path))], projectDirectory);
  writeManifest(options, projectDirectory, written);
}

function main() {
  const options = parseArguments(process.argv.slice(2));
  const { outputDirectory, projectDirectory, registry } = preflight(options);
  printPlan(options, projectDirectory, registry);
  if (options.dryRun) {
    console.log('Dry run: nothing was created.');
    return;
  }
  try {
    generate(options, outputDirectory, projectDirectory);
  } catch (error) {
    if (existsSync(projectDirectory)) {
      console.error(`\nA partial project was left at ${projectDirectory}. Inspect it and delete that folder before retrying.`);
    }
    throw error;
  }
  console.log(`\nAngular frontend created at ${projectDirectory}`);
}

try {
  main();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = error instanceof UsageError ? 2 : 1;
}

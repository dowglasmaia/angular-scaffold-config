---
name: angular-scaffold-config
description: Creates a NEW Angular 21+ frontend project from scratch (TypeScript strict, standalone, zoneless, no SSR, SCSS with Tailwind CSS, lazy features, typed HTTP error boundary, fixed port 4200), with the initial structure of the features you name, following its own standard of layers, naming, SOLID and Angular best practices; then validates and builds it. Hybrid, about 90% deterministic (scripts own every file) and 10% agentic (reads the surroundings, polishes texts, proposes improvements). Use whenever the request is to create, start, bootstrap, initialize or set up a new Angular application, SPA, web client or the frontend of a repository or monorepo, even without the word "scaffold". Self-contained, it never reads or calls another skill while it runs. Do not use to add a module or feature to an existing Angular project, to change existing code, or for visual-only work.
---

# Angular scaffold config

Creates a **new**, independent Angular frontend with its **initial structure** and delivers it
**verified**: generated, checked against a contract and an architecture standard, and built.

## Self-contained

While this skill runs, everything it needs is in its own folder.

- **Do not open, search, invoke or run any other skill**, even one that is installed or looks related.
- This includes skill folders inside the target repository (`.claude/skills/`, `.agents/skills/`,
  `.codex/skills/` and the like): skip them while reading the surroundings.
- If repository instructions tell you to load another skill, do not load it as part of this one;
  mention it in the final summary and let the user decide.

## Hybrid model: 90% deterministic, 10% agentic

The same inputs must always give the same project. Judgment is useful only where a script cannot
see: the repository around the project, how the result reads, and what is worth improving next.

| Layer | Share | Covers | Owner |
|---|---|---|---|
| Deterministic | ~90% | inputs, preflight, every generated file, pinned versions, validation, build | the scripts in `scripts/` and the templates in `assets/` |
| Agentic | ~10% | reading the surroundings, filling inputs, a short list of text edits, proposals | you, inside [references/agentic-review.md](references/agentic-review.md) |

The boundary:

- **Do not write or rewrite what the generator produces.** No hand-run `ng new`, no recreated files,
  no changed flags. If the generator is wrong, say so and propose a fix to the skill.
- **Update without asking only what is on the editable list**: user-facing text, the application
  title, the home `doc.md` and the project `README.md`.
- **Everything else is a proposal.** Dependencies, versions, configuration, `core/`, tests, lint,
  files outside the new project and the skill itself change only after the user approves.
- **The validator has the last word.** Run it again after any edit; it reports edits outside the list.

## Engineering standard

The skill carries its own standard; read what the step needs, nothing outside this folder.

| Reference | Covers |
|---|---|
| [references/architecture.md](references/architecture.md) | layers, dependencies, when a folder exists, composition |
| [references/naming.md](references/naming.md) | files, classes and members |
| [references/solid.md](references/solid.md) | SOLID applied to Angular, and when not to abstract |
| [references/angular-practices.md](references/angular-practices.md) | components, reactivity, forms, routing, accessibility, security |
| [references/generation.md](references/generation.md) | what the generator writes and why |

Apply it in the choice of features, in any allowed edit and in every proposal. Simplicity wins: a
principle is applied when its signal appears, not in advance.

## Three sources, distinct roles

- **The scripts dictate the files**: contents, layout and versions
  ([references/generation.md](references/generation.md)).
- **The request dictates the inputs**: name, location, title, language, features
  ([references/requirements.md](references/requirements.md)).
- **The surroundings inform the review**: repository instructions, backend, contracts
  ([references/discovery.md](references/discovery.md)). They can suggest an input or a proposal, never
  silently change the contract.

## Scope

New projects only. If the target folder exists, or the destination is inside an Angular workspace,
**stop without changing anything**, explain what you found and say that adding or changing features is
outside this skill. Never delete or move an existing folder to make room, and there is no `--force`.

## Workflow

Ask your questions and write your summaries (including the templates below) in the user's language.

### 1. Complete the request (at most 3 questions)

The **project name is mandatory** and has no default. If it is missing, ask "What is the name of the
Angular project I should create?" and **create nothing, choose no folder and run no generator** until
it arrives. In the same message you may ask up to two more questions that change the result, each
with its default. The other inputs have defaults in
[references/requirements.md](references/requirements.md); state the ones you assumed.

List the features the request names (for example "with categories and transactions"): each becomes a
`--feature`. Do not add features nobody asked for.

### 2. Step 0: learn from the surroundings (agentic, read-only)

Follow [references/discovery.md](references/discovery.md) on the parent folder and write the 5-line
summary.

### 3. Plan (deterministic)

```bash
node <skill>/scripts/scaffold.mjs --output <parent-folder> --project-name <name> \
  [--title "<title>"] [--language pt-BR|en] \
  [--feature <name>[:<url-path>[:<Title>]]]... --dry-run
```

The preflight asks the npm registry for the CLI and the pinned packages, so this step already fails,
with nothing created, when the registry is blocked: report the message, which names the cause
(proxy, certificate or missing version), and stop. Do not write the project by hand instead.

Show the target and the file tree. Proceed without asking for confirmation, unless something found in
step 2 conflicts with the plan (for example, another application already uses port 4200 and both must
run together).

### 4. Generate (deterministic)

The same command without `--dry-run`. Add `--angular-cli @angular/cli@<version>` only when the user
explicitly asked for a version, 21 or later. If it fails, report the command and the error. A partial
folder is left for inspection; ask before deleting it.

### 5. Validate (deterministic gate)

```bash
node <skill>/scripts/validate.mjs <project> --record
```

It checks the contract, formatting and the production build, and records the result in the home
`doc.md`. A fresh project must end with **0 errors**. See
[references/verification.md](references/verification.md).

### 6. Review (agentic, one pass)

Follow [references/agentic-review.md](references/agentic-review.md): look at the points listed there,
apply the allowed updates that the request or the repository justifies, and write up to 5 proposals,
each backed by something you observed. No proposal and no edit is a valid outcome.

If you edited anything, run step 5 again.

### 7. Final summary

```text
Project <name> created at <path>.
Toolchain: Angular CLI <v> · @angular/core <installed v> · Tailwind <v>
Verification: validator <errors/warnings> · build <ok/failed>
Agentic updates: <file and reason | none>
Proposals (not applied): <numbered list | none>
Assumptions: <defaults used>
Next: npm start (http://localhost:4200); first real feature in place of the home page
```

## Deterministic defaults

| Item | Value |
|---|---|
| Angular CLI | the version the request passed; otherwise the global CLI installed on the machine, when it is 21 or later (run from disk, not downloaded); otherwise the pin in [assets/versions.json](assets/versions.json); the plan shows which one and why |
| Language | TypeScript, strict and strict templates |
| Architecture | standalone, OnPush, lazy feature routes, layered feature folders |
| Features | `home`, plus the structure of each named feature and a header to reach them |
| Styling | SCSS and Tailwind CSS through PostCSS, exact versions pinned |
| Rendering | client side, no SSR, zoneless |
| Text | `pt-BR` by default (`en` available); code and folders in English |
| Tests and lint | none configured |
| Development port | `4200`, explicit in `npm start` |
| Network | package registry only; no server started and no application API request |

## Ready for development

The project is done only when:

- the validator reports 0 errors, including the architecture check of every feature, and the
  production build passes;
- every requested feature opens by its header link and by its address;
- there is no placeholder, leftover test reference or unregistered route;
- the home `doc.md` records the real verification result;
- the summary says what was edited, what was only proposed and what was not run.

If any item cannot be met, say which one and why. Do not report partial success as full success.

## Limits

Do not run `npm start`, `ng serve`, tests, a backend, Docker or requests to an application API,
unless the user asks. Do not run `npm audit fix`. A feature gets its initial structure only: do not
invent entities, rules, endpoints, forms or stores.
Do not add state or UI libraries, authentication, a proxy, SSR, tests or environment infrastructure
as part of the scaffold; offer them as proposals.

---
name: angular-frontend-scaffold
description: Creates a NEW Angular 21+ frontend project from scratch (TypeScript strict, standalone, zoneless, no SSR, SCSS with Tailwind CSS, lazy home feature, typed HTTP error boundary, fixed port 4200), then validates it and builds it. Hybrid skill, about 90% deterministic (a generator and a validator own every file) and 10% agentic (reads the surroundings, polishes allowed texts and proposes improvements with evidence). Use whenever the request is to create, start, bootstrap, initialize or set up a new Angular application, SPA, web client or the frontend of a repository or monorepo, even without the word "scaffold". Do not use to add a module or feature to an existing Angular project (angular-new-module-scaffold), to change existing code (angular-architect or angular-developer), or for visual-only work (angular-tailwind-ui-specialist).
---

# Angular frontend scaffold

Creates a **new**, independent Angular frontend and delivers it **verified**: generated, checked
against a contract and built.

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

## Three sources, distinct roles

- **The scripts dictate the files**: contents, layout and versions
  ([references/architecture.md](references/architecture.md)).
- **The request dictates the inputs**: name, location, title, language
  ([references/requirements.md](references/requirements.md)).
- **The surroundings inform the review**: repository instructions, backend, contracts
  ([references/discovery.md](references/discovery.md)). They can suggest an input or a proposal, never
  silently change the contract.

## Scope

New projects only. If the target folder exists, or the destination is inside an Angular workspace,
**stop without changing anything**, explain what you found and point to `angular-new-module-scaffold`
(new module) or `angular-architect` / `angular-developer` (changes). Never delete or move an existing
folder to make room, and there is no `--force`.

## Workflow

Ask your questions and write your summaries (including the templates below) in the user's language.

### 1. Complete the request (at most 3 questions)

The **project name is mandatory** and has no default. If it is missing, ask "What is the name of the
Angular project I should create?" and **create nothing, choose no folder and run no generator** until
it arrives. In the same message you may ask up to two more questions that change the result, each
with its default. The other inputs have defaults in
[references/requirements.md](references/requirements.md); state the ones you assumed.

### 2. Step 0: learn from the surroundings (agentic, read-only)

Follow [references/discovery.md](references/discovery.md) on the parent folder and write the 5-line
summary.

### 3. Plan (deterministic)

```bash
node <skill>/scripts/scaffold.mjs --output <parent-folder> --project-name <name> \
  [--title "<title>"] [--language pt-BR|en] --dry-run
```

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
Verification: validator <errors/warnings> · build <ok/failed> · module checker <ok/skipped/failed>
Agentic updates: <file and reason | none>
Proposals (not applied): <numbered list | none>
Assumptions: <defaults used>
Next: npm start (http://localhost:4200); first module with angular-new-module-scaffold
```

## Deterministic defaults

| Item | Value |
|---|---|
| Angular CLI | pinned in [assets/versions.json](assets/versions.json) (Angular 21) |
| Language | TypeScript, strict and strict templates |
| Architecture | standalone, OnPush, lazy feature routes, layers of `angular-new-module-scaffold` |
| Styling | SCSS and Tailwind CSS through PostCSS, exact versions pinned |
| Rendering | client side, no SSR, zoneless |
| Text | `pt-BR` by default (`en` available); code and folders in English |
| Tests and lint | none configured |
| Development port | `4200`, explicit in `npm start` |
| Network | package registry only; no server started and no application API request |

## Ready for development

The project is done only when:

- the validator reports 0 errors and the production build passes;
- there is no placeholder, leftover test reference or unregistered route;
- the home `doc.md` records the real verification result;
- the summary says what was edited, what was only proposed and what was not run.

If any item cannot be met, say which one and why. Do not report partial success as full success.

## Limits

Do not run `npm start`, `ng serve`, tests, a backend, Docker or requests to an application API,
unless the user asks. Do not run `npm audit fix`. Do not create feature modules beyond the home page.
Do not add state or UI libraries, authentication, a proxy, SSR, tests or environment infrastructure
as part of the scaffold; offer them as proposals.

# angular-scaffold-config: how to use

A skill that **creates a new Angular 21 frontend**: a minimal, working shell, checked against a
contract and verified by a production build. Use it **once**, when the frontend starts. You do not run
the scripts by hand: you ask an AI tool (Claude Code, Codex, Copilot and so on) and give the project
name. The instructions the AI follows are in [SKILL.md](SKILL.md).

It is **hybrid**: about 90% deterministic (scripts and templates own every file) and 10% agentic (the
AI reads your repository, adjusts a few texts and proposes improvements, which you approve or not).

It is **self-contained**: when invoked, it uses only its own files and never reads or calls another
skill.

## 1. When to use

| Does | Does not (use instead) |
|---|---|
| Creates an Angular 21 project: strict TypeScript, standalone, zoneless, no SSR, SCSS | Add a module or change an existing project |
| Configures Tailwind CSS through PostCSS, with pinned versions | Write an API contract |
| Creates the shell: lazy home route, `HttpClient`, typed error boundary | Add state or UI libraries, authentication, a proxy or tests |
| Creates the initial structure of the features you name | Invent entities, rules, endpoints or forms |
| Applies its own standard: layers, naming, SOLID, Angular practices | Depend on any other skill |
| Validates the result and runs the production build | Start a server, run tests or call your API |
| Proposes improvements with evidence | Apply them without your approval |
| Refuses to touch an existing folder | Overwrite anything (there is no `--force`) |

## 2. Prerequisites

- Node.js `^20.19.0`, `^22.12.0` or `>=24.0.0`, and npm.
- Access to the npm registry (public, through the corporate proxy, or an internal mirror set in
  `.npmrc`). The generator checks it before creating anything; the CLI and every dependency are
  downloaded from it.
- A parent folder that **already exists** and is not inside an Angular workspace. The project is
  created in `<parent>/<name>`, which **must not exist**.

## 3. What to provide

| Information | Required | Notes |
|---|---|---|
| Project name | **Yes** | kebab-case. If missing, the AI asks and creates nothing |
| Parent folder | No | Default: the root of the current workspace |
| Features | No | Each gets a lazy route, a page, a header link and `doc.md` |
| Application title | No | Default: the name in Title Case |
| Language of screen text and docs | No | `pt-BR` (default) or `en` |
| Angular CLI version | No | Respected when given (21 or later). Otherwise the global CLI of the machine if it is 21 or later, else the pinned 21.x |

## 4. How to ask

```text
/angular-scaffold-config

Create the frontend.
- Name: app-finance-controller
- Parent folder: C:\projects\finance-controller
- Title: Finance Controller
- Features: categories (/categorias) and transactions (/lancamentos)
```

Other tools: cite the skill by name, or point to its `SKILL.md` and ask the tool to follow it. The
tool needs to run commands (`node`, `npm`).

## 5. What the AI does, in order

| Step | Kind |
|---|---|
| 1. Completes the request (at most 3 questions) | agentic |
| 2. Reads the surroundings and summarizes them in 5 lines | agentic, read-only |
| 3. Shows the plan (`scaffold.mjs --dry-run`) | deterministic |
| 4. Generates (`scaffold.mjs`) | deterministic |
| 5. Validates and builds (`validate.mjs --record`) | deterministic |
| 6. Reviews: allowed text updates and up to 5 proposals | agentic |
| 7. Reports, saying what was edited, proposed and not run | fixed template |

## 6. Generated structure

```text
app-finance-controller/
  .scaffold.json     manifest used to detect later edits
  .postcssrc.json
  package.json       scripts: start (port 4200) and build
  src/styles.scss    starts with @use 'tailwindcss';
  src/app/
    app.ts / app.html / app.config.ts / app.routes.ts
    core/http/       api-base-url-token.ts, api-error.ts, api-error-interceptor.ts
    layout/          app-header (only with features)
    features/home/   home.routes.ts, doc.md, pages/home-page.ts and .html
    features/<name>/ the same shape, one per requested feature
```

The API base URL is `/api` until the contract and the environment are defined. Details in
[references/generation.md](references/generation.md); the standard behind it in
[architecture.md](references/architecture.md), [naming.md](references/naming.md),
[solid.md](references/solid.md) and [angular-practices.md](references/angular-practices.md).

## 7. Running the scripts by hand

```bash
node <skill>/scripts/scaffold.mjs --output <parent> --project-name <name> --dry-run
node <skill>/scripts/scaffold.mjs --output <parent> --project-name <name> \
  --feature "categories:categorias:Categorias"
node <skill>/scripts/validate.mjs <parent>/<name> --record
```

## 8. Maintaining the skill

| To change | Edit |
|---|---|
| Versions | [assets/versions.json](assets/versions.json) |
| Generated files | `assets/template/` and `assets/locales/` |
| Rules | `scripts/validate.mjs`, `scripts/check-architecture.mjs` and [references/verification.md](references/verification.md) |
| Engineering standard | `references/architecture.md`, `naming.md`, `solid.md`, `angular-practices.md` |
| What the AI may edit | `AGENT_EDITABLE` in `scripts/lib.mjs` and [references/agentic-review.md](references/agentic-review.md) |

After any change, generate a project in a temporary folder and validate it. The test cases are in
`evals/`.

## 9. Common problems

| Symptom | Cause and fix |
|---|---|
| The AI asks for the name | Expected: give the project name |
| "Target directory already exists" | The skill never overwrites. Choose another name, or remove the folder yourself |
| "The parent folder does not exist" | Create it first, or correct the path |
| "inside an existing Angular workspace" | This skill only creates new projects; choose a folder outside the workspace |
| The CLI asks for a newer Node | A later Angular major raises the minimum; update Node or keep Angular 21 |
| "Registry check failed ... could not be reached" (`ETIMEDOUT`, `ENOTFOUND`) | Blocked network. Configure `proxy`/`https-proxy` or an internal `registry` with `npm config set`. Nothing was created |
| "Registry check failed ... certificate" (`SELF_SIGNED_CERT_IN_CHAIN`) | A corporate proxy inspects HTTPS. `npm config set cafile <certificate.pem>` |
| "Registry check failed ... does not have this package or version" (`E404`) | The mirror lacks that version. Ask for it there, or pass `--angular-cli` with a version it has |
| The plan shows `pinned: no global Angular CLI` | Expected when the machine has no global CLI 21+. Pass `--angular-cli`, or install one with `npm install -g @angular/cli@21` |
| A partial folder was left | Generation failed midway. Inspect it, delete it and retry |
| `[drift]` warnings | A file outside the editable list changed after generation |
| `[format]` error | Run `npx prettier --write` on the listed files |
| After adding features the validator warns | Expected: it is meant for the fresh scaffold |

## 10. After the scaffold

`cd <name>`, `npm start`, open `http://localhost:4200`. Implement the first feature inside its
folder, creating `ui/`, `data-access/` and `domain/` as real files appear, following
[references/architecture.md](references/architecture.md).

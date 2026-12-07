# Generation: what the generator produces

The result follows [architecture.md](architecture.md), [naming.md](naming.md),
[solid.md](solid.md) and [angular-practices.md](angular-practices.md).

## Steps

1. `ng new <name>` with the Angular CLI chosen in this order: the version the request passed; otherwise the global CLI installed on the machine, when it is 21 or later (run from disk, not downloaded); otherwise the pin in `assets/versions.json`. The global CLI runs as
   `node <npm root -g>/@angular/cli/bin/ng.js`; the others through `npx --yes @angular/cli@<version>`. Flags: `--routing --style=scss --standalone --strict
   --zoneless --ssr=false --skip-tests --skip-git --package-manager=npm --defaults
   --interactive=false --ai-config=none`.
2. Remove the CLI sample application (`src/app/`) and `tsconfig.spec.json`.
3. Copy `assets/template/` and `assets/locales/<language>/`. With features, apply
   `assets/with-features/` and one copy of `assets/feature/` per `--feature`.
4. Leave only the scripts `start` (`ng serve --port 4200`) and `build` (`ng build`).
5. `npm install --save-dev --save-exact` with the Tailwind versions in `assets/versions.json`.
6. Format the generated files with the Prettier that the CLI installed.
7. Write `.scaffold.json`: inputs, features, the CLI used and where it came from, pins and a hash of each generated file. Commit it; the
   validator uses it to tell what was edited afterwards.

## Result

```text
<name>/
  .scaffold.json          manifest
  .postcssrc.json         Tailwind through PostCSS
  README.md               commands and structure, replaces the CLI text
  .vscode/                launch and tasks for "start" only
  src/
    index.html            language and title
    styles.scss           starts with @use 'tailwindcss';
    main.ts
    app/
      app.ts  app.html  app.config.ts  app.routes.ts      composition
      core/http/
        api-base-url-token.ts        API_BASE_URL, default '/api'
        api-error.ts                 ApiError { status, message, body }
        api-error-interceptor.ts     apiErrorInterceptor
      layout/                        only with --feature
        app-header.ts  app-header.html
      features/home/
        home.routes.ts  doc.md  pages/home-page.ts  home-page.html
      features/<feature>/            one per --feature
        <feature>.routes.ts  doc.md  pages/<feature>-page.ts  <feature>-page.html
```

Other CLI files (`angular.json`, `tsconfig*.json`, `.editorconfig`, `.prettierrc`, `public/`) stay as
the CLI writes them.

## What "initial structure of a feature" means

A lazy route, a page that says it is not implemented, a header link and a filled `doc.md`. No entity,
rule, endpoint, form or store: those come from real requirements, and `ui/`, `data-access/` and
`domain/` are created with their first real file.

## Decisions

| Decision | Reason |
|---|---|
| A feature starts with `pages/` only | A folder exists only when it receives a file |
| `layout/` only when there are features | A header with a single link to itself adds nothing |
| Pages loaded with `loadComponent`, features with `loadChildren` | Each is downloaded only when needed |
| `ApiError.body` keeps the raw response | A feature can show field errors without changing `core/` |
| `withComponentInputBinding()` | Route parameters arrive as inputs |
| Token and boundary registered, no request made | The build never depends on a running API |
| No `tailwind.config.*` | Tailwind 4 with PostCSS does not need it |

## Changing the output

Edit the files in `assets/`, then generate a project in a temporary folder, with and without
`--feature`, and validate both. A new placeholder (`__NAME__`) must be given a value in
`applyTemplate` (`scripts/scaffold.mjs`) or in `featureFiles` (`scripts/lib.mjs`). A new language is
a new folder in `assets/locales/` plus `assets/feature/doc.<language>.md`.

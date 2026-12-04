# Architecture: what the generator produces

The layout and names follow `angular-new-module-scaffold`, so the first real module fits in without
rework.

## Generation, in order

1. `npx --yes @angular/cli@<pin> new <name>` with `--routing --style=scss --standalone --strict
   --zoneless --ssr=false --skip-tests --skip-git --package-manager=npm --defaults
   --interactive=false --ai-config=none`.
2. Remove the CLI sample application (`src/app/`) and `tsconfig.spec.json`.
3. Copy `assets/template/` and `assets/locales/<language>/`, replacing the placeholders.
4. Leave only the scripts `start` (`ng serve --port 4200`) and `build` (`ng build`).
5. `npm install --save-dev --save-exact` with the Tailwind versions in `assets/versions.json`.
6. Format the template files with the Prettier that the CLI installed.
7. Write `.scaffold.json`: inputs, pins and a hash of each generated file. Commit it; the validator
   uses it to tell what was edited afterwards.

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
      features/home/
        home.routes.ts               HOME_ROUTES, loadComponent
        doc.md
        pages/home-page.ts  home-page.html
```

Other CLI files (`angular.json`, `tsconfig*.json`, `.editorconfig`, `.prettierrc`, `public/`) stay as
the CLI writes them.

## Decisions

| Decision | Reason |
|---|---|
| `features/home/` has only `pages/` | A folder exists only when it receives a file |
| Home page loaded with `loadComponent` | Same rule the module checker enforces |
| `ApiError.body` keeps the raw response | A module can show field errors without changing `core/` |
| `withComponentInputBinding()` | Modules can read route parameters as inputs |
| Token and boundary registered, no request made | The build never depends on a running API |
| No `tailwind.config.*` | Tailwind 4 with PostCSS does not need it |

## Names

Files in kebab-case with a role suffix and a hyphen, never a dot: `home-page.ts`,
`api-error-interceptor.ts`, `api-base-url-token.ts`. Classes in PascalCase (`HomePage`), route
constants in upper snake case (`HOME_ROUTES`), selectors with the `app-` prefix. The full standard is
in the `naming.md` reference of `angular-new-module-scaffold`.

## Changing the output

Edit the files in `assets/`, then generate a project in a temporary folder and run the validator on
it. Placeholders are `__APP_TITLE__`, `__LANG__` and `__HOME_MESSAGE__`; a new one must be added to
`applyTemplate` in `scripts/scaffold.mjs`. A new language is a new folder in `assets/locales/` with
the same files.

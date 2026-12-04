# Verification

## 1. Validator

```bash
node <skill>/scripts/validate.mjs <project> --record
```

| Option | Use |
|---|---|
| `--record` | writes the result into the home `doc.md` |
| `--skip-build` | static rules only, for a quick recheck; the project is not verified until a full run passes |

Exit code: `0` no errors, `1` at least one error, `2` invalid usage. `ERROR` blocks delivery.
`WARNING` asks for review: fix it or explain it in the summary. `INFO` is for the record.

| Rule | Checks |
|---|---|
| `required` | every template file and the workspace files exist |
| `scripts` | `start` on port 4200 and `build`; extra scripts warn |
| `angular`, `strict`, `zoneless`, `ssr` | major 21 or later, strict TypeScript and templates, no zone.js, no SSR |
| `tailwind` | dependencies, pins, PostCSS plugin, style import, and a utility present in the built CSS |
| `route` | `loadChildren` and `loadComponent` |
| `http` | interceptor registered, no absolute URL in application code |
| `tests` | leftovers that point to a test runner that does not exist |
| `placeholder` | nothing left unfilled |
| `drift`, `edited` | changes since generation, outside or inside the editable list |
| `format` | Prettier on `src/` |
| `build` | `npm run build` passes; build warnings are surfaced |
| module checker | when `angular-new-module-scaffold` is installed next to this skill, its checker runs on `features/home` |

The validator is meant for a fresh scaffold. Once modules are added, `app.routes.ts` and other files
legitimately drift; use the module checker and the project's build from then on.

## 2. Manual check (only if the user asks to run the app)

- `npm start`, open `http://localhost:4200`: title and message appear.
- An unknown address redirects to `/`.

If the interface was not seen running, say so. Do not declare validated what was not executed.
Report the command, the error and the limitation.

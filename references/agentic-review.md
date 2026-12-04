# Agentic review: the 10%

Run it once, after the validator passes. It has three parts: look, update, propose. It stays small on
purpose: if it starts to look like development, it belongs in a proposal.

## 1. Points to analyze

Look at each; report only what has something to say.

| Point | How to look | Typical finding |
|---|---|---|
| Version currency | `npm view @angular/cli dist-tags --json`; `npm view tailwindcss version`; compare with `assets/versions.json` | A newer patch, minor or major than the pin |
| Security | `npm audit --omit=dev` and `npm audit` in the project | Production findings matter first; say if they are only in build tooling |
| Build output | warnings, budgets and sizes printed by the validator | Budget close to the limit, deprecation warning |
| Fit with the repository | the Step 0 summary | Backend on another port with no proxy, base path different from `/api`, root `.gitignore` or CI not covering the app |
| Readability | pages, header, `README.md`, `doc.md` | Generic title when the product has a name |
| Design of what comes next | the features and their requirements against [architecture.md](architecture.md) and [solid.md](solid.md) | Which layers each feature will need, shared behavior, a boundary that deserves a token |
| Next-step gaps | `package.json` | No test runner, no lint, API client not generated from an existing contract |

`npm view` and `npm audit` only talk to the package registry. If they fail, say the point was not
checked.

## 2. Updates allowed without asking

Apply one only when the request or a repository file gives the information. Do not invent a product
description.

| File | Allowed change |
|---|---|
| `src/index.html` | the `<title>` text |
| `src/app/layout/app-header.html` | link and label text |
| `src/app/features/<feature>/<feature>.routes.ts` | the route `title` text |
| `src/app/features/<feature>/pages/*.html` | visible text; keep structure, classes and ARIA attributes |
| `src/app/features/<feature>/doc.md` | Purpose, Assumptions, Open items (not the verification line) |
| `README.md` | facts about this repository: backend, contracts, how the app fits in |

Then run `validate.mjs <project> --record` again. These files appear as `INFO [edited]`. Anything else
appears as `WARNING [drift]`: undo it, or show the approval that covers it.

## 3. Proposals

Everything else. At most 5, ordered by value, each with evidence from this run. Opinions without
evidence are left out.

```text
1. <title>
   Evidence: <command output, file or line>
   Benefit: <what gets better>
   Cost or risk: <effort, breaking change, new dependency>
   How: <command or files>
```

- A new version of a pinned package is a proposal to edit `assets/versions.json` in the skill,
  followed by a temporary scaffold and validation before it is accepted.
- Never propose `npm audit fix --force`: it can move the project across major versions.
- A flaw in the generator or the validator is also a proposal: describe it and the change to the
  skill. Do not patch around it inside the generated project.
- After approval, apply only what was approved, run the validator again and explain each remaining
  warning.

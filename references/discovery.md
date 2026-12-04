# Step 0: learn from the surroundings

Read-only. The new project does not exist yet, so look at the folder that will receive it. The goal is
to choose the inputs well and to catch conflicts before generating. It does not change the contract.

## Checklist

| Where to look | What to find out |
|---|---|
| Repository instructions (`CLAUDE.md`, `AGENTS.md`, `README.md`, specs) | Naming of applications, language, mandatory tools, rules for the frontend |
| Sibling folders | Existing backend or other applications; naming pattern such as `app-<product>` and `api-<product>` |
| Backend configuration | Port, base path (is it `/api`?), CORS origins |
| OpenAPI contracts | Where they are and whether any is approved |
| Root `.gitignore`, CI workflows | Whether `node_modules` and `dist` are covered; how a frontend would be built in CI |
| Ports in use by the repository (compose files, scripts) | Conflict with `4200` |

Do not open secret files (`.env`, keys). Do not open skill folders (`.claude/skills/`,
`.agents/skills/`, `.codex/skills/` and the like), and exclude them from searches. Do not start any
service.

## Mandatory summary

```text
Surroundings
1. Repository: <monorepo | standalone folder | other>; instructions: <files read | none>.
2. Naming and language: <pattern found | none>; text language <pt-BR | en>.
3. Backend: <stack, port, base path | none found>.
4. Contracts: <OpenAPI files | none>.
5. Conflicts: <port, tool or folder conflicts | none>.
```

An empty folder is a valid finding: say so in five short lines and move on.

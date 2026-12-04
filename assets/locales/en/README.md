# __APP_TITLE__

Angular frontend created by the `angular-frontend-scaffold` skill: TypeScript strict mode,
standalone APIs, zoneless, no SSR, SCSS and Tailwind CSS.

## Commands

| Command | What it does |
|---|---|
| `npm install` | Installs dependencies |
| `npm start` | Development server at `http://localhost:4200` |
| `npm run build` | Production build into `dist/` |

There is no test runner or linter yet.

## Structure

```text
src/app/
  core/http/       API base URL token and error boundary
  features/        one folder per business module
```

The API base URL defaults to `/api`. No proxy or backend is configured.

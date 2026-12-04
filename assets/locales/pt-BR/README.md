# __APP_TITLE__

Frontend Angular criado pela skill `angular-frontend-scaffold`: TypeScript em modo estrito, APIs
standalone, zoneless, sem SSR, SCSS e Tailwind CSS.

## Comandos

| Comando | O que faz |
|---|---|
| `npm install` | Instala as dependências |
| `npm start` | Servidor de desenvolvimento em `http://localhost:4200` |
| `npm run build` | Build de produção em `dist/` |

Ainda não há test runner nem linter.

## Estrutura

```text
src/app/
  core/http/       token da URL base da API e fronteira de erros
  features/        uma pasta por módulo de negócio
```

A URL base da API é `/api` por padrão. Nenhum proxy ou backend está configurado.

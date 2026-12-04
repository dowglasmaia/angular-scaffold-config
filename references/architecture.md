# Architecture standard

Modular by business feature, with the useful part of DDD and Clean Architecture and no
fragmentation.

## The application

```text
src/app/
  app.ts  app.config.ts  app.routes.ts     composition
  core/<topic>/        application singletons (http, auth, config)
  shared/<topic>/      stateless code with two or more real consumers
  layout/              the shell: header, menu
  features/<feature>/  one folder per business capability (bounded context)
```

## A feature

```text
features/<feature>/
  <feature>.routes.ts   always: routes and providers
  doc.md                always
  public-api.ts         only if another feature consumes something
  pages/                components bound to a route
  ui/                   the feature's presentational components
  data-access/          HTTP, storage, mappers and state
  domain/               models and pure rules in plain TypeScript
```

| Concept | Where it lives |
|---|---|
| Entities, value objects, business rules | `domain/` |
| Use cases and orchestration | store methods in `data-access/` |
| Gateways and repositories | `<feature>-api.ts` or `<feature>-repository.ts` |
| Presentation | `pages/` and `ui/` |
| Composition and injection | `<feature>.routes.ts` |

There is no `application/` folder: on the frontend it almost always becomes pass-through.

## Dependencies

```text
pages ──> ui ──> domain
  │                ▲
  └──> data-access ┘
```

| From | May import from its own feature | May not |
|---|---|---|
| `pages` | `pages`, `ui`, `data-access`, `domain` | use `HttpClient` directly |
| `ui` | `ui`, `domain`; `import type` from `data-access` | inject a store, API or `HttpClient` |
| `data-access` | `data-access`, `domain` | import `pages` or `ui` |
| `domain` | `domain` | Angular, RxJS, HTTP, DTOs |

- Features import from `core/` and `shared/`; the reverse is forbidden.
- Between features, only through `features/<other>/public-api.ts`, with no cycles.

## When a folder exists

Never create an empty folder, a placeholder or a "sample" file to hold one. Layers are flat.

| Question | If yes | If no |
|---|---|---|
| Is there a route? | `pages/` | no `pages/` |
| A component used twice, or a large block with its own interface? | `ui/` | the markup stays in the page |
| Hand-written HTTP or storage, or state shared between pages? | `data-access/` | state in the page |
| A pure rule, or a model different from the DTO? | `domain/` | use the contract types |
| Does another feature need something? | `public-api.ts` | do not create it |

More than about 20 files in a layer means the feature should be split, not subdivided.

## Composition

```ts
// features/categories/categories.routes.ts
export const CATEGORIES_ROUTES: Routes = [
  {
    path: '',
    providers: [CategoriesApi, CategoriesStore],
    children: [
      {
        path: '',
        title: 'Categories',
        loadComponent: () => import('./pages/category-list-page').then((m) => m.CategoryListPage),
      },
    ],
  },
];
```

```ts
// app.routes.ts, before the '**' route
{
  path: 'categories',
  loadChildren: () =>
    import('./features/categories/categories.routes').then((m) => m.CATEGORIES_ROUTES),
},
```

The route injector may outlive navigation: a page reloads or resets store state on entry.

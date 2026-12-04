# Angular practices (Angular 21 or later)

Rules marked **V** are checked by `validate.mjs`; the others are reviewed by reading.

## Components and templates

- Standalone APIs, no NgModules. **V**
- `ChangeDetectionStrategy.OnPush` in every component. **V**
- `inject()`, `input()`, `output()`, `model()`; the `host` property instead of host decorators. **V**
  (warning)
- `@if`, `@for` (with a stable `track`) and `@switch`. **V**
- `class` and `style` bindings instead of `ngClass` and `ngStyle`.
- Templates stay declarative: derived values in `computed`, no method that recalculates on each check.

## State and reactivity

- Signals for synchronous and derived state; `computed` for derivation, `linkedSignal` for state that
  resets with its source; `effect` only to reach something outside signals.
- RxJS for asynchronous flow, cancellation and concurrency. No `subscribe` inside `subscribe`;
  end manual subscriptions with `takeUntilDestroyed`, or use `toSignal`.
- Each piece of data has a single owner.
- Experimental APIs (for example Signal Forms in Angular 21) only with an explicit decision.

## Types

- Strict TypeScript and strict templates. **V** No `any`: use `unknown` and narrow. **V** (warning)
- Data from outside (HTTP of uncertain shape, storage) enters as `unknown`.

## Forms, errors and states

- Typed reactive forms, a message per field, no double submission.
- Every data journey has loading, empty, error and success; an error never becomes an empty list.
  **V** (warning, in features)
- HTTP lives in `data-access/`. **V** Addresses come from `API_BASE_URL`. **V**

## Routing and performance

- Lazy routes: `loadChildren` per feature, `loadComponent` per page. **V**
- Module providers declared on the route.
- `@defer` for heavy blocks below the fold; `NgOptimizedImage` for static images.
- Respect the bundle budgets in `angular.json`.

## Accessibility

- Semantic elements, labels on controls, keyboard reachable, visible focus.
- Headings in order; `aria-current` on the active navigation link.

## Security

- Nothing secret in the frontend: the bundle is public.
- Do not bypass the sanitizer. **V** (warning)
- No tokens or sensitive personal data in `localStorage`.
- Authorization is enforced by the backend; guards are only navigation.

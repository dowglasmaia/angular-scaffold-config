# Naming standard

Code and folders in English. Screen text, visible URLs and `doc.md` in the language of the project.

## Files and classes

Files in kebab-case, matching the class name; the role is a suffix joined by a hyphen, never a dot.
The only dotted names are `*.routes.ts`, `app.config.ts` and `*.spec.ts`.

| Element | Folder | File | Name in code |
|---|---|---|---|
| Routes | feature root | `categories.routes.ts` | `CATEGORIES_ROUTES` |
| Page | `pages/` | `category-list-page.ts` | `CategoryListPage` |
| Component | `ui/` | `category-form.ts` | `CategoryForm` |
| HTTP client | `data-access/` | `categories-api.ts` | `CategoriesApi` |
| Local persistence | `data-access/` | `categories-repository.ts` | `CategoriesRepository` |
| State | `data-access/` | `categories-store.ts` | `CategoriesStore` |
| Mapper | `data-access/` | `category-mapper.ts` | `toCategory()` |
| DTO | `data-access/` | `category-dto.ts` | `CategoryDto` |
| Model | `domain/` | `category.ts` | `Category`, `CategoryFilter` |
| Pure rules | `domain/` | `category-rules.ts` | `canDeleteCategory()` |
| Guard, interceptor | where used | `category-exists-guard.ts` | `categoryExistsGuard` |
| Pipe, directive | `ui/` or `shared/` | `money-pipe.ts` | `MoneyPipe` |
| Token | next to its owner | `api-base-url-token.ts` | `API_BASE_URL` |

- Feature in the plural; entity, page and component in the singular.
- No `.component` or `.service`, no `I` before an interface, no `utils`, `helpers`, `manager`.
- Selectors use the `prefix` of `angular.json`: `app-category-form`.

## Members

| Context | Pattern | Examples |
|---|---|---|
| API and repository | short verb | `list()`, `getById(id)`, `create(input)` |
| Store | verb and entity | `loadCategories()`, `deleteCategory(id)` |
| Screen events | `on` and intent | `onSubmit()`, `onCancel()` |
| `output()` | what happened, without `on` | `saved`, `deleteRequested` |
| `input()` | noun | `category`, `disabled` |
| Booleans | `is`, `has`, `can`, `should` | `isLoading`, `canSave` |
| Signals | noun; private writable with `_` | `_categories`, `categories` |
| Observables | `$` suffix | `search$` |

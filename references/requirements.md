# Requirements: the inputs

The request decides these values. Nothing else about the generated files is configurable.

| Input | Flag | Required | Rule | Default |
|---|---|---|---|---|
| Project name | `--project-name` | **Yes** | kebab-case, starts with a letter | none: ask |
| Parent folder | `--output` | Yes | must already exist; the project goes in `<parent>/<name>` | the root of the current workspace or repository, stated as an assumption |
| Features | `--feature name[:url-path[:Title]]`, repeatable | No | name and path in kebab-case; `home`, `core`, `shared`, `layout` are reserved | only `home`; path = name, title = name in Title Case |
| Application title | `--title` | No | up to 60 letters, numbers, spaces, `.`, `_`, `-` | the name in Title Case |
| Text language | `--language` | No | `pt-BR` or `en`: screen text, project `README.md`, `doc.md` | the language of the repository's documents; otherwise `pt-BR` |
| Angular CLI | `--angular-cli` | No | `@angular/cli@<version>`, major 21 or later | the global CLI of the machine when it is 21 or later; otherwise the pin in `assets/versions.json` |

## Features

- Names in English and in the plural (`categories`), as in [naming.md](naming.md).
- With `pt-BR` text, pass the visible address and title in Portuguese:
  `--feature "categories:categorias:Categorias"`.
- Only the features the request names. Details about fields, rules or endpoints are not generated:
  record them as next steps, with the layers each would need ([architecture.md](architecture.md)).

## Questions

- Only a missing project name blocks. Ask it in the user's language.
- Ask at most 3 questions in one message. Besides the name, ask only what would change the result and
  cannot be read from the request or the repository, and give the default for each.
- A request with a name and a location needs no question.

## Requests outside the contract

| The request asks for | Do |
|---|---|
| SSR, zone.js, NgModules, another package manager or CSS framework | Say the scaffold does not produce it, offer to create the standard project, and stop if that is not acceptable |
| Tests, lint, proxy, authentication, a UI library | Create the standard project, then list it as a proposal; apply it only if the same request already approved it |
| Another port | Create the standard project; changing the script is a proposal the request has approved. Expect a `[scripts]` error and explain it |
| A specific Angular version | Pass `--angular-cli` with it, 21 or later; it wins over the global CLI and the pin. The CLI may require a newer Node; report its message if it does |
| A feature such as "with a login screen" | Create its initial structure with `--feature`; say that the behavior is not implemented |

If the repository's instructions conflict with the contract (for example, they require Yarn), point
out the conflict before generating and ask.

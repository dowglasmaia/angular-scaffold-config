# __FEATURE_TITLE__

## Purpose

Initial structure of the __FEATURE_TITLE__ feature; its behavior is not implemented yet.

## Requirements source

`angular-scaffold-config` generator; no OpenAPI contract and no business rule yet.

## Journeys and routes

| Journey | Route | Expected result |
|---|---|---|
| Open the feature | `/__FEATURE_PATH__` | The page shows the feature title and the "not implemented" message |

## Structure and state

- `pages/`: the single route component. No state.
- Add `ui/`, `data-access/` and `domain/` only with their first real file.

## Assumptions

- The page is a starting point and carries no business rule.

## QA script

| Scenario | Steps | Expected result |
|---|---|---|
| Navigation | Run `npm start` and use the header link | The page opens at `/__FEATURE_PATH__` |
| Direct address | Open `http://localhost:4200/__FEATURE_PATH__` | The same page is shown |

## Verification performed

- <!-- verification --> not yet run

## Open items before production

- Describe and implement the feature behavior.

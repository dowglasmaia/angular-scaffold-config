# Home

## Purpose

Provide the initial screen of the application and prove that lazy navigation works without an API.

## Requirements source

`angular-frontend-scaffold` generator; there is no OpenAPI contract for this module.

## Journeys and routes

| Journey | Route | Expected result |
|---|---|---|
| Open the application | `/` | The home page shows the application name and a welcome message |

## Structure and state

- `pages/`: the single route component. No state.

## Assumptions

- This page is a placeholder for the first real feature and carries no business rule.

## QA script

| Scenario | Steps | Expected result |
|---|---|---|
| Happy path | Run `npm start` and open `http://localhost:4200` | Title and welcome message are shown |
| Unknown address | Open `http://localhost:4200/anything` | The application redirects to `/` |

## Verification performed

- <!-- verification --> not yet run

## Open items before production

- Replace the home page with the first real feature.

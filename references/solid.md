# SOLID in this frontend

SOLID is a way to find the right boundary, not a reason to add files. Apply a principle when its
signal appears.

| Principle | In Angular | Signal that it is broken | Fix |
|---|---|---|---|
| **S**ingle responsibility | A component presents, a store orchestrates, an API talks HTTP, `domain/` decides | A component injects `HttpClient`, or calculates business values | Move each job to its layer |
| **O**pen/closed | Extend by composition: inputs, content projection, multi providers | A `switch` on a type that grows with every new case | One implementation per case, chosen by provider or map |
| **L**iskov substitution | Whatever is bound to a token honors the same contract | A substitute throws where the original returns empty, or never completes | Align behavior, or split the contract |
| **I**nterface segregation | A component receives only what it renders; `public-api.ts` exports only what is consumed | An input takes a whole store or a large object to read one field | Narrow inputs and exports |
| **D**ependency inversion | Depend on a token when the implementation really varies | A feature builds its own URL, or imports another feature's internals | Inject configuration; go through `public-api.ts` |

## Dependency inversion, when it pays off

The generated project already has one case: `API_BASE_URL` keeps the address out of the features.

```ts
// domain/exchange-rates.ts: the port, only with two real implementations
export abstract class ExchangeRates {
  abstract rate(from: string, to: string): Observable<number>;
}

// <feature>.routes.ts: the composition chooses
providers: [{ provide: ExchangeRates, useClass: ExchangeRatesApi }];
```

## Do not

- Create an interface or abstract class for every class.
- Add a service that only forwards calls, or a mapper that copies field by field.
- Use component inheritance to share behavior: prefer composition, a directive or a function.
- Build for a variation nobody asked for.

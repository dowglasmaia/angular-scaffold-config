# Home

## Objetivo

Fornecer a tela inicial da aplicação e comprovar que a navegação lazy funciona sem depender de API.

## Fonte dos requisitos

Gerador `angular-frontend-scaffold`; não há contrato OpenAPI para este módulo.

## Jornadas e rotas

| Jornada | Rota | Resultado esperado |
|---|---|---|
| Abrir a aplicação | `/` | A página inicial mostra o nome da aplicação e uma mensagem de boas-vindas |

## Estrutura e estado

- `pages/`: o único componente de rota. Sem estado.

## Premissas

- Esta página é um espaço reservado para a primeira funcionalidade real e não tem regra de negócio.

## Roteiro de QA

| Cenário | Passos | Resultado esperado |
|---|---|---|
| Caminho feliz | Rodar `npm start` e abrir `http://localhost:4200` | Título e mensagem de boas-vindas visíveis |
| Endereço desconhecido | Abrir `http://localhost:4200/qualquer-coisa` | A aplicação redireciona para `/` |

## Verificação executada

- <!-- verification --> ainda não executada

## Pendências antes de produção

- Substituir a página inicial pela primeira funcionalidade real.

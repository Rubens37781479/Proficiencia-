# Contratos da API de avaliação

O Vite encaminha as rotas `/api` para `127.0.0.1:8000`. O OpenAPI do FastAPI detalha os tipos completos em `/docs` e `/openapi.json`.

| Método e caminho | Retorno |
| --- | --- |
| `GET /api/questionnaire` | Versão, escala ordenada e lista de perguntas gerais com `id` e `prompt` |
| `GET /api/areas` | Metadados públicos por identificador de área, com dimensões, especializações e habilidades associadas |
| `POST /api/evaluations` | Resultado geral, versões, cobertura, dimensões, recomendações e identificadores com evidência insuficiente |
| `GET /api/areas/{area}/questionnaire` | Questionário complementar com a mesma estrutura do geral |
| `POST /api/areas/{area}/evaluations` | Versão, área e índices por especialização respondida |

Exemplo de envio geral parcial:

```json
{"version":"geral-3","answers":[{"id":"inicio-2","value":4}]}
```

O retorno usa `answered: 1` e `total: 10`. Como uma resposta não basta para avaliar uma área ou dimensão, `recommendations` fica vazia, os índices das dimensões são nulos e `insufficient` lista as 13 áreas. Para um envio completo com todas as respostas iguais a 4, as 13 recomendações ficam com índice 100 e posição 1.

Cada recomendação informa `id`, `rank`, `score`, `direct_score`, `profile_score`, `answered`, `dimensions` e `evidence`. Cada evidência informa `id`, `prompt` e `value`. Nenhum nome de estudante faz parte do contrato.

Novos formulários usam `geral-3`. Envios em andamento de `geral-2` ainda são processados com o catálogo anterior. A API aceita envios parciais para representar evidências ausentes. O formulário exige todas as respostas. IDs únicos por envio, valores inteiros estritos de 0 a 4 e campos conhecidos são validados. Área desconhecida retorna 404, versão indisponível retorna 409 e respostas ou corpos inválidos retornam 422. Os dois endpoints de cálculo respondem com `Cache-Control: no-store` e não criam registros. Enviar a mesma avaliação novamente devolve o mesmo resultado.

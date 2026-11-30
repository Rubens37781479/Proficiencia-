# Relatório de implementação da avaliação vocacional

## Diagnóstico e entrega

A branch `main` estava sem alterações locais. O projeto usava avaliação de 13 perguntas e pontuação no React. Quatro testes e o build original passaram. Não existiam API, modelos de banco ou migrações, e o Compose continha apenas o serviço PostgreSQL.

A implementação introduziu 39 atividades gerais, um motor RIASEC experimental no FastAPI, um ranking que recomenda apenas áreas elegíveis, explicações baseadas nas respostas, seis barras de interesse e aprofundamentos nas 13 áreas. Os componentes de foco, transição, aurora, pausa, ícones e temas foram reaproveitados. Os dados de resultados concluídos ficam na sessão da aba, e os envios não criam registros no servidor.

## Inventário

| Situação | Arquivos |
| --- | --- |
| Novos no backend | `backend/app/__init__.py`, `catalog.py`, `main.py`, `occupation_catalog.py`, `recommendation.py`, `backend/requirements.txt`, `backend/requirements-dev.txt`, `backend/tests/test_recommendation.py` e `pytest.ini` |
| Novos no frontend | `frontend/src/assessment.tsx`, `frontend/src/assessment-api.ts`, `frontend/vite.config.ts`, `frontend/playwright.config.ts`, `frontend/e2e/assessment.spec.ts` e `tests/assessment-api.test.mjs` |
| Alterados no frontend | `frontend/src/main.tsx`, `frontend/src/style.css`, `frontend/package.json` e `frontend/package-lock.json` |
| Documentação | Criados `docs/API_AVALIACAO.md`, `docs/SEGURANCA_LGPD.md` e este relatório. Atualizados `README.md`, `backend/README.md`, `docs/ARQUITETURA.md`, `docs/METODOLOGIA_AVALIACAO.md` e `docs/ROADMAP.md`. Atualizado também `.gitignore` para ignorar resultados e relatórios locais do Playwright. |

Dependências diretas adicionadas: FastAPI e Uvicorn para o backend, pytest e HTTPX para testes Python e Playwright Test para testes no navegador. O banco e o Compose não foram alterados. Os cinco endpoints novos estão documentados em [Contratos da API](API_AVALIACAO.md).

## Cálculo

As médias normalizadas usam `25 × soma(peso × resposta) / soma(pesos)` sobre respostas presentes. O índice de área combina 80% da média direta com 20% da média ponderada das dimensões disponíveis. O filtro de 75/100 é aplicado à pontuação exata. Os pesos, as evidências mínimas, o limite experimental e o tratamento de empates estão detalhados na [Metodologia](METODOLOGIA_AVALIACAO.md).

## Verificação executada

| Verificação | Resultado |
| --- | --- |
| `.venv\Scripts\python.exe -m pytest -q` | 27 testes passaram, incluindo os cenários de afinidade, limites, pesos, IDs e contratos HTTP. |
| `npm.cmd --prefix frontend test` | 7 testes passaram. Incluem os testes originais e os novos testes de contrato, progresso e respostas inválidas. |
| `npm.cmd --prefix frontend exec -- tsc --noEmit -p frontend/tsconfig.json` | Sem erros de TypeScript. |
| `npm.cmd --prefix frontend run build` | Build de produção concluído. O empacotador mantém avisos relativos às dependências de interface. |
| `npm.cmd --prefix frontend run test:e2e` | 4 testes passaram no Edge com Vite e FastAPI ativos. Foram verificados o envio geral, edição e progresso, recuperação de falhas, bloqueio de envio duplicado, recarregamento, catálogo, aprofundamento múltiplo, isolamento de nova aba, teclado, temas, pausa de animações e largura de 390 px. A tela do questionário foi conferida visualmente nessa largura nos dois temas. |
| Lint e migrações | O repositório não possui tarefa de lint ou migrações aplicáveis. |

A instalação inicial encontrou um alias do Windows em vez do interpretador. O ambiente virtual foi criado com o Python 3.14.7 gerenciado pelo uv. O teste Python registra um aviso de depreciação do cliente HTTP usado pelo Starlette. O fluxo integrado registrou as falhas de rede esperadas nas simulações e verificou ausência de exceções JavaScript não tratadas durante o percurso principal.

## Limites e próximas etapas

Os índices são experimentais e dependem de autorrelato. Ainda é preciso revisar as perguntas com o público-alvo, verificar acessibilidade com tecnologias assistivas e validar o uso institucional, a privacidade e a governança antes de coletar respostas reais. Desafios de habilidades, autenticação, histórico persistente e painéis institucionais continuam no roadmap. Integrações externas ficam para uma futura curadoria ocupacional.

Siga o [README](../README.md) para iniciar a API e o frontend em terminais separados.

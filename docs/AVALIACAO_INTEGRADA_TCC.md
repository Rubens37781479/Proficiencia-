# TCC — Avaliação integrada do Proficiência

## Arquitetura

O frontend usa React, TypeScript, Vite, Motion e Lucide. A interface do questionário recebe as alternativas públicas do FastAPI, mantém o progresso em memória e na sessão da aba, e envia ao servidor o código de formulário e as respostas. O backend Python valida o contrato e devolve os relatórios de interesses e desempenho acadêmico em uma única operação. O SQLite e o cache local do IBGE atendem ao catálogo de instituições. O Proficiência não requer conta nem encaminha respostas para serviços externos.

| Responsabilidade | Código |
| --- | --- |
| Questionário e contratos versionados | `backend/app/main.py`, `frontend/src/assessment-api.ts` |
| Banco, variantes e hábitos | `backend/app/vocational_bank.py`, `backend/app/integrated_bank.py`, `backend/app/integrated.py` |
| Classificação de afinidades | `backend/app/recommendation.py`, `backend/app/catalog.py` |
| Correção, IPU e prioridade | `backend/app/integrated.py` |
| Critérios oficiais de ingresso | `backend/app/academic.py`, `backend/app/selection_catalog.py` |
| Resultados, Jornada e sessão | `frontend/src/main.tsx`, `frontend/src/assessment.tsx`, `frontend/src/integrated-preparation.tsx` |

## Fundamentação e desenho experimental

A parte vocacional usa como base conceitual o modelo RIASEC de John Holland. As dimensões representam interesses Realista, Investigativo, Artístico, Social, Empreendedor e Convencional. A aplicação usa um banco próprio ligado a 13 áreas e reaproveita o motor de recomendação existente. O estudo de validade do O*NET refere-se ao instrumento O*NET e não certifica este projeto. [Manual técnico do O*NET Interest Profiler](https://www.onetcenter.org/reports/IP_Manual.html)

O formulário padrão `geral-5` tem 30 itens de interesse, 25 questões acadêmicas e cinco itens de hábitos. As duas formas de interesse têm duas ou três questões com cada área como tema principal e nove a onze ocorrências por dimensão RIASEC. Atividades interdisciplinares ampliam a cobertura para pelo menos três evidências diretas por área nas duas formas padrão. O banco acadêmico tem seis questões autorais por área e seleciona cinco por padrão, com dois itens fáceis, dois intermediários e um avançado. A variação no último item troca o contexto dentro do mesmo conteúdo e nível previsto. O código de formulário identifica o plano e a ordem reproduzível. Ele não inclui o nome do estudante.

Cada questão acadêmica registra ID, área, conteúdo, competência, dificuldade, enunciado, alternativas, gabarito, explicação e fonte. As competências remetem aos eixos gerais da matriz do ENEM. As questões objetivas de redação cobrem argumentação, coerência, coesão e propostas de intervenção, com evidência limitada à tarefa apresentada. [Matrizes de referência do ENEM](https://www.gov.br/inep/pt-br/centrais-de-conteudo/acervo-linha-editorial/publicacoes-institucionais/avaliacoes-e-exames-da-educacao-basica/matrizes-de-referencia-enem/)

## Fórmulas

1. A partir das respostas de interesse de 0 a 4, a média ponderada de cada conjunto é multiplicada por 25 e passa para a escala de 0 a 100. Uma dimensão precisa de cinco respostas e uma área de pelo menos três evidências diretas mais uma dimensão apoiada. Por área, a combinação é `0,80 × interesse direto + 0,20 × perfil RIASEC`. A recomendação começa em 75 por padrão e o empate é preservado. “Ainda não conheço esta atividade” fica fora do cálculo.
2. O desempenho acadêmico observado em cada área é `100 × acertos / respostas válidas`. A resposta “Não sei ou prefiro não responder” conta para o progresso, mas não para o denominador. Um indicador de área exige pelo menos duas respostas válidas. Os itens são equiponderados. Os hábitos aparecem como contexto e orientações complementares.
3. O IPU é `Σ(desempenho × peso) / Σ(peso)` entre as áreas com evidência. Exige ao menos três áreas disponíveis. Os pesos padrão são iguais. Uma avaliação incompleta sinaliza resultado parcial ou evidência insuficiente.
4. A prioridade é `(100 − desempenho) × peso relativo`. Os pesos são normalizados sobre as áreas com evidência. Os limites padrão são 15, 9 e 5 para a classificação experimental. A classificação de bom desempenho também exige ao menos 80% de acertos válidos. Um edital selecionado pode mudar a prioridade quando divulga todos os pesos da referência. O edital não muda o IPU.

Exemplo de IPU: Matemática 2/5, Linguagens 3/5 e Humanas 4/5 resultam em 40, 60 e 80. Com pesos iguais, o IPU parcial é 60. Para Matemática, a prioridade entre essas três áreas é `(100 − 40) ÷ 3 = 20`. Não há conversão para a escala do ENEM ou estimativa de aprovação.

## Requisições e configuração

`GET /api/questionnaire?version=geral-5` devolve `form`, `questions` e as alternativas comuns. Use o mesmo `form` na retomada. Corte, explicações e gabarito acadêmico ficam fora do contrato de início.

```json
{
  "version": "geral-5",
  "form": "30-5-5-0000000000000001",
  "answers": []
}
```

Esse exemplo de `POST /api/evaluations` devolve um relatório sem evidências, com `academic.ipu: null` e `recommendations: []`. Ao enviar respostas válidas, o objeto `academic` inclui acertos, áreas, prioridades, tópicos, hábitos e explicações da correção. `POST /api/academic/preparation` recebe o desempenho observado quando uma instituição é escolhida e consulta as referências oficiais configuradas para oferta, edição e concorrência. Notas históricas ficam separadas do IPU. Versões anteriores continuam acessíveis, sem preencher retroativamente o relatório acadêmico.

| Ambiente do backend | Padrão |
| --- | --- |
| `PROFICIENCIA_INTEREST_ITEMS` | 30, permitido de 26 a 60 |
| `PROFICIENCIA_ITEMS_PER_ENEM_AREA` | 5, permitido de 3 a 6 |
| `PROFICIENCIA_HABIT_ITEMS` | 5, permitido de 1 a 5 |
| `PROFICIENCIA_VOCATIONAL_THRESHOLD` | 75 |
| `PROFICIENCIA_IPU_WEIGHTS` | Objeto JSON com os cinco pesos positivos ou pesos iguais |
| `PROFICIENCIA_PRIORITY_BANDS` | `15,9,5` |

As chaves de pesos são `matematica`, `natureza`, `linguagens`, `humanas` e `redacao`. Mudanças no plano ou na metodologia precisam ser registradas quando os resultados forem usados em pesquisa.

## Privacidade, verificação e próximos estudos

Nome, rascunhos e relatórios da interface ficam na aba. O encerramento limpa esses dados, objetivos e favoritos e mantém as fontes públicas. O arquivo exportado pelo estudante permanece fora da sessão, no destino de download do navegador.

Os testes automatizados cobrem formulários reproduzíveis, itens sem gabarito público, respostas inválidas, casos parciais, empates, prioridade ponderada, integração com universidades e uso de dispositivos móveis. Um teste verifica que o interesse por saúde permanece mesmo com baixo desempenho acadêmico. Um teste no navegador percorre as três categorias e confirma que o IPU aparece sem outra chamada de preparação.

Os limites e o banco são experimentais. As duas formas foram equilibradas por conteúdo e nível previsto, sem calibração psicométrica. O IPU usa uma amostra pequena de questões e não mede a probabilidade de aprovação, a TRI ou produção textual completa. Validações futuras podem envolver revisão por professores, entrevistas com estudantes, análise de dificuldade e discriminação dos itens, comparação das formas e estudos de acessibilidade. Pesquisas com estudantes devem seguir os procedimentos éticos e institucionais aplicáveis.

Para executar, consulte o [README](../README.md). A carga e a cobertura do catálogo e a configuração de critérios de ingresso estão em [Minha Jornada](MINHA_JORNADA.md).

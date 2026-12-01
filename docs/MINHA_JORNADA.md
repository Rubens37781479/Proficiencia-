# Minha Jornada — orientação e preparação universitária

A página `#/jornada` usa o resultado vocacional já validado e o último diagnóstico acadêmico salvo na aba. Uma líder única é apresentada automaticamente. Quando há empate, o estudante escolhe a área. O seletor permite explorar as 13 áreas e suas graduações mesmo sem avaliação. A escolha muda o tema geral através do mesmo sistema de temas e Career Wave do Career Horizon.

O painel principal contém afinidade e evidências, desempenho, plano automático, pesquisa de instituições e meta. O diagnóstico e as ferramentas de comparação, planejamento manual, notas e histórico abrem sob demanda. Minha Jornada, trilhas, questionário vocacional e Career Horizon compartilham a navegação existente.

## Avaliação e prioridades

`GET /api/academic/questionnaire?version=diagnostico-2` fornece 22 questões autorais de níveis introdutório e intermediário. O filtro `discipline` continua disponível. `POST /api/academic/evaluations` corrige as alternativas por versão e retorna acertos, disciplina, tópico e explicação. A versão antiga continua disponível para os registros anteriores. As questões avaliam apenas a evidência observada e não substituem uma avaliação educacional formal ou o ENEM.

As barras agregam disciplinas por eixo usando `100 × acertos / respostas`. São exigidas duas respostas para apresentar um índice. A produção textual aparece como não avaliada. Questões objetivas de coesão e argumentação podem orientar prática, mas não geram nota de redação. O plano usa tópicos respondidos incorretamente em disciplinas com ao menos duas respostas. Ordena pela proporção de acertos, com um ajuste de 0,15 para disciplinas relevantes à graduação, e preserva conclusões por disciplina e tópico. Os feedbacks são explicações autorais das questões e os links para materiais públicos apontam ao Inep. [Provas e gabaritos](https://www.gov.br/inep/pt-br/areas-de-atuacao/avaliacao-e-exames-educacionais/enem/provas-e-gabaritos)

A meta pessoal usa a diferença aritmética para a nota de referência informada ou para a média ponderada de registros selecionados. A projeção do servidor exige pesos explicitamente fornecidos com soma positiva. A interface separa as origens e edições dos registros e não converte acertos em notas oficiais. A referência histórica de um processo seletivo exige fonte, edição e modalidade de concorrência antes de aparecer. Nenhuma nota de corte foi carregada nesta instalação. [Como o Inep calcula as notas](https://www.gov.br/inep/pt-br/centrais-de-conteudo/acervo-linha-editorial/publicacoes-institucionais/avaliacoes-e-exames-da-educacao-basica/entenda-a-sua-nota-no-enem-guia-do-participante)

## Catálogo oficial e atualização

Foi verificada a publicação do Censo da Educação Superior de 2025 e 2024 no Inep e a alternativa de graduações em CSV do portal MEC. Os downloads do Inep foram interrompidos e o CSV alternativo respondeu 403 nesta execução. O catálogo oficial permanece indisponível na interface atual. O estudante ainda pode consultar o e-MEC pelo link contextual. [Microdados do Inep](https://www.gov.br/inep/pt-br/acesso-a-informacao/dados-abertos/microdados/censo-da-educacao-superior) · [Cursos de graduação no Portal de Dados Abertos do MEC](https://dadosabertos.mec.gov.br/indicadores-sobre-ensino-superior/item/183-cursos-de-graduacao-do-brasil) · [Cadastro e-MEC](https://www.gov.br/mec/pt-br/politica-regulacao-supervisao-educacao-superior/cadastro-nacional-de-cursos-e-ies)

A partir do ZIP do Inep, execute este comando na raiz do projeto. Ajuste o ano e caminho à edição efetivamente obtida.

```powershell
.\.venv\Scripts\python.exe backend/scripts/import_institutions.py --year 2025 --zip caminho-do-arquivo.zip
```

O importador também aceita `--ies` e `--courses` para os CSVs oficiais extraídos. Ele verifica colunas, normaliza referências e substitui o SQLite somente após carga não vazia, registrando ano, fonte e data de importação. A revisão deve ser repetida a cada nova publicação. PostgreSQL e os dados locais de estudantes não passam por migração. Um caminho alternativo pode ser configurado com `PROFICIENCIA_INSTITUTIONS_DB`.

`GET /api/institutions?course=Psicologia` aceita `state`, `city`, `name`, `category`, `modality`, `admission`, `cutoff` e `page`. Retorna nove itens por página. O estado `unavailable` representa a ausência da base e `ready` com resultado zero indica uma busca sem ofertas. Os campos ausentes na fonte ficam nulos. Notas de corte, pesos oficiais, bolsas por instituição e regras de ingresso dependem de bases específicas verificáveis e não são inferidos a partir do Censo.

## Privacidade e validação

A pesquisa de instituições usa apenas curso e filtros públicos. Não envia localização precisa, nome ou notas do estudante. O catálogo é um SQLite local de consulta, sem cadastro de estudantes. Metas, notas e conclusões ficam na sessão da aba e podem ser apagadas nas ferramentas da Jornada. Para uso em escola, permanecem necessárias revisão pedagógica e avaliação institucional de privacidade, retenção, consentimento quando aplicável e controles de acesso. Veja [Segurança e privacidade](SEGURANCA_LGPD.md).

Os testes do importador usam arquivos pequenos declaradamente sintéticos para validar correspondência, filtros e ausência de dados. A aplicação não carrega esses arquivos. A disponibilidade e a cobertura do ZIP nacional precisam ser verificadas com a primeira carga real.

## Arquivos e resultados de testes

A interface nova está em `frontend/src/journey-overview.tsx`, `institution-search.tsx` e `journey.css`. `academic-journey.tsx` preserva a sessão e as ferramentas acadêmicas. `main.tsx` conecta o tema da Jornada, e `career-horizon.tsx` compartilha a órbita e o contador. O backend acrescenta `backend/app/institutions.py` e `backend/scripts/import_institutions.py`, com testes em `backend/tests/test_institutions.py`. As questões novas ficam em `backend/app/academic.py`. Nenhuma dependência foi adicionada.

Passaram 36 testes Python, 7 testes Node e 15 cenários no Edge. Os percursos da Jornada e do Career Horizon foram repetidos após a revisão visual. O TypeScript e o build de produção passaram. O projeto não tem uma tarefa de lint configurada. Houve conferência visual no Edge em desktop e celular, incluindo contraste dos seletores. O desempenho em computadores escolares e a cobertura real do catálogo continuam pendentes de validação.

Quando a API está indisponível ou a base nacional ainda não foi importada, Minha Jornada oferece uma lista parcial com ao menos uma oferta por graduação cadastrada. As ofertas estão em `frontend/src/verified-institutions.ts`, com links para os catálogos ou páginas de curso das universidades. Os filtros funcionam dentro da amostra. Uma consulta respondida pela base nacional continua usando essa base, inclusive quando os filtros retornam zero. [UFMG](https://www.ufmg.br/prograd/belo-horizonte/) · [UFSC](https://guiadecursos.ufsc.br/listagem/) · [USP](https://www5.usp.br/ensino/graduacao/) · [UnB](https://unb.br/graduacao/cursos)

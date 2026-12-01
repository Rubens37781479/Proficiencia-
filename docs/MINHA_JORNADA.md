# Minha Jornada — orientação e preparação universitária

A Jornada permite escolher uma das 13 áreas, selecionar uma graduação e encontrar cursos e instituições. Uma afinidade líder única é selecionada automaticamente. Em caso de empate, o estudante escolhe uma área. As notas e a meta são opcionais. O painel pode ser usado mesmo sem completar a avaliação vocacional.

## Preparação para o ENEM

A avaliação integrada já devolve o IPU e os conteúdos prioritários. A Jornada usa esses resultados assim que é aberta. Uma consulta à preparação ocorre quando uma oferta selecionada pode ter critérios oficiais no servidor. Resultados anteriores à versão integrada ainda podem usar as notas opcionais. [Metodologia da avaliação integrada](AVALIACAO_INTEGRADA_TCC.md)

`POST /api/academic/preparation` calcula a média após receber notas válidas para as cinco áreas. A média simples é usada quando não existe um conjunto íntegro de pesos oficiais para a referência selecionada. O velocímetro mostra a proporção da meta de nota, com um estado informativo enquanto faltarem notas ou meta. Notas declaradas e notas de simulado ficam identificadas no painel. Respostas vocacionais e acertos do diagnóstico acadêmico não entram no cálculo.

As prioridades consideram mínimos do edital quando disponíveis, distância até a meta e o efeito de uma melhora de até 50 pontos em cada área, com as demais notas mantidas. Os conteúdos dos cards são sugestões gerais de estudo. Os endpoints anteriores de diagnóstico seguem disponíveis no servidor.

O backend pode receber referências oficiais em um arquivo JSON local pelo ambiente `PROFICIENCIA_ADMISSIONS_FILE`. Use uma lista de registros com `ies_code`, `course_code`, `campus_code`, `edition`, `shift`, `competition_category`, `process` e `source` com link HTTPS. Inclua `cutoff`, `enem_weights` e `minimum_scores` somente quando publicados para a mesma referência. O cálculo cruza a instituição, o curso e o código do local de oferta da base importada. Os mapas usam as chaves `matematica`, `natureza`, `linguagens`, `humanas` e `redacao`. Esta instalação não possui arquivo de referências carregado.

## Finalização e computadores compartilhados

O botão **Finalizar jornada** abre um resumo e permite baixá-lo em texto. O arquivo permanece onde o navegador o salvou, inclusive após encerrar a experiência. A confirmação remove nome, resultados, rascunhos, progresso das práticas, metas, notas e preferências desta experiência. A desmontagem cancela as consultas acadêmicas e do catálogo em andamento. A limpeza acontece antes de finalizar a animação. O servidor processa as notas para responder à consulta e não mantém uma conta ou sessão do estudante.

## Catálogo oficial e atualização

A edição mais recente publicada pelo Inep é a de 2025. O importador lê os cadastros de instituições e cursos da mesma edição. Consulte o dicionário que acompanha o ZIP antes de adotar outra edição. A última tentativa nesta instalação falhou no download, então ainda não há uma base nacional importada. [Microdados oficiais do Inep](https://www.gov.br/inep/pt-br/acesso-a-informacao/dados-abertos/microdados/censo-da-educacao-superior)

Para baixar e importar a edição de 2025 em uma etapa, execute na raiz do projeto:

```powershell
.\.venv\Scripts\python.exe backend/scripts/import_institutions.py --year 2025 --download
```

Se o servidor do Inep estiver indisponível, salve o ZIP oficial quando o download estiver acessível e importe o arquivo local:

```powershell
.\.venv\Scripts\python.exe backend/scripts/import_institutions.py --year 2025 --zip "$env:USERPROFILE\Downloads\microdados_censo_educacao_superior_2025.zip"
```

Se o ZIP já estiver extraído, informe os CSVs oficiais com `--ies` e `--courses` no lugar de `--zip`. O importador reconhece UTF-8 com ou sem BOM e Windows-1252. Ele valida cabeçalhos e o ano quando informado, cruza `CO_IES`, preserva `CO_CURSO`, código CINE e dados geográficos, e deduplica por instituição, curso, município, local e modalidade. O município da sede vem do cadastro de instituições. O município de oferta vem do cadastro de cursos. Campos sem correspondência confirmada ficam nulos. A modalidade semipresencial é reconhecida quando o rótulo consta no CSV. A edição 2025 introduziu esse formato, mas o código numérico do arquivo ainda precisa ser conferido no dicionário distribuído com o ZIP. [Manual do módulo curso do Inep](https://download.inep.gov.br/pesquisas_estatisticas_indicadores_educacionais/censo_da_educacao_superior/orientacoes/manuais/manual_curso_2025.pdf)

O catálogo usa o SQLite já adotado no projeto como uma base de leitura. Os índices cobrem código de curso, título normalizado, UF, município e ordenação. A atualização prepara a nova base no mesmo diretório, verifica sua integridade e só então substitui a anterior. Um erro preserva o arquivo válido. Bases do importador anterior continuam consultáveis com os campos que já possuíam. Em produção, monte o SQLite em volume persistente de leitura para o FastAPI e execute o importador separadamente. PostgreSQL, SQLAlchemy e Alembic só se justificam se o catálogo passar a exigir escrita concorrente ou um serviço de banco compartilhado. Para caminho alternativo, combine `--output` no importador e `PROFICIENCIA_INSTITUTIONS_DB` no servidor.

O cache de localidades inclui as 27 UFs e 5.571 municípios da API do IBGE, obtidos em 01/12/2026. O FastAPI consulta a cópia local. Para atualizá-la, execute o comando abaixo. Em produção, configure `--output` e `PROFICIENCIA_IBGE_CACHE` com o mesmo caminho. Uma atualização inválida preserva o cache anterior. [API de Localidades do IBGE](https://servicodados.ibge.gov.br/api/docs/localidades)

```powershell
.\.venv\Scripts\python.exe backend/scripts/update_ibge_localities.py
```

### Endpoints

Todos os caminhos abaixo começam em `/api/institutions` e aparecem no Swagger em `/docs`.

| Caminho | Consulta |
| --- | --- |
| `GET /api/institutions` | Ofertas por `course`, `state`, `city` ou `city_code`, `name`, `category`, `modality`, `admission`, `cutoff`, `order`, `page` e `page_size` |
| `GET /providers` | Instituições agrupadas por código, com busca por nome, sigla, código ou UF da sede |
| `GET /courses` | Cursos por título ou código, com paginação |
| `GET /courses/{code}` | Registros de um curso e referências de seleção quando integradas |
| `GET /states` | Estados e Distrito Federal, do cache IBGE |
| `GET /municipalities?state=BA` | Municípios da UF selecionada, do cache IBGE |
| `GET /modalities` | Modalidades reconhecidas |
| `GET /locations` | Locais de oferta identificados no Censo, com filtro por UF e paginação |
| `GET /geography?course=Psicologia&state=MG` | UFs com registros do curso e cidades com ofertas na UF selecionada |

A busca ignora caixa, acentos e pontuação. Os aliases em `backend/app/institutions.py` resolvem títulos equivalentes, incluindo singular e plural de Sistemas de Informação. Se não houver título exato, nomes próximos aparecem como sugestões separadas. Ciência da Computação e Engenharia de Software seguem independentes.

Minha Jornada usa `group_by=institution`, que agrupa pelo código da IES antes de ordenar e paginar. Nesse modo, `total` conta as instituições e a lista recebe apenas o código da IES e o nome oficial. No modo padrão, `institution_total` conta códigos distintos depois dos filtros. O modo padrão continua paginando as ofertas.

O seletor de estado carrega as 27 UFs do cache oficial do IBGE. Quando o Censo está disponível, o de municípios lista as localidades com ofertas do curso no estado selecionado. Durante uma indisponibilidade, o seletor usa o cadastro do IBGE como referência geográfica e a interface identifica as referências institucionais complementares. A graduação vem do objetivo salvo em Minha Jornada e a pesquisa pode ser concluída sem escolher uma instituição.

O importador e a API usam `PROFICIENCIA_INSTITUTIONS_DB` quando configurado. O caminho padrão é `database/institutions.sqlite3`. O backend registra nos logs quando o arquivo está ausente, incompatível ou apresenta erro de leitura.

Ao finalizar, o importador informa os totais de ofertas, IES, municípios com código IBGE e UFs. Após importar, verifique se `GET /api/institutions/geography?course=Sistemas%20de%20Informação&state=BA` responde com `status: ready`. Para testar o município, consulte `GET /api/institutions?course=Sistemas%20de%20Informação&state=BA&city_code=2924009&group_by=institution`. O estado `unavailable` com `source.availability: not_imported` indica que o SQLite não foi encontrado. Apenas uma consulta `ready` com total zero indica que a combinação não foi localizada na edição consultada.

### O caso UniRios

A instituição publica o curso presencial de bacharelado **Sistema de Informação** em Paulo Afonso, Bahia, com duração de oito semestres. O extrato institucional de diplomas informa o código da IES **2222** e o código de curso **73140**. A página mostra essa referência na lista complementar quando a base está indisponível. Ela não integra o SQLite do Inep. [Página da graduação](https://www.unirios.edu.br/graduacao/sistema-de-informacao) · [Extrato institucional de diplomas, pág. 8](https://www.unirios.edu.br/arquivos/files/nae/extrato_registro_de_diplomas/2025.05.16_extrato_de_registro_de_diplomas.pdf#page=8)

A presença de **73140** na edição do Inep de 2025 permanece pendente devido à falha no download. Após a importação, consulte `GET /api/institutions/courses/73140` e confirme o código da IES, a UF `BA` e o município IBGE `2924009`. Um registro pode variar entre edições e uma consulta vazia indica somente que a combinação não foi localizada na base. Confirme situação, local de oferta e vagas atuais no [Cadastro e-MEC](https://emec.mec.gov.br/) e com a instituição.

### Cobertura e processos seletivos

A interface distingue base ainda não importada, falha de comunicação, indisponibilidade do SQLite, cobertura por UF incompleta e consulta vazia. Referências complementares ficam identificadas como lista parcial. Os dados censitários são históricos e uma linha sem município de oferta não identifica um polo. A página da instituição ou o edital vigente permite confirmar as vagas atuais.

O contrato em `backend/app/selection_catalog.py` separa instituição, curso, campus, processo, edição, turno, modalidade de concorrência, nota e pesos oficiais. Esta instalação ainda não tem uma fonte de admissões integrada. A ausência de nota de corte não exclui registros da busca padrão.

## Privacidade e validação

A pesquisa de instituições usa apenas curso e filtros públicos. Não envia localização precisa, nome ou notas do estudante. O catálogo é um SQLite local de consulta, sem cadastro de estudantes. Metas e notas ficam na sessão da aba até o encerramento da jornada. Para uso em escola, permanecem necessárias revisão pedagógica e avaliação institucional de privacidade, retenção, consentimento quando aplicável e controles de acesso. Veja [Segurança e privacidade](SEGURANCA_LGPD.md).

Os testes do importador usam arquivos pequenos declaradamente sintéticos para validar correspondência, filtros e ausência de dados. A aplicação não carrega esses arquivos. A disponibilidade e a cobertura do ZIP nacional precisam ser verificadas com a primeira carga real.

## Objetivo profissional e prioridades

O resultado vocacional, as respostas e o IPU pertencem à avaliação original. O objetivo escolhido na Jornada é salvo na sessão da aba e pode ser alterado no card principal ou pelo botão **Quero explorar outra carreira** do resultado. Os seletores usam a mesma graduação e a busca apresenta as cidades associadas aos filtros vigentes. Uma mudança de graduação limpa a localização anterior e a instituição vinculada ao objetivo.

A preparação usa prioridade = (100 − desempenho observado) × peso relativo. Na ausência de referência de ingresso, a preparação atribui peso pedagógico 1,5 às áreas sugeridas para o curso ou área profissional e peso 1 às demais. Os pesos são normalizados entre as áreas com evidência. Por exemplo, Medicina destaca Ciências da Natureza e Matemática. As sugestões por curso e por área estão em `backend/app/academic.py`. Os pesos oficiais de uma referência válida têm precedência. O IPU mantém o cálculo e os dados originais.

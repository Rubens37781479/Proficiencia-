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

Baixe o ZIP de 2025 pela página do Inep e execute na raiz do projeto:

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

O contador usa `institution_total` para contar códigos distintos de IES depois dos filtros. `total` continua representando os registros paginados de oferta. O seletor de cidades usa os registros existentes do curso e os códigos do cache do IBGE. A opção de explorar cidades próximas usa a Região Geográfica Imediata do IBGE quando esse vínculo está disponível, sem pedir GPS. Sem a base do Inep, os seletores geográficos permanecem disponíveis por meio do IBGE e a interface identifica a lista complementar como parcial.

### Fotografias e favoritos

Os cards consultam `frontend/public/university-media/index.json` de forma assíncrona. As chaves usam código da IES e código IBGE ou nome normalizado da cidade. As imagens aprovadas são servidas pelo próprio frontend com carregamento tardio. Para incluir uma imagem, registre autoria, fonte e licença no manifesto e publique a mídia local. A fotografia da Reitoria da UFMG, campus Pampulha, é de Galabel Morea, licenciada em CC BY-SA 4.0. O card usa uma composição temática quando o arquivo está ausente ou falha. [Arquivo original no Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Entranda_principal_da_Reitoria_UFMG_2023.jpg) · [Licença CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)

Favoritos ficam na sessão da aba até a finalização da Jornada. A comparação aceita até três registros e exibe referências de ingresso correspondentes à instituição, ao curso e ao local de oferta quando configuradas no servidor.

### O caso UniRios

A instituição publica o curso presencial de bacharelado **Sistema de Informação** em Paulo Afonso, Bahia, com duração de oito semestres. O extrato institucional de diplomas informa o código da IES **2222** e o código de curso **73140**. A página mostra essa referência com atribuição institucional quando a base está indisponível ou a consulta não encontra correspondência. Ela não integra o SQLite do Inep. [Página da graduação](https://www.unirios.edu.br/graduacao/sistema-de-informacao) · [Extrato institucional de diplomas, pág. 8](https://www.unirios.edu.br/arquivos/files/nae/extrato_registro_de_diplomas/2025.05.16_extrato_de_registro_de_diplomas.pdf#page=8)

A presença de **73140** na edição do Inep de 2025 permanece pendente devido à falha no download. Após a importação, consulte `GET /api/institutions/courses/73140` e confirme o código da IES, a UF `BA` e o município IBGE `2924009`. Um registro pode variar entre edições e uma consulta vazia indica somente que a combinação não foi localizada na base. Confirme situação, local de oferta e vagas atuais no [Cadastro e-MEC](https://emec.mec.gov.br/) e com a instituição.

### Cobertura e processos seletivos

A interface distingue base ainda não importada, falha de comunicação, indisponibilidade do SQLite, cobertura por UF incompleta e consulta vazia. Referências complementares ficam identificadas como lista parcial. Os dados censitários são históricos e uma linha sem município de oferta não identifica um polo. A página da instituição ou o edital vigente permite confirmar as vagas atuais.

O contrato em `backend/app/selection_catalog.py` separa instituição, curso, campus, processo, edição, turno, modalidade de concorrência, nota e pesos oficiais. Esta instalação ainda não tem uma fonte de admissões integrada. A ausência de nota de corte não exclui registros da busca padrão.

## Privacidade e validação

A pesquisa de instituições usa apenas curso e filtros públicos. Não envia localização precisa, nome ou notas do estudante. O catálogo é um SQLite local de consulta, sem cadastro de estudantes. Metas e notas ficam na sessão da aba até o encerramento da jornada. Para uso em escola, permanecem necessárias revisão pedagógica e avaliação institucional de privacidade, retenção, consentimento quando aplicável e controles de acesso. Veja [Segurança e privacidade](SEGURANCA_LGPD.md).

Os testes do importador usam arquivos pequenos declaradamente sintéticos para validar correspondência, filtros e ausência de dados. A aplicação não carrega esses arquivos. A disponibilidade e a cobertura do ZIP nacional precisam ser verificadas com a primeira carga real.

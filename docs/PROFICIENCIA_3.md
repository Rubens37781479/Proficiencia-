# Proficiência 3.0 — acompanhamento

## Fase 1 — Auditoria realizada

O frontend usa React e TypeScript, navegação por hash, Lucide, Motion, Canvas e armazenamento de sessão. O backend FastAPI corrige questionários sem gravar resultados no PostgreSQL. O serviço PostgreSQL do Compose é opcional. Dados vocacionais, rascunhos e dados acadêmicos permanecem na aba. O proxy do Vite encaminha as rotas da API. A plataforma preserva os temas, a ilha de navegação, o botão de pausa global e a preferência por movimento reduzido.

O questionário de 10 itens era o catálogo ativo `geral-3`, não um corte acidental de um banco maior. O catálogo de 39 itens permanecia disponível para submissões de `geral-2`. As dimensões RIASEC e os índices de área são cálculos diferentes. Uma dimensão alta não garante recomendação porque o índice de área atribui 80% de peso às atividades ligadas a ela. A interface anterior não distinguia índices abaixo de 75 que ainda sugeriam um interesse para exploração.

Linha de base executada: 29 testes Python, 7 testes Node e 10 cenários no Edge. O build e o TypeScript passaram. O projeto não tem comando de lint configurado.

## Fases 2 e 3 — Orientação vocacional

O catálogo `geral-4` contém 60 itens autorais, 10 em cada etapa. A cobertura é de quatro ou cinco itens por área e de 17 a 23 associações por dimensão. As atividades são interesses, preferências e situações declaradas. Elas não avaliam o desempenho em raciocínio lógico, conhecimentos escolares ou habilidades profissionais.

Cada item tem ID versionado, categoria, enunciado, escala de interesse, duas dimensões, área e peso configurável. Os pesos iniciais são unitários para que cada atividade tenha a mesma influência dentro da média da sua área. As associações representam o tipo de atividade descrito no enunciado. O projeto ainda precisa de revisão especializada de conteúdo e de uma amostra piloto para avaliar vieses e qualidade das associações.

A fórmula `riasec-2` conserva a média ponderada `25 × soma(peso × resposta) / soma(pesos)` para transformar 0–4 em 0–100. O índice profissional combina 80% da média direta e 20% do perfil de dimensões disponíveis. São exigidas três respostas diretas por área e cinco por dimensão. A opção de desconhecimento é contabilizada separadamente e excluída da pontuação. Respostas ausentes ficam fora do denominador. As bandas experimentais usam 90, 75, 60 e 40 pontos, com recomendação principal a partir de 75 e seção de exploração de 60 a menos de 75.

As versões `geral-2` e `geral-3` continuam acessíveis via parâmetro `version` na API. A submissão sempre usa a versão carregada. O aprofundamento `aprofundamento-2` monta uma seleção determinística de cinco ou oito atividades de um banco de 15 por área. A faixa de afinidade muito alta usa o percurso de foco. A exploração voluntária usa o breve. No resultado complementar, a média por especialidade é independente da nota geral.

A interface inclui revisão, uma pausa na metade da avaliação, rascunho com retomada na mesma aba, radar acessível com leitura textual e seção de exploração. A revelação anterior usa as recomendações reais, com estados neutros para ausência de recomendação ou empate. Os resultados diferenciam explicitamente interesses e evidências.

## Fases 4 a 7 — Exploração e preparação acadêmica

As 13 trilhas oferecem rotina, ambientes, conhecimentos escolares e uma atividade prática aberta com critérios de reflexão e feedback. O comparador permite selecionar até três graduações e salvar favoritos. A comparação cobre o contexto da área e prepara a pesquisa de duração, oferta e matriz curricular junto às instituições. Ainda faltam fichas verificadas de cada graduação e profissão.

A avaliação acadêmica `diagnostico-1` usa 14 questões autorais, duas por disciplina. É possível fazer o diagnóstico geral ou escolher uma disciplina. Um acerto ou erro isolado não basta para classificar uma disciplina. Com dois itens, zero acertos sinaliza prioridade de estudo, um indica desenvolvimento e dois indicam bom desempenho observado. A avaliação sobre redação verifica conceitos de argumentação e coesão. A plataforma não corrige redações nem converte acertos internos em nota do ENEM. [Guia de notas do Inep](https://www.gov.br/inep/pt-br/centrais-de-conteudo/acervo-linha-editorial/publicacoes-institucionais/avaliacoes-e-exames-da-educacao-basica/entenda-a-sua-nota-no-enem-guia-do-participante)

Minha Jornada conecta objetivo escolhido, diagnóstico, registro de notas por origem, histórico, planejamento e guia de ingresso. A projeção ponderada usa apenas notas de uma mesma origem e edição escolhidas e pesos informados para o processo seletivo. O cálculo exige os pesos e soma positiva. A diferença para a meta compara uma estimativa com um objetivo pessoal. Os resultados devem ser conferidos com o edital escolhido. Notas oficiais não são inferidas pelo sistema.

O plano prioriza a escolha explícita do estudante, disciplinas com pelo menos duas evidências de desempenho abaixo do máximo e conhecimentos ligados ao curso. Distribui atividades nos dias escolhidos e inclui revisão e simulados no ciclo. Uma prova nos próximos 14 dias antecipa o simulado. Os blocos podem ser movidos e marcados como concluídos. A comparação de evolução só agrupa diagnósticos com a mesma versão e o mesmo conjunto de questões. Esse banco introdutório ainda precisa de ampliação, revisão por docentes e versões por dificuldade.

## Fase 8 — API, fontes e relatórios

- `GET /api/questionnaire?version=geral-4` retorna a avaliação geral atual. O parâmetro é opcional.
- `GET /api/areas/{area}/questionnaire?mode=breve|foco` retorna o caminho complementar. Sem modo, o endpoint continua oferecendo a versão compatível com clientes anteriores.
- `POST /api/evaluations` retorna recomendações, afinidades, exploração, cobertura e contagem de desconhecimento.
- `GET /api/academic/questionnaire` serve as questões sem gabarito, com filtro opcional `discipline`.
- `POST /api/academic/evaluations` corrige e devolve feedback e evidências por disciplina.
- `POST /api/academic/projection` calcula média ponderada com os dados fornecidos.

A página da Jornada reúne o resumo vocacional, diagnóstico e plano para imprimir ou salvar como PDF pelo navegador. Uma exportação dedicada, paginada e com layout próprio, a importação direta de fontes e a curadoria de dados oficiais por instituição continuam pendentes. O projeto utiliza links públicos e mantém a camada de catálogo ocupacional existente. Nenhum dado de estudante é enviado aos canais oficiais. O funcionamento da avaliação e do planejamento é independente desses canais.

Fontes consultadas em 1º de dezembro de 2026. Consulte o processo e a edição nos canais oficiais, pois as regras podem mudar. [Inep — Enem](https://www.gov.br/inep/pt-br/areas-de-atuacao/avaliacao-e-exames-educacionais/enem/) · [Sisu](https://acessounico.mec.gov.br/sisu) · [Prouni](https://acessounico.mec.gov.br/prouni) · [Fies](https://acessounico.mec.gov.br/fies) · [MEC — Cadastro de Cursos e IES](https://www.gov.br/mec/pt-br/politica-regulacao-supervisao-educacao-superior/cadastro-nacional-de-cursos-e-ies).

## Fase 9 — Piloto e limites

Antes de aplicar a estudantes, revisar o instrumento com docentes, coordenação pedagógica e profissionais com experiência em orientação vocacional. Proposta de piloto: registrar antes e depois a clareza sobre as opções, a compreensão do resultado, a utilidade do plano, a facilidade de navegação e a percepção de autonomia. Entrevistas voluntárias podem investigar termos confusos e sugestões de melhoria. A instituição deve avaliar privacidade, retenção, consentimento quando aplicável e aprovação ética antes de recrutar estudantes, especialmente menores.

O sistema é experimental. Testes automatizados verificam o comportamento do software. Eles não estabelecem validade psicométrica ou eficácia educacional. Consulte também [Segurança e privacidade](SEGURANCA_LGPD.md).

## Arquivos desta entrega

- Criados no backend: `vocational_bank.py`, `adaptive.py`, `academic.py` e `test_academic.py`.
- Alterados no backend: `catalog.py`, `main.py`, `recommendation.py` e `test_recommendation.py`.
- Criados no frontend: `academic-journey.tsx`, `career-context.ts`, `career-practice.tsx` e `interest-radar.tsx`.
- Alterados no frontend: `assessment-api.ts`, `assessment.tsx`, `main.tsx`, `navbar.tsx`, `style.css`, `vite.config.ts` e `e2e/assessment.spec.ts`.
- Nenhuma dependência nova ou migração.

## Validação desta entrega

- Python: 33 testes passaram, cobrindo as versões vocacionais, desconhecimento, faixas de exploração, os dois percursos adaptativos nas 13 áreas, limiar de evidências acadêmicas e projeção ponderada.
- Node: 7 testes passaram. A verificação do TypeScript e o build de produção passaram. Não há lint configurado.
- Edge: 12 cenários passaram. A suíte mantém testes de regressão com a versão de 10 perguntas e testa a versão atual de ponta a ponta. Os dois novos cenários cobrem as 60 respostas, retomada, pausas, revisão, escolha de curso, diagnóstico e plano persistido na aba.
- A primeira tentativa do cenário acadêmico encontrou um seletor ambíguo. Foi corrigido para consultar o papel acessível `combobox`. O pytest emite um aviso de depreciação da dependência de teste HTTP.

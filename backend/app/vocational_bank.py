from .catalog import Question

VERSION = "geral-4"
UNKNOWN = 5
CATEGORIES = {
    "interesses": "Interesses profissionais",
    "investigacao": "Raciocínio lógico e investigação",
    "criatividade": "Criatividade e inovação",
    "relacoes": "Comunicação e relações humanas",
    "organizacao": "Liderança e organização",
    "ambiente": "Preferências de ambiente de trabalho",
}

BANK = {
    "interesses": """
tecnologia|IR|Criar uma ferramenta digital para automatizar uma tarefa que você realiza com frequência.
saude|SI|Investigar como hábitos cotidianos afetam a saúde e explicar formas de prevenção.
direito|EC|Comparar os compromissos de um acordo e discutir o que seria justo para as partes.
engenharia|RI|Testar materiais diferentes para construir uma estrutura que suporte mais peso.
negocios|CE|Planejar o orçamento de uma iniciativa e decidir onde investir primeiro.
educacao|SA|Criar uma forma diferente de explicar um assunto a quem ficou com dúvidas.
psicologia|IS|Investigar como as condições de um ambiente afetam o bem-estar de um grupo.
design|AR|Desenhar e montar um protótipo para tornar um objeto mais fácil de usar.
comunicacao|AE|Criar uma campanha e pensar em como envolver pessoas em uma causa.
humanas|AI|Interpretar fotografias e relatos para entender mudanças em um bairro.
""",
    "investigacao": """
exatas|IC|Comparar dois modelos matemáticos e verificar qual descreve melhor os dados.
biologicas|IR|Planejar um experimento para observar como a luz afeta o crescimento de plantas.
agrarias|RI|Comparar técnicas de irrigação observando resultados e consumo de água.
tecnologia|IC|Investigar por que um sistema guarda alguns registros de maneira incorreta.
saude|IC|Examinar dados anônimos de uma campanha de prevenção para identificar padrões.
direito|IC|Organizar evidências e verificar quais sustentam uma interpretação de determinada regra.
engenharia|RI|Identificar a causa da falha de um mecanismo testando uma hipótese de cada vez.
negocios|IC|Investigar se uma mudança no atendimento reduziu o tempo de espera.
educacao|IS|Comparar duas estratégias de ensino observando como as pessoas aprendem.
psicologia|SI|Examinar como a pressão do tempo afeta decisões em uma atividade simulada.
""",
    "criatividade": """
design|AR|Experimentar materiais e texturas para comunicar uma ideia por meio de um objeto.
comunicacao|AE|Encontrar um novo formato para despertar interesse por uma notícia local.
humanas|AI|Montar uma exposição que apresente interpretações diferentes da história local.
exatas|IA|Criar uma representação visual para explicar um padrão matemático.
biologicas|AR|Construir uma maquete interativa para explicar relações em um ecossistema.
agrarias|RA|Criar um modelo de horta que aproveite melhor um espaço pequeno.
tecnologia|AR|Prototipar uma interface e testar como pessoas diferentes conseguem usá-la.
saude|AS|Criar um recurso acessível para comunicar informações de saúde a uma comunidade.
direito|AE|Propor soluções diferentes para um conflito respeitando as regras combinadas.
engenharia|RA|Inventar uma alternativa de baixo custo para resolver um problema de mobilidade.
""",
    "relacoes": """
negocios|SE|Escutar uma equipe e negociar a divisão de tarefas de um projeto.
educacao|SA|Adaptar a linguagem de uma atividade para que mais estudantes possam participar.
psicologia|SI|Comparar relatos de pessoas que viveram a mesma situação de maneira diferente.
design|SA|Entrevistar usuários para entender como tornar um serviço mais acessível.
comunicacao|SE|Conduzir uma entrevista e adaptar as perguntas ao que a pessoa explica.
humanas|SI|Escutar moradores com experiências distintas para compreender um problema coletivo.
exatas|SC|Explicar a uma equipe como interpretar a incerteza de um gráfico.
biologicas|SE|Debater com moradores formas de proteger a biodiversidade da região.
agrarias|SE|Trocar experiências com produtores e propor uma solução adequada à comunidade.
tecnologia|SC|Orientar pessoas a usar um serviço digital e registrar suas dúvidas.
""",
    "organizacao": """
saude|CE|Coordenar a distribuição de materiais para uma ação comunitária de saúde.
direito|EC|Organizar documentos e prazos para conduzir uma negociação.
engenharia|EC|Coordenar as etapas de montagem de um protótipo com recursos limitados.
negocios|EC|Definir metas de uma equipe e acompanhar os resultados de cada etapa.
educacao|CS|Planejar uma sequência de aulas e acompanhar o progresso da turma.
psicologia|CS|Organizar horários e materiais para uma ação de convivência em grupo.
design|CE|Negociar prioridades de um projeto visual considerando prazo e orçamento.
comunicacao|EC|Organizar o calendário de publicações de uma campanha com várias pessoas.
humanas|EC|Coordenar a catalogação de documentos para um projeto de memória local.
exatas|CE|Planejar a coleta de dados de um estudo e negociar a divisão das tarefas.
""",
    "ambiente": """
biologicas|RI|Trabalhar em um espaço em que parte do tempo seja dedicada a observações de campo.
agrarias|RC|Trabalhar em ambientes que alternem atividades práticas e acompanhamento de registros.
tecnologia|RC|Trabalhar em um ambiente com tempo para construir e testar ferramentas digitais.
saude|SR|Trabalhar em um espaço com contato direto e frequente com pessoas em recuperação.
direito|ES|Trabalhar em um ambiente com diálogos, argumentação e negociação entre grupos.
engenharia|RC|Trabalhar em um espaço que alterne oficina, projetos e inspeções técnicas.
negocios|EC|Trabalhar em um ambiente com decisões sobre organização de recursos e metas.
educacao|SA|Trabalhar em um espaço com interação constante e liberdade para criar atividades.
psicologia|SI|Trabalhar em um espaço que reserve tempo para escuta e análise de relatos.
design|AR|Trabalhar em um estúdio onde seja possível experimentar materiais e ideias.
""",
}

QUESTIONS_60 = tuple(
    Question(f"v4-{category}-{index}", prompt, (area,), dimensions, category=CATEGORIES[category])
    for category, block in BANK.items()
    for index, (area, dimensions, prompt) in enumerate(
        (line.split("|", 2) for line in block.strip().splitlines()), start=1
    )
)

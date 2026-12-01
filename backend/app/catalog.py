from dataclasses import dataclass
from types import MappingProxyType


DIMENSIONS = MappingProxyType({
    "R": "Realista", "I": "Investigativo", "A": "Artístico",
    "S": "Social", "E": "Empreendedor", "C": "Convencional",
})
QUESTIONNAIRE_VERSION = "geral-3"
LEGACY_QUESTIONNAIRE_VERSION = "geral-2"
SCORING_VERSION = "riasec-1"
SUPPLEMENT_VERSION = "aprofundamento-1"
CHOICES = (
    "Nenhum interesse", "Pouco interesse", "Interesse moderado",
    "Muito interesse", "Interesse muito alto",
)


@dataclass(frozen=True)
class Area:
    questions: tuple[tuple[str, str], ...]
    profile: str
    specialties: tuple[tuple[str, str], ...]
    skills: tuple[str, ...]
    profile_weights: tuple[int, ...] = ()

    def dimension_weights(self) -> dict[str, int]:
        return dict(zip(self.profile, self.profile_weights, strict=True)) if self.profile_weights else dict.fromkeys(self.profile, 1)


AREAS = MappingProxyType({
    "design": Area((
        ("A", "Criar uma identidade visual que comunique a proposta de um projeto."),
        ("AR", "Experimentar materiais e formatos para montar o protótipo de um objeto."),
        ("AC", "Revisar uma composição para melhorar a hierarquia das informações."),
    ), "AR", (
        ("Design gráfico", "Criar uma identidade visual para uma iniciativa comunitária."),
        ("Design de produto", "Desenhar e testar um objeto mais fácil de usar."),
        ("Ilustração", "Usar imagens para contar uma história."),
    ), ("Composição visual", "Prototipagem", "Comunicação visual")),
    "exatas": Area((
        ("IC", "Representar um problema cotidiano com números e testar se o modelo funciona."),
        ("IR", "Descobrir como uma variável afeta o resultado de um experimento físico."),
        ("IC", "Comparar probabilidades antes de escolher entre duas estratégias."),
    ), "IC", (
        ("Matemática", "Demonstrar por que um padrão continua válido em outros casos."),
        ("Física", "Medir o movimento de um objeto e comparar com uma previsão."),
        ("Estatística", "Analisar dados de uma pesquisa e explicar a incerteza dos resultados."),
    ), ("Raciocínio matemático", "Modelagem", "Análise de dados")),
    "saude": Area((
        ("SI", "Investigar por que determinados hábitos afetam a saúde das pessoas."),
        ("SR", "Acompanhar alguém na recuperação e observar sua evolução."),
        ("SA", "Criar materiais visuais para incentivar a prevenção de problemas de saúde em uma comunidade."),
    ), "SI", (
        ("Medicina", "Investigar sinais e sintomas em um caso clínico simulado."),
        ("Enfermagem", "Organizar o acompanhamento de pessoas em uma unidade de saúde."),
        ("Fisioterapia", "Planejar uma rotina de reabilitação do movimento."),
        ("Odontologia", "Explorar formas de prevenir problemas de saúde bucal."),
        ("Farmácia", "Estudar como medicamentos são formulados e utilizados."),
        ("Nutrição", "Planejar opções alimentares para necessidades diferentes."),
        ("Biomedicina", "Investigar amostras em um laboratório de análises clínicas."),
    ), ("Escuta", "Investigação", "Atenção a protocolos")),
    "direito": Area((
        ("EC", "Organizar os registros de duas partes e construir um argumento que possa ser defendido."),
        ("CE", "Interpretar as regras de um contrato e explicar possíveis consequências."),
        ("ES", "Mediar um desacordo a partir de regras combinadas e propor um acordo."),
    ), "ECS", (
        ("Direito criminal", "Analisar argumentos e garantias em um processo criminal simulado."),
        ("Direito civil", "Interpretar cláusulas de um contrato e propor uma solução para um impasse."),
        ("Direito empresarial", "Estudar as obrigações envolvidas na criação de uma empresa."),
        ("Direito digital", "Debater como proteger direitos em uma plataforma digital."),
        ("Direito trabalhista", "Analisar direitos e deveres em uma relação de trabalho."),
        ("Carreiras jurídicas públicas", "Estudar como instituições públicas atuam na aplicação das leis."),
    ), ("Interpretação textual", "Argumentação", "Negociação")),
    "tecnologia": Area((
        ("IR", "Automatizar uma tarefa repetitiva e investigar por que a solução falha em alguns casos."),
        ("CE", "Coordenar a definição de como as informações serão organizadas e recuperadas em um sistema."),
        ("RA", "Construir um protótipo digital e testar como outras pessoas interagem com ele."),
    ), "IRC", (
        ("Desenvolvimento de software", "Construir uma funcionalidade de um aplicativo e escrever testes."),
        ("Cibersegurança", "Revisar permissões e sugerir formas de proteger dados de um sistema."),
        ("Desenvolvimento de jogos", "Criar uma mecânica e ajustar o desafio após observar jogadores."),
        ("Inteligência artificial", "Comparar as previsões de um modelo e investigar seus erros."),
        ("Ciência de dados", "Encontrar padrões em dados de um problema real."),
        ("Redes de computadores", "Mapear como computadores trocam dados em uma rede."),
        ("Infraestrutura e nuvem", "Planejar a disponibilidade de um serviço que muita gente utiliza."),
    ), ("Raciocínio lógico", "Resolução de problemas", "Organização de informações")),
    "humanas": Area((
        ("IS", "Comparar relatos de épocas diferentes para entender como uma comunidade mudou."),
        ("AI", "Interpretar como uma obra cultural dialoga com seu contexto social."),
        ("CA", "Organizar entrevistas e editar uma narrativa documental sobre as experiências de um grupo."),
    ), "ISA", (
        ("História", "Confrontar documentos de uma mesma época com versões diferentes."),
        ("Pesquisa social", "Investigar como um serviço público afeta grupos diferentes."),
        ("Patrimônio cultural", "Documentar as memórias de uma comunidade."),
    ), ("Análise de fontes", "Escuta", "Interpretação")),
    "agrarias": Area((
        ("RI", "Comparar técnicas de cultivo para melhorar a produção e conservar o solo."),
        ("RC", "Planejar o uso de água e equipamentos ao longo de uma safra."),
        ("RE", "Organizar o trabalho de uma equipe para resolver um problema no campo."),
    ), "RIC", (
        ("Produção vegetal", "Planejar o cultivo de uma área considerando clima e solo."),
        ("Produção animal", "Avaliar opções de manejo para melhorar o bem-estar de animais."),
        ("Manejo florestal", "Planejar a recuperação de uma área e acompanhar seu desenvolvimento."),
    ), ("Observação de campo", "Planejamento", "Manejo de recursos")),
    "negocios": Area((
        ("CE", "Comparar custos e prioridades para montar um orçamento."),
        ("ES", "Coordenar uma equipe para colocar uma proposta em prática."),
        ("EC", "Organizar as etapas de atendimento para reduzir o tempo de espera."),
    ), "EC", (
        ("Finanças", "Comparar alternativas para financiar um projeto."),
        ("Operações", "Redesenhar a rotina de uma equipe para reduzir desperdício."),
        ("Empreendedorismo", "Testar se uma ideia de negócio atende uma necessidade real."),
    ), ("Planejamento financeiro", "Liderança", "Organização")),
    "educacao": Area((
        ("SA", "Criar maneiras diferentes de explicar um conceito quando alguém não entendeu."),
        ("SC", "Planejar uma sequência de atividades e observar o que os alunos aprenderam."),
        ("SA", "Improvisar uma dinâmica de grupo para que todos possam participar."),
    ), "SA", (
        ("Docência", "Planejar e conduzir uma atividade para uma turma."),
        ("Coordenação pedagógica", "Ajudar uma equipe a acompanhar a aprendizagem de uma turma."),
        ("Tecnologia educacional", "Criar material interativo para ensinar um conteúdo."),
    ), ("Didática", "Planejamento", "Facilitação de grupos")),
    "engenharia": Area((
        ("RI", "Montar e testar uma estrutura para entender onde ela precisa de reforço."),
        ("RC", "Comparar materiais e organizar as etapas de construção de um protótipo."),
        ("RE", "Coordenar a montagem de uma solução técnica com recursos limitados."),
    ), "RIC", (
        ("Engenharia civil", "Dimensionar uma estrutura para suportar uma carga prevista."),
        ("Engenharia mecânica", "Projetar peças que trabalham juntas em um equipamento."),
        ("Engenharia elétrica", "Planejar a distribuição de energia para uma instalação."),
    ), ("Prototipagem", "Modelagem", "Planejamento técnico")),
    "comunicacao": Area((
        ("AC", "Organizar fatos verificados e transformá-los em uma reportagem clara."),
        ("AE", "Experimentar mensagens para uma campanha e escolher a mais adequada ao público."),
        ("ES", "Apresentar uma ideia em público e adaptar a fala às reações das pessoas."),
    ), "AES", (
        ("Jornalismo", "Entrevistar fontes para explicar um acontecimento local."),
        ("Publicidade", "Criar uma campanha para divulgar um produto ou causa."),
        ("Pesquisa de mercado", "Investigar o que influencia as escolhas de um público."),
    ), ("Comunicação oral", "Escrita", "Pesquisa com públicos")),
    "biologicas": Area((
        ("IR", "Observar organismos em campo e registrar como o ambiente afeta seu comportamento."),
        ("I", "Montar um experimento para investigar o efeito de uma condição sobre seres vivos."),
        ("RS", "Trabalhar em equipe para acompanhar a recuperação de um ecossistema."),
    ), "IR", (
        ("Ecologia", "Acompanhar a mudança de uma população em seu habitat."),
        ("Genética", "Investigar como características são transmitidas entre gerações."),
        ("Biotecnologia", "Estudar o uso de organismos em um processo produtivo."),
    ), ("Observação", "Método científico", "Registro de dados")),
    "psicologia": Area((
        ("I", "Investigar o que ajuda ou dificulta a tomada de decisões em situações de pressão."),
        ("S", "Escutar relatos diferentes e tentar entender como cada pessoa percebeu a situação."),
        ("IS", "Planejar uma investigação sobre como um ambiente de grupo influencia escolhas."),
    ), "SI", (
        ("Psicologia clínica", "Estudar como diferentes abordagens escutam e compreendem relatos."),
        ("Psicologia escolar", "Investigar o que dificulta a participação dos alunos na escola."),
        ("Psicologia organizacional", "Analisar fatores que afetam a convivência em equipes."),
    ), ("Escuta", "Investigação comportamental", "Comunicação")),
})


@dataclass(frozen=True)
class Question:
    id: str
    prompt: str
    areas: tuple[str, ...]
    dimensions: str
    weight: int = 1
    category: str | None = None


# Interleave areas so neighboring items usually describe different contexts.
LEGACY_QUESTIONS = tuple(
    Question(f"{area}-{index + 1}", data.questions[index][1], (area,), data.questions[index][0])
    for index in range(3) for area, data in AREAS.items()
)


QUESTIONS = (
    Question("inicio-1", "Criar uma peça visual para contar a história de uma comunidade.",
             ("design", "comunicacao", "humanas"), "AE"),
    Question("inicio-2", "Montar um protótipo com sensores para medir um fenômeno e comparar os dados com uma previsão.",
             ("tecnologia", "exatas", "engenharia"), "IRC"),
    Question("inicio-3", "Escutar alguém, investigar o que dificulta seu bem-estar e explicar opções de apoio.",
             ("saude", "psicologia", "educacao"), "SI"),
    Question("inicio-4", "Criar uma ferramenta digital para organizar os pedidos e o atendimento de uma iniciativa local.",
             ("tecnologia", "negocios", "comunicacao"), "CEI"),
    Question("inicio-5", "Investigar em campo como a qualidade da água afeta a saúde das pessoas, dos animais e das plantas.",
             ("saude", "biologicas", "agrarias"), "RSI"),
    Question("inicio-6", "Comparar regras, custos e necessidades de uma comunidade antes de negociar uma proposta.",
             ("direito", "negocios", "humanas"), "ECS"),
    Question("inicio-7", "Desenhar e testar um equipamento que facilite o cultivo em espaços pequenos.",
             ("design", "engenharia", "agrarias"), "RA"),
    Question("inicio-8", "Planejar um experimento sobre o crescimento de organismos e analisar os dados coletados.",
             ("exatas", "biologicas"), "ICR"),
    Question("inicio-9", "Adaptar uma apresentação para diferentes públicos e observar como cada grupo reage.",
             ("psicologia", "educacao", "comunicacao"), "SA"),
    Question("inicio-10", "Preparar um debate sobre direitos culturais e propor um acordo entre grupos com interesses diferentes.",
             ("direito", "humanas"), "AES"),
)


def supplement_questions(area: str) -> tuple[Question, ...]:
    return tuple(
        Question(f"{area}-especialidade-{index + 1}", prompt, (area,), "")
        for index, (_, prompt) in enumerate(AREAS[area].specialties)
    )

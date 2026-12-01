"""Author-written items. Competencies refer to the ENEM cognitive axes."""
from dataclasses import dataclass

SOURCE = "Autoral — Proficiência, banco integrado v1"


@dataclass(frozen=True)
class Item:
    id: str
    area: str
    topic: str
    skill: str
    difficulty: str
    prompt: str
    choices: tuple[str, ...]
    correct: int
    explanation: str
    source: str = SOURCE


# The final two items in each area serve the same blueprint slot, with different contexts.
BANK = {
    "matematica": """
Porcentagem|Resolver situações-problema|fácil|Uma feira reduziu o preço de uma cesta de R$ 80 em 15%. Qual é o novo preço?|R$ 65;R$ 68;R$ 72;R$ 92|1|O desconto é 0,15 × 80 = 12 reais. O novo preço é 68 reais.
Funções|Resolver situações-problema|intermediária|Uma gráfica cobra R$ 12 fixos e R$ 0,40 por página. Outra cobra R$ 0,70 por página sem taxa fixa. Em quantas páginas os preços se igualam?|30;36;40;52|2|A igualdade 12 + 0,40x = 0,70x implica x = 40.
Interpretação de gráficos|Dominar linguagens|intermediária|Um gráfico de linhas mostra um reservatório com 200 L às 8h, 160 L às 9h e 100 L às 11h. Em qual intervalo a taxa média de redução foi maior?|Entre 8h e 9h;Entre 9h e 11h;As taxas foram iguais;Faltam dados|0|A primeira taxa foi 40 L/h e a segunda foi 30 L/h.
Probabilidade|Resolver situações-problema|avançada|De um lote com 3 lâmpadas defeituosas e 7 boas, retiram-se duas sem reposição. Qual é a probabilidade de ambas serem defeituosas?|1/15;9/100;1/10;3/10|0|Multiplique 3/10 por 2/9. O produto 6/90 equivale a 1/15.
Razão e proporção|Resolver situações-problema|fácil|Um mural usa 3 litros de tinta para 12 m². Na mesma proporção, de quantos litros precisa para 30 m²?|6;12;7,5;10|2|São 3/12 litro por m². Multiplicando por 30, obtemos 7,5 litros.
Razão e proporção|Resolver situações-problema|fácil|Uma impressora usa 2 cartuchos para imprimir 480 páginas. Na mesma proporção, quantos cartuchos são necessários para 1.200 páginas?|4;5;6;8|1|Cada cartucho imprime 240 páginas. Dividir 1.200 por 240 dá 5.
""",
    "natureza": """
Ecologia|Compreender fenômenos|fácil|Uma horta urbana abriga flores que atraem abelhas. Qual efeito das visitas pode favorecer a produção de frutos?|Reduzir a quantidade de luz;Transportar pólen entre flores;Aumentar a salinidade do solo;Impedir a germinação|1|O transporte de pólen pode viabilizar a fecundação e a formação de frutos.
Energia elétrica|Resolver situações-problema|intermediária|Uma lâmpada LED de 10 W substitui uma de 60 W e fica ligada 4 h por dia. Quanto de energia se economiza em 30 dias?|0,2 kWh;1,5 kWh;6 kWh;60 kWh|2|A potência economizada é 50 W. Em 120 horas são 6.000 Wh, ou 6 kWh.
Concentração de soluções|Resolver situações-problema|intermediária|Um estudante mistura 200 mL de solução com concentração de 30 g/L e 100 mL de água, sem perder soluto. Qual é a nova concentração?|10 g/L;20 g/L;30 g/L;45 g/L|1|Há 6 g em 0,3 L, resultando em 20 g/L.
Controle de variáveis|Compreender fenômenos|avançada|Um grupo quer testar se a temperatura influencia a fermentação, mas usou diferentes quantidades de açúcar em cada pote. Como melhorar a comparação?|Manter temperatura e açúcar diferentes;Usar somente um pote;Igualar o açúcar e variar apenas a temperatura em réplicas;Trocar o fermento em cada pote|2|Variar apenas a temperatura e usar réplicas reduz confundimento e variações ocasionais.
Transformações químicas|Compreender fenômenos|fácil|Qual situação indica formação de novas substâncias?|O gelo derrete;Uma folha de papel é cortada;O ferro forma ferrugem;O sal se dissolve em água|2|A ferrugem resulta da reação do ferro, produzindo compostos diferentes do metal inicial.
Transformações químicas|Compreender fenômenos|fácil|Qual situação indica formação de novas substâncias?|Uma vela queima;A água congela;Vidro é triturado;Um elástico é esticado|0|A combustão da vela transforma reagentes em produtos, como água e gás carbônico.
""",
    "linguagens": """
Inferência textual|Dominar linguagens|fácil|Ao ver o cartaz Feira cancelada, Lia guardou a sacola vazia e voltou para casa. O que se infere do relato?|Lia organizava a feira;Lia pretendia fazer compras;Lia já havia comprado tudo;Lia cancelou a feira|1|A sacola vazia e a reação ao cartaz sugerem a intenção de comprar.
Figuras de linguagem|Dominar linguagens|intermediária|Em O bairro acordou com o barulho das obras, que efeito se produz ao atribuir a ação de acordar ao bairro?|Personaliza o espaço e representa seus moradores;Informa o horário exato;Nega o acontecimento;Descreve a composição das obras|0|O espaço recebe uma ação humana e representa as pessoas que vivem ali.
Gêneros e público|Dominar linguagens|intermediária|Um aviso em um posto de saúde informa datas, local e público de uma campanha. Qual é sua finalidade predominante?|Contar uma história;Explicar um conceito científico;Orientar o público sobre como participar;Defender uma teoria|2|A organização em informações práticas ajuda o público a tomar uma decisão.
Avaliação de argumentos|Construir argumentação|avançada|Após uma campanha, apenas as pessoas que já frequentavam a biblioteca foram entrevistadas. Qual limite tem a afirmação de que a campanha aumentou o interesse de toda a comunidade?|As entrevistas foram feitas depois;A amostra não inclui pessoas que não frequentavam a biblioteca;Bibliotecas não despertam interesse;O termo campanha é impreciso|1|A amostra exclui parte do público e não sustenta a generalização para toda a comunidade.
Relações de sentido|Dominar linguagens|fácil|Em O ensaio terminou cedo, mas a equipe ficou para revisar o roteiro, o conector mas indica qual relação?|Contraste;Causa;Conclusão;Condição|0|O segundo fato contrasta com a expectativa de que a equipe sairia após o ensaio.
Relações de sentido|Dominar linguagens|fácil|Em A aula foi remarcada, pois faltou energia, o conector pois introduz o quê?|Uma comparação;Uma alternativa;Uma explicação;Uma oposição|2|A falta de energia explica a mudança de horário da aula.
""",
    "humanas": """
Fontes históricas|Compreender fenômenos|fácil|Um diário e um jornal descrevem a mesma greve de formas diferentes. Qual é a primeira atitude adequada para analisar os relatos?|Escolher o mais longo;Descartar os dois;Investigar autoria, público e contexto;Considerar verdadeiro o mais recente|2|A posição social, a intenção e o público ajudam a entender diferenças entre fontes.
Cartografia|Dominar linguagens|intermediária|Num mapa com escala 1:25.000, dois pontos estão separados por 8 cm. A que distância real isso corresponde?|200 m;2 km;20 km;32 km|1|O produto 8 × 25.000 é 200.000 cm, que equivalem a 2 km.
Segregação socioespacial|Compreender fenômenos|intermediária|Moradias de menor aluguel ficam longe dos empregos e com pouco transporte. Qual consequência esse padrão pode gerar?|Redução automática dos aluguéis centrais;Acesso igualitário ao trabalho;Maior tempo e custo de deslocamento;Desaparecimento das diferenças de renda|2|A separação espacial e o transporte insuficiente aumentam o esforço para acessar empregos.
Participação política|Construir argumentação|avançada|Uma audiência pública municipal permite a fala de moradores, mas ocorre em horário de trabalho e sem transmissão. Por que sua existência não garante participação diversa?|A participação depende também de condições de acesso;A participação exige unanimidade;Audiências só existem em capitais;O horário não interfere na presença|0|Barreiras práticas podem limitar quem consegue comparecer e influenciar a discussão.
Cidadania|Elaborar propostas|fácil|Moradores identificaram a falta de iluminação de uma praça. Qual é uma ação coletiva coerente para encaminhar o problema?|Ignorar os relatos;Apresentar o problema ao órgão municipal responsável;Bloquear o acesso à praça;Transferir a decisão a uma empresa sem consulta|1|O encaminhamento ao poder público responsável permite formular uma demanda coletiva e verificável.
Cidadania|Elaborar propostas|fácil|Estudantes perceberam barreiras de acesso a uma biblioteca pública. Qual ação favorece a participação cidadã?|Documentar as barreiras e solicitar melhorias pelos canais públicos;Excluir pessoas que precisam de apoio;Fechar a biblioteca;Evitar diálogo com quem usa o espaço|0|A participação cidadã inclui registrar obstáculos e pedir soluções à administração responsável.
""",
    "redacao": """
Estrutura argumentativa|Construir argumentação|fácil|Qual frase pode funcionar como tese em um texto sobre descarte de resíduos eletrônicos?|Há celulares na minha casa;O descarte irregular exige ampliar pontos públicos de coleta;Segundo parágrafo do texto;Descarte é um substantivo|1|A tese delimita uma posição que pode ser defendida ao longo do texto.
Coesão|Dominar linguagens|intermediária|Complete a relação de concessão: ___ a coleta seletiva tenha aumentado, alguns bairros ainda não são atendidos.|Porque;Assim que;Embora;Portanto|2|Embora introduz um fato que contrasta com a ideia principal sem impedi-la.
Desenvolvimento de argumentos|Construir argumentação|intermediária|Qual evidência sustenta melhor a ideia de ampliar ciclovias para deslocamentos cotidianos?|Um levantamento de trajetos e demanda para viagens curtas;Uma foto sem data de uma bicicleta;A opinião de uma única pessoa sem justificativa;A definição de bicicleta no dicionário|0|Um levantamento pertinente e verificável sustenta a relação entre infraestrutura e demanda.
Proposta de intervenção|Elaborar propostas|avançada|Qual proposta indica agente, ação, meio e finalidade diante da exclusão digital?|Alguém deveria resolver;A prefeitura pode oferecer oficinas gratuitas em bibliotecas, com computadores e monitores, para ampliar o acesso a serviços digitais;É necessário falar de tecnologia;A internet deve melhorar|1|A proposta identifica quem atua, a ação, os meios e o objetivo.
Coerência|Construir argumentação|fácil|Qual frase se encaixa em um parágrafo que defende preservar a memória de um bairro?|O preço do petróleo depende de vários fatores;Há regras para torneios esportivos;Registrar depoimentos de moradores ajuda a preservar histórias locais;Satélites monitoram a chuva|2|Os depoimentos se ligam diretamente ao tema da memória local.
Coerência|Construir argumentação|fácil|Qual argumento é pertinente em um parágrafo sobre ampliar o acesso à leitura?|A cor de um uniforme depende da escola;A biblioteca itinerante pode atender bairros sem acervo público;A água ferve em condições específicas;Alguns esportes usam equipamentos especiais|1|A biblioteca itinerante responde à falta de acesso mencionada no tema.
""",
}

ITEMS = {
    area: tuple(
        Item(f"a5-{area}-{index}", area, topic, skill, level, prompt, tuple(choices.split(";")), int(correct), feedback)
        for index, (topic, skill, level, prompt, choices, correct, feedback) in enumerate(
            (line.split("|") for line in block.strip().splitlines()), 1)
    )
    for area, block in BANK.items()
}
# Some explanations and alternatives use punctuation, but the alternatives themselves are semicolon-delimited.

# Metodologia da avaliação

## Referencial

O modelo de John Holland organiza interesses em seis dimensões. Realista (R) envolve atividades práticas, Investigativo (I) envolve investigar e raciocinar, Artístico (A) envolve criar, Social (S) envolve ensinar ou apoiar, Empreendedor (E) envolve mobilizar e negociar e Convencional (C) envolve organizar e seguir processos. O Proficiência usa essas dimensões como referencial para atividades autorais em português brasileiro. [Manual do O*NET Interest Profiler](https://www.onetcenter.org/reports/IP_Manual.html)

## Avaliação geral

A versão `geral-3` tem 10 atividades. Cada atividade se relaciona a duas ou três áreas e a duas ou três dimensões. As 13 áreas recebem cobertura de dois ou três itens. A escala de resposta vai de 0 (nenhum interesse) a 4 (interesse muito alto). O formulário curto tem menos itens específicos por área que o anterior, por isso atividades compartilhadas podem contribuir simultaneamente para várias recomendações. O aprofundamento permite explorar essas diferenças.

O motor `riasec-1` calcula a média ponderada dos itens respondidos em cada dimensão e em cada área diretamente. Para valor de resposta `v` e peso de questão `w`:

```text
média normalizada = 25 × Σ(w × v) / Σ(w)
índice da área = 0,8 × média das atividades diretas + 0,2 × média ponderada das dimensões disponíveis da área
```

Pesos por questão e entre dimensões de cada área valem 1 inicialmente. O catálogo permite alterar ambos. O cálculo direto tem maior peso para preservar os interesses expressos em atividades concretas da área. Evidência insuficiente corresponde a menos de três respostas para a dimensão ou menos de duas respostas diretas ou nenhuma dimensão disponível para a área. Ausências são excluídas dos numeradores e denominadores. Uma resposta explicitamente igual a zero participa do cálculo.

A recomendação exige índice exato de pelo menos 75/100. O limite experimental e os demais critérios ficam centralizados em `Criteria`. O motor usa aritmética racional para comparar pontos e resolve empates pela ordem dos identificadores, mantendo a posição compartilhada. A interface arredonda apenas a apresentação. O resultado exibe as atividades respondidas e as dimensões que contribuíram. Se nenhuma área passar, a interface convida a explorar o catálogo.

Exemplo fictício: com média direta de 100 e média de perfil de 60, a área tem índice 92 e é recomendada. Uma área com média direta de 50 e perfil de 100 tem índice 60 e fica apenas no catálogo. Nenhum máximo de recomendações é imposto.

## Aprofundamento

A versão `aprofundamento-1` oferece de três a sete atividades por trilha, cada uma vinculada a uma especialização ou campo. O estudante pode escolher múltiplas trilhas e responder uma de cada vez. O índice específico é `25 × resposta`, e a ausência de um aprofundamento não interfere no resultado geral.

## Versões e limites

O formulário introdutório anterior, documentado no código legado `frontend/src/interests.ts`, usava 13 itens e a alternativa “Quero explorar”. Suas respostas efêmeras não são reinterpretadas pela nova API. A versão anterior `geral-2`, de 39 atividades, continua aceitando envios em andamento com os IDs e o cálculo correspondentes. Alterações no questionário pedem nova versão. Alterações em pesos, limites ou fórmulas pedem nova versão de pontuação. Resultados concluídos carregam ambas as versões aplicáveis.

Interesse declarado é a preferência informada. Afinidade é a associação calculada nesta avaliação experimental. Habilidade demonstrada requer evidência de desempenho, e proficiência requer critérios próprios e atividades avaliadas. Desafios práticos de raciocínio lógico e matemático, interpretação, investigação, organização e resolução de problemas ficam para outra etapa e devem produzir resultados com um contrato independente. Estudos com o público-alvo ainda são necessários para avaliar cobertura, clareza, viés e utilidade da escala e do limite. O resultado é uma ferramenta de exploração, sem validade psicológica comprovada.

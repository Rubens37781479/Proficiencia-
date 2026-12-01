# Career Awakening — Impact Edition

A revelação começa após a validação do resultado da API existente. A linha do tempo alterna os símbolos das 13 áreas, concentra a órbita, recua em profundidade, acelera em direção à tela e dispara o Canvas com três ondas de impacto. O tema da líder única entra de baixo para cima. O identificador compartilhado do Motion liga o símbolo final à órbita do Career Horizon.

## Controle e desempenho

A configuração fica em `frontend/src/career-impact-timing.ts`. A sequência principal dura cerca de 8,7 segundos. O Canvas usa 88 símbolos no desktop e 42 em telas pequenas ou dispositivos que informam até quatro núcleos lógicos. O Canvas limita resolução e encerra a atualização após o impacto. Temporizadores e listeners são limpos ao sair. Pausa global e movimento reduzido usam a apresentação estática. O controle de pular encaminha ao resultado já validado, com o tema correspondente.

A órbita usa CSS, as transições de símbolo e o layout usam Motion, e a explosão usa Canvas. A lista de áreas e as cores são obtidas do catálogo de trilhas e dos temas existentes. Empates mostram as líderes na mesma composição e mantêm o tema institucional. Sem recomendação, a apresentação convida a explorar. Falhas de envio continuam no questionário com opção de nova tentativa.

## Arquivos

Criados: `career-impact-timing.ts` e `career-impact.css`. Atualizados: `career-reveal.tsx`, `career-burst.tsx`, `career-horizon.tsx`, `career-horizon.css`, `journey.css`, `style.css` e `frontend/e2e/assessment.spec.ts`. Nenhuma dependência foi adicionada.

A revisão visual foi feita no Edge, em desktop e celular. A fluidez em computadores escolares de menor capacidade ainda precisa de medição em equipamentos representativos.

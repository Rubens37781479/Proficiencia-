# Career Horizon

O painel em `#/resultado` usa os índices, posições e recomendações da avaliação armazenada. Uma única líder recebe o Hero Card com Career Orbit. Líderes empatadas aparecem com destaque equivalente. Áreas para exploração ficam em uma seção distinta, e a ausência de recomendações oferece acesso às trilhas. O perfil RIASEC fica recolhido até ser aberto.

A rota `#/resultado/{id}` abre os detalhes de uma recomendação da sessão. O painel traz sete abas com navegação por teclado. A visão geral apresenta respostas, índices e dimensões devolvidos pela API. O retorno conserva a posição de rolagem registrada ao abrir um card. A aba Preparação universitária encaminha para Minha Jornada.

`career-horizon.tsx` concentra o painel e seus elementos de visualização, `horizon-details.tsx` reúne as abas e `career-horizon.css` reúne os estilos. O tema reutiliza as variáveis profissionais. O Motion compartilha o layout entre card e detalhes, e a onda temática acompanha a mudança de área. A densidade extra do fundo fica restrita a viewports maiores com a configuração regular. A revelação cinematográfica, a Dynamic Island, a pausa global e o movimento reduzido usam a estrutura existente.

## Validação

- 33 testes Python, 7 testes Node e 14 cenários Playwright no Edge passaram.
- TypeScript e build de produção passaram. O projeto não tem tarefa de lint.
- A inspeção visual cobriu desktop em modo claro e largura de 360 px em modo escuro.
- Os testes cobriram uma líder, várias recomendações, empate, resultado sem recomendação, abas por teclado, mudança de tema e retorno sem repetir a revelação.
- O desempenho em computadores escolares ainda precisa de medição em equipamentos representativos.

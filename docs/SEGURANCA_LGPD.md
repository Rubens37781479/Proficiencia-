# Segurança e privacidade

O formulário aceita um primeiro nome ou apelido para a saudação. A API recebe apenas IDs de perguntas, respostas e versão, sem nome ou identificador de estudante. Os resultados não são registrados no servidor nem expostos por um endpoint público de consulta. Respostas inválidas retornam mensagens de validação sem reproduzir os valores recebidos. O backend não executa consultas SQL e o frontend renderiza texto como conteúdo React.

O navegador mantém os resultados concluídos, a saudação e a fila de aprofundamento em `sessionStorage`. As respostas em andamento ficam em memória e o resultado pode incluir respostas usadas como explicação. A interface permite apagar os resultados da aba. Em computadores compartilhados, use essa opção ao concluir. A sessão da aba não é um mecanismo de autenticação institucional.

O desenvolvimento usa proxy de mesma origem. Para implantação com origens distintas, configure `PROFICIENCIA_CORS_ORIGINS` no processo da API com uma lista de origens explícitas separadas por vírgula. Credenciais futuras devem ser fornecidas por ambiente. Nenhum provedor externo recebe dados do estudante.

Antes de um piloto com escolas, revisar o melhor interesse de crianças e adolescentes, finalidade, base legal, transparência, prazos de retenção, atendimento de direitos, incidentes e responsabilidades da instituição. Se houver contas e histórico, definir autenticação, segregação por escola, acesso individual, auditoria, exclusão e limites de tráfego e tamanho no proxy. Realizar revisão institucional e jurídica antes de coletar dados reais. [Enunciado CD/ANPD nº 1/2023](https://bibliotecadigital.mj.gov.br/handle/1/10215)

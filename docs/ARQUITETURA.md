# Arquitetura

O frontend inicial usa React, TypeScript e Vite. O catálogo fica em `frontend/src/trails.ts`. Cada área possui um identificador estável, uma cor, elementos gráficos e exemplos de cursos. Os cards e as páginas de detalhe usam a mesma configuração. A preferência de tema claro ou escuro fica no navegador.

A arquitetura prevista conecta o frontend a uma API FastAPI com SQLAlchemy, PostgreSQL e migrações Alembic. Áreas e profissões serão registradas no banco. Um identificador de tema poderá selecionar uma composição visual do frontend, com uma composição genérica para temas ainda sem arte própria.

As avaliações deverão registrar a versão de perguntas e pesos utilizada. A apresentação dos resultados deverá distinguir os interesses declarados e o desempenho nos desafios. A API ficará responsável por verificar os vínculos com escolas e as permissões de acesso aos resultados.

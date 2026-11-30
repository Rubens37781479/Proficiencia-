# Arquitetura

O frontend em React, TypeScript e Vite mantém as trilhas temáticas em `trails.ts`, o conteúdo editorial em `career-details.ts` e os componentes de animação em `visuals.tsx`. O questionário reutiliza o mesmo componente para avaliação geral e aprofundamento. `assessment-api.ts` centraliza os contratos e valida os dados recebidos. O frontend apresenta os índices devolvidos pela API.

O FastAPI valida os envios e passa as respostas ao motor. `catalog.py` reúne IDs, perguntas, pesos de questão, perfis por área, especializações e habilidades. `recommendation.py` recebe essa configuração e pode pontuar novas áreas sem mudanças no cálculo. Para adicionar uma trilha apresentada na interface, cadastre o mesmo ID no catálogo do backend e no catálogo temático do frontend.

A fronteira `OccupationCatalog` expõe metadados públicos ao endpoint, com um adaptador local. Provedores futuros podem ser integrados nessa fronteira sem receber respostas e sem alterar o cálculo. A API não usa banco de dados. Os resultados concluídos e a fila de aprofundamento sobrevivem ao refresh por sessão da aba.

## Banco de dados

O Compose existente provisiona um PostgreSQL opcional, sem tabelas de aplicação, modelos ou migrações existentes. Esta versão não usa o serviço. Para persistência institucional futura, versões imutáveis de questionários, questões, pesos e algoritmos devem ser referenciadas pela avaliação. Respostas devem ter unicidade por par avaliação e pergunta. Resultados gerais e específicos devem ter tipos distintos e registrar suas versões. Antes de aplicar qualquer migração, definir titularidade, retenção, controles de acesso e exclusão. Scripts de população futuros deverão usar IDs estáveis e operações idempotentes.

## Fontes ocupacionais externas

O O*NET Interest Profiler oferece integração para o instrumento próprio do O*NET. Sua escala e seus vínculos com O*NET-SOC exigiriam estudo de equivalência antes de qualquer uso combinado. O O*NET Web Services pode servir como catálogo ocupacional complementar para contexto estadunidense. [Interest Profiler Services](https://services.onetcenter.org/ip) · [O*NET Web Services](https://services.onetcenter.org/)

A ESCO fornece uma taxonomia europeia de profissões e competências. A CBO descreve ocupações no mercado brasileiro e é a referência inicial para uma futura curadoria local. Revisar formatos, termos de uso, limites, autenticação e mapeamento para a realidade brasileira antes de integrar qualquer fonte. [ESCO](https://esco.ec.europa.eu/pt/about-esco/what-esco) · [CBO](https://www.gov.br/trabalho-e-emprego/pt-br/assuntos/cbo)

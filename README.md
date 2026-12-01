# Proficiência

Apoio experimental à orientação vocacional para estudantes do Ensino Médio. A versão atual oferece uma avaliação integrada de 60 perguntas (30 de interesses, 25 acadêmicas e 5 de hábitos), recomendações calculadas pela API e aprofundamentos nas 13 trilhas profissionais.

## Executar no Windows

Pré-requisitos: Node.js 24, npm e Python 3.14. Na raiz do projeto, instale as dependências:

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend/requirements-dev.txt
npm.cmd --prefix frontend ci
```

Se o comando `python` apontar para a Microsoft Store, use o caminho de um interpretador instalado. Com `uv`, também é possível executar `uv venv .venv --python 3.14` e `uv pip install --python .\.venv\Scripts\python.exe -r backend/requirements-dev.txt`.

No primeiro terminal, inicie a API:

```powershell
.\.venv\Scripts\python.exe -m uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8000
```

No segundo terminal, inicie o frontend:

```powershell
npm.cmd --prefix frontend run dev
```

Abra o endereço informado pelo Vite. A documentação interativa da API está em `http://127.0.0.1:8000/docs`. A avaliação local funciona sem Docker ou banco de dados. Em produção, publique o frontend e encaminhe `/api` ao FastAPI na mesma origem.

Se já houver um backend antigo na porta 8000, pare-o no terminal em que foi iniciado e execute novamente o comando acima. Confirme que `http://127.0.0.1:8000/docs` exibe a API 4.0.0. Para manter outra instância, inicie o backend atualizado em uma porta livre e configure `PROFICIENCIA_API_ORIGIN` ao iniciar o Vite.

A [documentação da avaliação integrada](docs/AVALIACAO_INTEGRADA_TCC.md) explica a distribuição das perguntas, os resultados acadêmicos e as fórmulas utilizadas.

## Verificar

```powershell
.\.venv\Scripts\python.exe -m pytest -q
npm.cmd --prefix frontend test
npm.cmd --prefix frontend run build
```

Para os testes de navegador, mantenha os dois servidores ativos. Use `$env:PROFICIENCIA_BROWSER_CHANNEL = 'msedge'` no Windows com Edge instalado, ou instale o Chromium do Playwright com `npm.cmd --prefix frontend exec -- playwright install chromium`. Defina `PROFICIENCIA_TEST_URL` se o Vite usar uma porta diferente de 5173.

```powershell
npm.cmd --prefix frontend run test:e2e
```

Consulte a [metodologia](docs/METODOLOGIA_AVALIACAO.md), os [contratos](docs/API_AVALIACAO.md), a [arquitetura](docs/ARQUITETURA.md), a [privacidade](docs/SEGURANCA_LGPD.md) e o [roadmap](docs/ROADMAP.md).

Consulte o [acompanhamento do Proficiência 3.0](docs/PROFICIENCIA_3.md) para a auditoria, metodologia, fases entregues e pendências.

# Checklist dos requisitos

Use este documento para conferir a entrega e montar o material do Teams. Deploy realizado em **07/12/2026** em `us-east-2`.

## Requisitos do professor

| # | Requisito | Status | Evidência |
|---|---|---|---|
| 1 | Aplicação com GET e POST | ✅ | API REST em `backend/src/routes/`; collection Postman; smoke test |
| 2 | Transferência de arquivos JSON | ✅ | `GET /api/produtos/export`, `GET /api/fechamentos/:id/export`, `POST /api/produtos/import` (multipart) |
| 3 | Front-end | ✅ | React/Vite em `frontend/`, 5 telas responsivas |
| 4 | Back-end | ✅ | Node/Express em `backend/`, validação Zod, transações |
| 5 | Armazenar e alterar dados em banco | ✅ | PostgreSQL; schema `backend/db/schema.sql`; fluxo completo no smoke test/Postman |
| 6 | Docker para front, back, banco e serviços | ✅ | `backend/Dockerfile`, `frontend/Dockerfile`, `deploy/docker-compose.app.yml`, `infra/docker-compose.yml` |
| 7 | Git com mínimo de 3 branches | ✅ | `master`, `staging`, `develop` + `feature/*` no GitHub |
| 8 | Branches atualizam repositório no GitHub | ✅ | `git remote -v`; pushes reais; todos os workflows no GitHub Actions |
| 9 | Máquina de produção na AWS (ou nuvem similar) | ✅ | EC2 `caixa-facil` em us-east-2, Elastic IP `77.112.137.230` |
| 10 | Staging e Master atualizam a aplicação na AWS | ✅ | Workflows `deploy-staging.yml` e `deploy-prod.yml` executados com SSH + compose + health check |
| 11 | Zabbix instalado a partir de Docker | ✅ | `infra/docker-compose.yml` (server/web); agente nativo na VM |
| 12 | Zabbix monitorando o ambiente | ✅ | Host HTTP + host da VM; trigger `API de produção indisponível`; `scripts/zabbix-check.py` |
| 13 | Grafana para gráficos e contêineres | ✅ | Dashboards provisionados `caixa-containers` e `caixa-host`; Prometheus + Docker Exporter + cAdvisor + Node Exporter |
| 14 | Postman com testes de API | ✅ | Collection com 17 requests e 38 asserções; Newman 0 falhas |
| 15 | Postman como documentação da API | ✅ | Collection documentada + [execução compartilhada 17/38/0](https://thiagojfalcao-930933.postman.co/workspace/Thiago's-Workspace~52e17343-d3b3-49ba-80ed-2a25b39fb59c/run/60762538-57eea55c-71c3-4aa6-bac8-b68e312890f5?action=share&creator=60762538&active-environment=60762538-0c4c90a2-aff0-46dd-8c57-3cfdd1af6ae4) |
| 16 | Apresentação em sala + documentação no Teams | ⏳ | `apresentacao/index.html`, `guia-aws/index.html`, `docs/APRESENTACAO.md`; upload no Teams |
| 17 | Dados fictícios para demonstração | ✅ | `scripts/seed-demo.mjs` criou 2 turnos fechados + caixa aberto com 5 vendas, sangria e suprimento |

## Evidências já produzidas

### Testes do back-end

```text
tests 7 | pass 7 | fail 0
```

Arquivos: `backend/test/fechamento.test.js`, `backend/test/api.test.js`.

### Smoke test de ponta a ponta

```text
RESULTADO: 16 verificações OK — fluxo completo funcionando.
```

Arquivo: `scripts/smoke-test.mjs`.

### Postman/Newman

```text
# local
requests: 17   failed: 0
assertions: 38 failed: 0
average response time: 77ms

# AWS staging
requests: 17   failed: 0
assertions: 38 failed: 0
average response time: 137ms
```

Arquivo: `postman/CaixaFacil.postman_collection.json`.

**Execução compartilhada:** [abrir o run 17/38/0 no Postman](https://thiagojfalcao-930933.postman.co/workspace/Thiago's-Workspace~52e17343-d3b3-49ba-80ed-2a25b39fb59c/run/60762538-57eea55c-71c3-4aa6-bac8-b68e312890f5?action=share&creator=60762538&active-environment=60762538-0c4c90a2-aff0-46dd-8c57-3cfdd1af6ae4)

### Containers locais

```text
local-web       healthy   0.0.0.0:8088->80/tcp
local-api       healthy   3000/tcp
caixa-postgres  healthy   127.0.0.1:5433->5432/tcp
caixa-zabbix-server  up   127.0.0.1:10051->10051/tcp
caixa-zabbix-web     up   0.0.0.0:8081->8080/tcp
caixa-grafana        up   0.0.0.0:3002->3000/tcp
caixa-prometheus     up
caixa-cadvisor       up
caixa-container-exporter up
caixa-node-exporter  up
```

### AWS — deploy validado

```text
Produção:  http://77.112.137.230       → ambiente=production
Staging:   http://77.112.137.230:8080  → ambiente=staging
Zabbix:    http://77.112.137.230:8081  → 3 hosts, health OK, agent.ping=1
Grafana:   http://77.112.137.230:3000  → dashboards provisionados
```

- `Deploy Staging` verde com SSH, compose, health check e **smoke test no staging** (16 verificações OK).
- `Deploy Produção` verde com SSH, compose e health check.
- Segredos `AWS_HOST`, `AWS_USER` e `AWS_SSH_KEY` configurados.
- Postman/Newman executado contra o staging da AWS: **17 requests, 38 assertions, 0 falhas**.

### Zabbix

- Hosts `caixa-prod`, `caixa-staging` e `caixa-vm`.
- Itens de health `web.health.body` retornando `{"status":"ok","db":"ok",...}` nos dois ambientes.
- `agent.ping=1` no host da VM.
- Triggers `API de produção indisponível` e `API de staging indisponível` em estado **OK**.
- Scripts: `scripts/zabbix-bootstrap.py` e `scripts/zabbix-check.py`.

### Grafana

- Datasource Prometheus provisionado.
- Dashboards **Caixa Fácil — Contêineres** e **Caixa Fácil — Host** carregados.
- Targets `prometheus`, `cadvisor`, `container-exporter` e `node-exporter` com health `up`.
- Dashboard de contêineres mostrando os containers do projeto, CPU, memória e rede.

### Dados de demonstração

```text
2 turnos fechados (um com diferença de R$ 2,00)
1 caixa aberto com 5 vendas e R$ 99,50 em vendas
Sangria de R$ 30,00 + suprimento de R$ 20,00
Dinheiro esperado: R$ 164,50
```

Script: `scripts/seed-demo.mjs` · reset: `scripts/reset-demo.sql`.

### Apresentação e guia

- Slides: `apresentacao/index.html` (14 slides, notas com N, print/PDF).
- Roteiro: `docs/APRESENTACAO.md`.
- Deploy AWS: `guia-aws/index.html` (checklist interativo e comandos copiáveis).

## Próximos passos (somente ações suas)

1. Subir o material no Teams (HTML/PDF da apresentação, guia e link do repositório).
2. Parar a instância após a apresentação.
3. Opcional: publicar o **Docs Site** do Postman (o link da execução já está no README).
4. Opcional: remover a regra SSH `0.0.0.0/0` e deixar somente o seu IP.

## Links para o Teams

- Repositório: <https://github.com/ThiagojFalcao/caixa-facil>
- Produção: `http://77.112.137.230`
- Staging: `http://77.112.137.230:8080`
- Zabbix: `http://77.112.137.230:8081`
- Grafana: `http://77.112.137.230:3000`
- Documentação Postman: [execução compartilhada 17/38/0](https://thiagojfalcao-930933.postman.co/workspace/Thiago's-Workspace~52e17343-d3b3-49ba-80ed-2a25b39fb59c/run/60762538-57eea55c-71c3-4aa6-bac8-b68e312890f5?action=share&creator=60762538&active-environment=60762538-0c4c90a2-aff0-46dd-8c57-3cfdd1af6ae4)
- Apresentação HTML: `apresentacao/index.html`
- Guia de deploy: `guia-aws/index.html`
- Roteiro: `docs/APRESENTACAO.md`

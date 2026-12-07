# Checklist dos requisitos

Use este documento para conferir a entrega e montar o material do Teams. Atualize os links após o deploy.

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
| 9 | Máquina de produção na AWS (ou nuvem similar) | ⏳ | Criar EC2 conforme `docs/DEPLOY_AWS.md`; atualizar links |
| 10 | Staging e Master atualizam a aplicação na AWS | ✅ (código) / ⏳ (execução) | Workflows `deploy-staging.yml` e `deploy-prod.yml`; validar após AWS |
| 11 | Zabbix instalado a partir de Docker | ✅ | `infra/docker-compose.yml` (server/web); agente nativo na VM |
| 12 | Zabbix monitorando o ambiente | ✅ | Host HTTP + host da VM; trigger `API de produção indisponível`; `scripts/zabbix-check.py` |
| 13 | Grafana para gráficos e contêineres | ✅ | Dashboards provisionados `caixa-containers` e `caixa-host`; Prometheus + Docker Exporter + cAdvisor + Node Exporter |
| 14 | Postman com testes de API | ✅ | Collection com 17 requests e 38 asserções; Newman 0 falhas |
| 15 | Postman como documentação da API | ⏳ | Publicar a collection e colar o link aqui/README/Teams |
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
requests: 17   failed: 0
assertions: 38 failed: 0
average response time: 77ms
```

Arquivo: `postman/CaixaFacil.postman_collection.json`.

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

### Zabbix

- Host `caixa-prod` com item `web.health.body` retornando `{"status":"ok","db":"ok",...}`.
- Trigger `API de produção indisponível` em estado **OK**.
- Scripts: `scripts/zabbix-bootstrap.py` e `scripts/zabbix-check.py`.

### Grafana

- Datasource Prometheus provisionado.
- Dashboards **Caixa Fácil — Contêineres** e **Caixa Fácil — Host** carregados.
- Targets `prometheus`, `cadvisor`, `container-exporter` e `node-exporter` com health `up`.
- Dashboard de contêineres mostrando 10 containers do projeto, CPU, memória e rede.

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

## Pendências que dependem da conta AWS

1. Criar a EC2 t3.small + Elastic IP + Security Group seguindo `guia-aws/index.html` (ou `docs/DEPLOY_AWS.md`).
2. Rodar `sudo bash scripts/setup-server.sh` na VM.
3. Configurar secrets `AWS_HOST`, `AWS_USER`, `AWS_SSH_KEY`.
4. Fazer push em `staging` e `master`, validar as URLs e os workflows.
5. Rodar o smoke test/Postman contra a AWS.
6. Popular a produção com `node scripts/seed-demo.mjs` (BASE_URL apontando para o IP).
7. Publicar a documentação do Postman e copiar o link.
8. Atualizar os links no README, slides e Postman environment.
9. Subir a documentação no Teams.
10. Parar a instância após a apresentação.

## Links para o Teams

Preencher:

- Repositório: <https://github.com/ThiagojFalcao/caixa-facil>
- Produção: `http://SEU_IP_PUBLICO`
- Staging: `http://SEU_IP_PUBLICO:8080`
- Zabbix: `http://SEU_IP_PUBLICO:8081`
- Grafana: `http://SEU_IP_PUBLICO:3000`
- Documentação Postman: `COLE_O_LINK_AQUI`
- Apresentação HTML: `apresentacao/index.html`
- Guia de deploy: `guia-aws/index.html`
- Roteiro: `docs/APRESENTACAO.md`

# Caixa Fácil

Aplicação web de **controle de caixa e fechamento diário** para pequenos negócios, construída como trabalho final de DevOps. O projeto está **no ar na AWS**, com deploy automático, banco de dados, monitoramento e testes de API.

[![CI](https://github.com/ThiagojFalcao/caixa-facil/actions/workflows/ci.yml/badge.svg)](https://github.com/ThiagojFalcao/caixa-facil/actions/workflows/ci.yml)
[![Deploy Staging](https://github.com/ThiagojFalcao/caixa-facil/actions/workflows/deploy-staging.yml/badge.svg)](https://github.com/ThiagojFalcao/caixa-facil/actions/workflows/deploy-staging.yml)
[![Deploy Produção](https://github.com/ThiagojFalcao/caixa-facil/actions/workflows/deploy-prod.yml/badge.svg)](https://github.com/ThiagojFalcao/caixa-facil/actions/workflows/deploy-prod.yml)

> **Produção:** <http://77.112.137.230> · **Staging:** <http://77.112.137.230:8080> · **Zabbix:** <http://77.112.137.230:8081> · **Grafana:** <http://77.112.137.230:3000>
>
> **Repositório:** <https://github.com/ThiagojFalcao/caixa-facil> · **Região AWS:** us-east-2 (Ohio) · **Elastic IP:** `77.112.137.230`

## Requisitos do professor — o que foi pedido e como implementamos

A tabela segue **a ordem e a pontuação do enunciado**. Cada linha aponta para a seção com a demonstração e as evidências no repositório.

| # | O que foi pedido | Pontos | Como implementamos no Caixa Fácil | Status |
|---|---|---|---|---|
| 1 | **Aplicação** com GET e POST, transferência de arquivos JSON, front-end e back-end | **2,0** | React + Vite no front; Node/Express no back; endpoints GET/POST; importação de `.json` via multipart e exportação com download | ✅ |
| 2 | Armazenar e alterar dados em uma **base de dados** | **1,0** | PostgreSQL 16 com tabelas de produtos, sessões, vendas, itens e movimentos; transações e persistência em volume Docker | ✅ |
| 3 | Usar **Docker** para aplicação, back, front, banco e serviços | **1,0** | Dockerfiles multi-stage + Docker Compose para produção, staging, Postgres, Zabbix, Grafana, Prometheus e exporters | ✅ |
| 4 | **Git** com mínimo de 3 branches atualizando o **GitHub** | **1,0** | `master`, `staging`, `develop` + `feature/*`; pushes e merges reais no GitHub; Actions em todas as branches | ✅ |
| 5 | **Máquina de produção na AWS** (ou nuvem similar) | **1,0** | EC2 `caixa-facil` (t3.small, Ubuntu 24.04, us-east-2) + Elastic IP `77.112.137.230` + Security Group | ✅ |
| 6 | Atualizações em **Staging e Master** atualizam a aplicação na AWS | **1,0** | GitHub Actions com SSH: staging → `:8080`; master → `:80`; `git reset`, Compose, health check e smoke test no staging | ✅ |
| 7 | **Monitoramento** com Zabbix via Docker e Grafana para gráficos/contêineres | **2,0** | Zabbix server/web em Docker + agente na VM; 3 hosts, health check e trigger; Grafana + Prometheus + cAdvisor + Node Exporter + Docker Exporter | ✅ |
| 8 | **Postman** para testes de API e documentação | **1,0** | Collection com 17 requisições, 38 asserções e 0 falhas; environment AWS Staging; [execução compartilhada no Postman](https://thiagojfalcao-930933.postman.co/workspace/Thiago's-Workspace~52e17343-d3b3-49ba-80ed-2a25b39fb59c/run/60762538-57eea55c-71c3-4aa6-bac8-b68e312890f5?action=share&creator=60762538&active-environment=60762538-0c4c90a2-aff0-46dd-8c57-3cfdd1af6ae4) | ✅ |
| | **Total** | **10,0** | Todos os requisitos técnicos implementados e validados | **10,0/10,0** |

> A collection do Postman está no repositório com descrições e testes. Para gerar o **link público do Docs Site** (opcional), abra a collection no Postman e clique em **Publish docs site**; o passo a passo está em [docs/POSTMAN.md](docs/POSTMAN.md).

---

## 1. Aplicação (2,0 pontos)

### GET, POST e arquivos JSON

A API REST está em [backend/src/routes](backend/src/routes). Os principais endpoints:

| Método | Rota | Demonstração |
|---|---|---|
| GET | `/api/produtos` | Lista o catálogo |
| POST | `/api/produtos` | Cria produto |
| GET | `/api/caixa/atual` | Sessão aberta + resumo + movimentos |
| POST | `/api/caixa/abrir` | Abre o caixa |
| POST | `/api/vendas` | Registra venda com itens e forma de pagamento |
| POST | `/api/caixa/fechar` | Calcula a diferença do dia |
| GET | `/api/produtos/export` | **Download** do catálogo em `.json` |
| POST | `/api/produtos/import` | **Upload** de arquivo `.json` (multipart/form-data) |
| GET | `/api/fechamentos/:id/export` | **Download** do fechamento em `.json` |
| GET | `/api/health` | Status da API, banco, ambiente e versão |

**Transferência de arquivos JSON:** a importação recebe um arquivo `.json` no campo `file` e faz upsert no catálogo; a exportação responde com `Content-Disposition: attachment`, baixando o arquivo. A tela de Produtos expõe os botões **Importar JSON** e **Exportar**:

![Produtos com importação e exportação JSON](docs/img/app-produtos.jpeg)

### Front-end e back-end

- **Front-end:** React 18 + Vite, servido por Nginx; interface responsiva com Caixa, Nova Venda, Produtos, Histórico e Relatório.
- **Back-end:** Node.js 22 + Express, validação Zod, transações no PostgreSQL e health check.
- **Integração:** o Nginx faz proxy de `/api` para a API, sem CORS.
- **Fluxo de venda:** carrinho, cálculo no servidor, forma de pagamento e atualização do caixa em tempo real.

![Nova venda com carrinho e formas de pagamento](docs/img/app-venda.jpeg)

O fluxo completo (abrir caixa → venda → sangria/suprimento → fechar → exportar) é executado pelo Postman e pelo smoke test; veja a seção 8.

---

## 2. Banco de dados (1,0 ponto)

O PostgreSQL 16 armazena e altera os dados em cinco tabelas principais:

- `produtos` — catálogo e preços.
- `sessoes_caixa` — abertura, fechamento, valores e snapshot dos totais.
- `vendas` — forma de pagamento, total e data.
- `venda_itens` — itens com nome/preço congelados no momento da venda.
- `movimentos_caixa` — sangrias e suprimentos.

O schema idempotente está em [backend/db/schema.sql](backend/db/schema.sql); a regra de fechamento em [backend/src/services/fechamento.js](backend/src/services/fechamento.js) calcula tudo em centavos para evitar erro de ponto flutuante. As operações de venda e fechamento usam transação e `SELECT ... FOR UPDATE`.

**Demonstração:** os fechamentos e o relatório abaixo são lidos do banco em tempo real:

![Histórico de fechamentos com diferença](docs/img/app-historico.jpeg)

![Relatório do dia com faturamento e top produtos](docs/img/app-relatorio.jpeg)

Dados de demonstração já populados na produção: 8 produtos, 2 turnos fechados (um com diferença de R$ 2,00) e caixa aberto com 5 vendas e **R$ 164,50 esperados na gaveta**. O script está em [scripts/seed-demo.mjs](scripts/seed-demo.mjs).

---

## 3. Docker (1,0 ponto)

Todas as partes rodam em containers:

- **Aplicação:** `frontend/Dockerfile` (Node build + Nginx) e `backend/Dockerfile` (Node Alpine).
- **Banco:** PostgreSQL 16 com volume persistente.
- **Compose:** [deploy/docker-compose.app.yml](deploy/docker-compose.app.yml) para produção/staging e [infra/docker-compose.yml](infra/docker-compose.yml) para banco e observabilidade.
- **Serviços de monitoramento:** Zabbix server/web, Grafana, Prometheus, cAdvisor, Node Exporter e Docker Exporter.

Saída real do `docker ps` na VM de produção:

```text
prod-web                   Up (healthy)   :80
prod-api                   Up (healthy)   3000
staging-web                Up (healthy)   :8080
staging-api                Up (healthy)   3000
caixa-postgres             Up (healthy)   127.0.0.1:5432
caixa-zabbix-server        Up             127.0.0.1:10051
caixa-zabbix-web           Up (healthy)   :8081
caixa-grafana              Up             :3000
caixa-prometheus           Up
caixa-container-exporter   Up (healthy)   9101
caixa-cadvisor             Up (healthy)   8080
caixa-node-exporter        Up             9100
```

São **12 containers** em execução, divididos entre produção, staging e infraestrutura. As decisões de rede, volumes, limites de memória e healthchecks estão documentadas em [docs/ARQUITETURA.md](docs/ARQUITETURA.md), com diagrama Mermaid.

---

## 4. Git e branches (1,0 ponto)

O código está no GitHub em três branches principais, com histórico real de commits e merges:

- `master` — produção (`:80`).
- `staging` — homologação (`:8080`).
- `develop` — integração.
- `feature/*` — funcionalidades.

![Branches master, staging e develop no GitHub](docs/img/github-branches.png)

Fluxo e comandos estão em [docs/FLUXO_GIT.md](docs/FLUXO_GIT.md). O repositório é público:

<https://github.com/ThiagojFalcao/caixa-facil>

---

## 5. Máquina de produção na AWS (1,0 ponto)

A aplicação de produção está em uma instância AWS:

| Item | Valor |
|---|---|
| Instância | EC2 `caixa-facil` (`i-0257581382330814e`) |
| Região | us-east-2 (Ohio) |
| Tipo | t3.small (2 vCPU, 2 GB) |
| Sistema | Ubuntu 24.04 LTS |
| IP fixo | Elastic IP `77.112.137.230` |
| Disco | 20 GiB gp3 |
| Portas | 22 (SSH), 80 (produção), 8080 (staging), 8081 (Zabbix), 3000 (Grafana) |

![Caixa Fácil em produção na AWS](docs/img/prod-caixa.jpeg)

Health check público:

```json
{"status":"ok","db":"ok","ambiente":"production"}
```

O provisionamento completo, Security Group e Elastic IP estão documentados em [guia-aws/index.html](guia-aws/index.html) (passo a passo interativo) e [docs/DEPLOY_AWS.md](docs/DEPLOY_AWS.md).

---

## 6. Staging e Master atualizam a AWS (1,0 ponto)

Os workflows do GitHub Actions fazem o deploy automático:

- **Push em `staging`:** executa testes, build, SSH na VM, `git fetch/reset`, `docker compose up -d --build`, health check e **smoke test no staging** (`:8080`).
- **Push em `master`:** executa testes, build, SSH, `git fetch/reset`, `docker compose up -d --build` e health check na produção (`:80`).

![Workflows CI, Deploy Staging e Deploy Produção verdes](docs/img/github-actions.png)

```text
Deploy Staging #...    success   (SSH + health check + smoke test)
Deploy Produção #...   success   (SSH + health check)
CI                     success   (testes + build)
```

URLs dos dois ambientes:

- **Produção:** <http://77.112.137.230> — `ambiente=production`
- **Staging:** <http://77.112.137.230:8080> — `ambiente=staging`

Os workflows estão em [.github/workflows](.github/workflows).

---

## 7. Monitoramento (2,0 pontos)

### Zabbix via Docker

O Zabbix está instalado a partir de Docker em [infra/docker-compose.yml](infra/docker-compose.yml): `zabbix-server`, `zabbix-web` e o agente nativo na VM. O script [scripts/zabbix-bootstrap.py](scripts/zabbix-bootstrap.py) cria automaticamente:

- Hosts `caixa-prod`, `caixa-staging` e `caixa-vm`.
- Itens HTTP `web.health.body` para produção e staging.
- Trigger de prioridade alta para API indisponível ou sem dados.
- Template Linux no agente da VM.

![Hosts monitorados no Zabbix AWS](docs/img/zabbix-latest.jpeg)

Saída da checagem automática:

```text
HOSTS:    caixa-prod, caixa-staging, caixa-vm
HEALTH:   produção ok · staging ok
AGENTE:   agent.ping=1
TRIGGERS: API de produção indisponível · OK
          API de staging indisponível · OK
```

### Grafana + Prometheus

O Grafana é provisionado com Prometheus, cAdvisor, Node Exporter e o **Docker Exporter** próprio. Os dashboards **Caixa Fácil — Contêineres** e **Caixa Fácil — Host** já sobem prontos no endereço <http://77.112.137.230:3000>.

![Dashboard de containers no Grafana AWS](docs/img/grafana-containers.jpeg)

O painel mostra **12 containers**, CPU, memória, rede e I/O por container, além do dashboard de host. As queries e a configuração estão em [docs/MONITORAMENTO.md](docs/MONITORAMENTO.md).

---

## 8. Postman (1,0 ponto)

A collection [postman/CaixaFacil.postman_collection.json](postman/CaixaFacil.postman_collection.json) contém **17 requisições** e **38 asserções**, organizadas nas pastas Saúde, Produtos, Caixa, Vendas, Fechamento e Relatório. O environment [postman/CaixaFacil-AWS.postman_environment.json](postman/CaixaFacil-AWS.postman_environment.json) já aponta para o **staging** (`http://77.112.137.230:8080`).

Resultado real do Newman contra o staging da AWS:

```text
requests: 17   failed: 0
assertions: 38 failed: 0
average response time: 137ms
```

**Execução compartilhada no Postman:** [abrir o run 17/38/0](https://thiagojfalcao-930933.postman.co/workspace/Thiago's-Workspace~52e17343-d3b3-49ba-80ed-2a25b39fb59c/run/60762538-57eea55c-71c3-4aa6-bac8-b68e312890f5?action=share&creator=60762538&active-environment=60762538-0c4c90a2-aff0-46dd-8c57-3cfdd1af6ae4)

A collection é reexecutável: se o caixa estiver aberto, ela reaproveita a sessão, registra os movimentos/venda e fecha ao final. O teste de importação usa o arquivo [postman/produtos-exemplo.json](postman/produtos-exemplo.json).

Reprodução:

```bash
npx newman run postman/CaixaFacil.postman_collection.json \
  -e postman/CaixaFacil-AWS.postman_environment.json \
  --working-dir .
```

Para a documentação pública, abra a collection no Postman e clique em **Publish docs site**; o passo a passo está em [docs/POSTMAN.md](docs/POSTMAN.md).

---

## Demonstração rápida (para a banca)

```bash
# Produção e staging
curl http://77.112.137.230/api/health
curl http://77.112.137.230:8080/api/health

# Smoke test de ponta a ponta contra o staging
BASE_URL=http://77.112.137.230:8080 node scripts/smoke-test.mjs

# Zabbix
ZBX_URL=http://77.112.137.230:8081 python3 scripts/zabbix-check.py

# Postman/Newman
npx newman run postman/CaixaFacil.postman_collection.json \
  -e postman/CaixaFacil-AWS.postman_environment.json \
  --working-dir .
```

A produção está com o caixa aberto e os dados de demonstração. **Não rode a collection contra a produção** antes da apresentação: ela fecha o caixa ao final. Use o staging.

---

## Documentação e entregáveis

- [README](README.md) — este mapa de requisitos e evidências.
- [Arquitetura](docs/ARQUITETURA.md) — diagramas, redes, volumes e decisões.
- [Deploy AWS](docs/DEPLOY_AWS.md) — passo a passo completo.
- [Monitoramento](docs/MONITORAMENTO.md) — Zabbix, Grafana e Prometheus.
- [Postman](docs/POSTMAN.md) — importação, testes e publicação.
- [Checklist](docs/CHECKLIST.md) — conferência dos requisitos e evidências.
- [Review final](docs/REVIEW_FINAL.md) — veredito e pendências.
- [Fluxo Git](docs/FLUXO_GIT.md) — branches, merges e deploy.
- [Desenvolvimento local](docs/DESENVOLVIMENTO_LOCAL.md) — rodar a stack na sua máquina.
- [Apresentação HTML](apresentacao/index.html) · [PDF da apresentação](apresentacao/caixa-facil-apresentacao.pdf)
- [Guia AWS HTML](guia-aws/index.html) · [PDF do guia](guia-aws/caixa-facil-guia-aws.pdf)
- **Relatório final de avaliação (PDF)** — enviado no Teams; não versionado por conter as credenciais de acesso.

---

## Estrutura do repositório

```text
.
├── backend/                 API Express, schema, seed e testes
├── frontend/                React/Vite, Nginx e Dockerfile
├── deploy/                  Compose da aplicação (prod/staging/local)
├── infra/                   Postgres, Zabbix, Grafana, Prometheus, exporters
├── scripts/                 Setup da VM, bootstrap Zabbix, smoke test e seed
├── postman/                 Collection, environments e JSON de exemplo
├── docs/                    Arquitetura, AWS, monitoramento, Postman e evidencias
├── apresentacao/            Apresentação HTML + PDF + screenshots
├── guia-aws/                Guia HTML + PDF do deploy
└── .github/workflows/       CI, deploy staging e deploy produção
```

## Equipe

Trabalho final de DevOps — 2026.

| Integrante | Matrícula |
|---|---|
| Marcio Maycom | 01607574 |
| Thiago José Falcão de Freitas | 01597267 |
| João Pedro Nunes de França | 01626444 |
| Ingryd Vitoria de Araújo Barbosa | 01642893 |

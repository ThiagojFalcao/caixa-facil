# Caixa Fácil

Aplicação web de **controle de caixa e fechamento diário** para pequenos negócios, construída como projeto final de DevOps. Demonstra o ciclo completo: front-end, API, banco de dados, Docker, Git com branches, CI/CD para AWS, monitoramento com Zabbix/Grafana e testes/documentação de API com Postman.

[![CI](https://github.com/ThiagojFalcao/caixa-facil/actions/workflows/ci.yml/badge.svg)](https://github.com/ThiagojFalcao/caixa-facil/actions/workflows/ci.yml)
[![Deploy Staging](https://github.com/ThiagojFalcao/caixa-facil/actions/workflows/deploy-staging.yml/badge.svg)](https://github.com/ThiagojFalcao/caixa-facil/actions/workflows/deploy-staging.yml)
[![Deploy Produção](https://github.com/ThiagojFalcao/caixa-facil/actions/workflows/deploy-prod.yml/badge.svg)](https://github.com/ThiagojFalcao/caixa-facil/actions/workflows/deploy-prod.yml)

> **Status:** no ar na AWS · **Produção:** `http://77.112.137.230` · **Staging:** `http://77.112.137.230:8080` · **Zabbix:** `http://77.112.137.230:8081` · **Grafana:** `http://77.112.137.230:3000`
>
> Deploy validado em 07/12/2026 com GitHub Actions, health check e smoke test no staging.

## O problema

Pequenos comércios controlam o caixa em cadernos ou planilhas. No fim do dia é difícil saber quanto deveria haver na gaveta, conciliar as formas de pagamento e identificar diferenças. O **Caixa Fácil** resolve isso com um fluxo simples: abrir o caixa, registrar vendas, lançar sangrias/suprimentos e fechar o dia com o valor conferido.

## Funcionalidades

- Abertura de caixa com fundo de troco.
- Vendas com múltiplos itens e formas de pagamento (dinheiro, Pix, débito e crédito).
- Sangria e suprimento.
- Fechamento com cálculo de dinheiro esperado, diferença e totais por forma de pagamento.
- Histórico de fechamentos com detalhe de vendas e movimentos.
- Cadastro de produtos.
- **Importação de produtos por arquivo `.json`** e **exportação de produtos e fechamentos em `.json`**.
- Relatório do dia com faturamento, ticket médio, formas de pagamento e top 5 produtos.
- Health check para monitoramento.
- Interface responsiva em português.

## Stack

| Camada | Tecnologia |
|---|---|
| Front-end | React 18 + Vite + Nginx |
| Back-end | Node.js 22 + Express + Zod |
| Banco | PostgreSQL 16 |
| Containers | Docker + Docker Compose |
| CI/CD | GitHub Actions + SSH |
| Nuvem | AWS EC2 (Ubuntu 24.04, t3.small, Elastic IP) |
| Monitoramento | Zabbix 7.0, Grafana 11, Prometheus, cAdvisor, Node Exporter e Docker Exporter próprio |
| Testes de API | Postman + Newman |
| Versionamento | Git + GitHub (master, staging, develop, feature/*) |

## Telas

| Caixa | Nova venda | Histórico |
|---|---|---|
| ![Caixa aberto](docs/img/app-caixa.jpeg) | ![Nova venda](docs/img/app-venda.jpeg) | ![Histórico](docs/img/app-historico.jpeg) |

| Relatório | Grafana | Zabbix |
|---|---|---|
| ![Relatório](docs/img/app-relatorio.jpeg) | ![Grafana](docs/img/grafana-containers.jpeg) | ![Zabbix](docs/img/zabbix-latest.jpeg) |

## Arquitetura

```mermaid
flowchart LR
    U[Usuário] -->|HTTP :80| PROD[prod-web<br/>React + Nginx]
    U -->|HTTP :8080| STG[staging-web<br/>React + Nginx]
    PROD -->|/api| PRODAPI[prod-api<br/>Node/Express]
    STG -->|/api| STGAPI[staging-api<br/>Node/Express]
    PRODAPI --> PG[(PostgreSQL<br/>caixa_prod)]
    STGAPI --> PG2[(PostgreSQL<br/>caixa_staging)]
    PRODAPI --> ZBX[Zabbix 7.0]
    STGAPI --> ZBX
    ZBX --> ZWEB[Zabbix Web :8081]
    PROM[Prometheus] --> CAD[cAdvisor]
    PROM --> NE[Node Exporter]
    GRAF[Grafana :3000] --> PROM
    PG --- PG2
```

Tudo roda em uma única instância EC2 com Docker Compose. As stacks de produção e staging compartilham o host e a rede Docker `caixa_net`, mas têm bancos e portas separados. A stack de monitoramento é independente.

Detalhes completos em [docs/ARQUITETURA.md](docs/ARQUITETURA.md).

## Como rodar localmente

### Pré-requisitos

- Docker Desktop com Docker Compose
- Node.js 22 (para testes/desenvolvimento fora dos containers)
- Git

### 1. Configurar variáveis

```bash
cp infra/.env.example infra/.env
cp deploy/.env.local.example deploy/.env
```

Edite os dois arquivos e use **a mesma senha** em `POSTGRES_PASSWORD` (infra) e `DB_PASSWORD` (deploy). Se a porta 5432 estiver ocupada na sua máquina, troque `POSTGRES_PORT` em `infra/.env` (ex.: 5433).

### 2. Subir a infraestrutura

```bash
docker compose -f infra/docker-compose.yml --env-file infra/.env up -d
```

Aguarde o PostgreSQL e o Zabbix ficarem saudáveis:

```bash
docker compose -f infra/docker-compose.yml --env-file infra/.env ps
```

### 3. Subir a aplicação

```bash
docker compose -f deploy/docker-compose.app.yml --env-file deploy/.env up -d --build
```

Acesse:

- Aplicação: <http://localhost:8088>
- Zabbix: <http://localhost:8081> (Admin / zabbix)
- Grafana: <http://localhost:3000> ou a porta definida em `GRAFANA_PORT` (admin / senha do `infra/.env`)
- Prometheus: interno na rede Docker

### 4. Configurar o Zabbix automaticamente

```bash
python3 scripts/zabbix-bootstrap.py --local
python3 scripts/zabbix-check.py
```

O script cria o grupo, o host da API e o trigger de indisponibilidade. No ambiente local, o host aponta para o container `local-web`.

### 5. Popular dados de demonstração

Com a stack no ar, crie um dia realista de operação (dois turnos fechados e um caixa aberto com cinco vendas):

```bash
BASE_URL=http://localhost:8088 node scripts/seed-demo.mjs
```

No PowerShell:

```powershell
$env:BASE_URL = "http://localhost:8088"
node scripts/seed-demo.mjs
```

Para limpar e começar de novo:

```bash
docker exec -i caixa-postgres psql -U postgres -d caixa_prod < scripts/reset-demo.sql
```

### 6. Rodar os testes

Back-end (com o PostgreSQL local em execução):

```bash
cd backend
npm ci
TEST_DB_HOST=127.0.0.1 \
TEST_DB_PORT=5432 \
TEST_DB_NAME=caixa_test \
TEST_DB_USER=postgres \
TEST_DB_PASSWORD=SUA_SENHA \
npm test
```

Front-end:

```bash
cd frontend
npm ci
npm run build
```

Smoke test de ponta a ponta:

```bash
BASE_URL=http://localhost:8088 node scripts/smoke-test.mjs
```

### 7. Postman/Newman

```bash
npx newman run postman/CaixaFacil.postman_collection.json \
  -e postman/CaixaFacil-Local.postman_environment.json \
  --working-dir .
```

Veja [docs/POSTMAN.md](docs/POSTMAN.md) para importar no Postman e publicar a documentação.

## API

Base: `/api`. Documentação executável na collection do Postman.

| Método | Rota | Descrição |
|---|---|---|
| GET | `/health` | Status da API, banco, ambiente e versão |
| GET | `/produtos` | Lista produtos ativos |
| POST | `/produtos` | Cria produto |
| GET | `/produtos/export` | Baixa o catálogo em JSON |
| POST | `/produtos/import` | Importa catálogo via upload `.json` |
| GET | `/caixa/atual` | Sessão aberta + resumo + últimos movimentos/vendas |
| POST | `/caixa/abrir` | Abre caixa com fundo de troco |
| POST | `/caixa/movimentos` | Registra sangria ou suprimento |
| POST | `/caixa/fechar` | Fecha caixa e calcula a diferença |
| GET | `/vendas?data=YYYY-MM-DD` | Vendas do dia |
| POST | `/vendas` | Registra venda |
| GET | `/fechamentos` | Histórico de fechamentos |
| GET | `/fechamentos/:id` | Detalhe do fechamento |
| GET | `/fechamentos/:id/export` | Baixa o fechamento em JSON |
| GET | `/relatorio/dia?data=YYYY-MM-DD` | Totais e ranking do dia |

Exemplos rápidos:

```bash
# Health
curl http://localhost:8088/api/health

# Abrir caixa
curl -X POST http://localhost:8088/api/caixa/abrir \
  -H "Content-Type: application/json" \
  -d '{"valor_abertura":100}'

# Registrar venda
curl -X POST http://localhost:8088/api/vendas \
  -H "Content-Type: application/json" \
  -d '{"forma_pagamento":"pix","itens":[{"produto_id":1,"quantidade":2}]}'

# Importar produtos
curl -X POST http://localhost:8088/api/produtos/import \
  -F "file=@postman/produtos-exemplo.json;type=application/json"
```

## Git e deploy

| Branch | Destino | URL |
|---|---|---|
| `master` | Produção | `http://IP` |
| `staging` | Homologação | `http://IP:8080` |
| `develop` | Integração | — |
| `feature/*` | Funcionalidades | — |

Fluxo:

```text
feature/* → develop → staging → master
```

- Push em `staging` dispara **Deploy Staging** após os testes.
- Push em `master` dispara **Deploy Produção** após os testes.
- Cada deploy faz `git fetch/reset`, `docker compose up -d --build`, health check e (no staging) smoke test.

Passo a passo da AWS em [docs/DEPLOY_AWS.md](docs/DEPLOY_AWS.md).

## Monitoramento

- **Zabbix** (`:8081`): monitora a VM via agente e as APIs de produção/staging via HTTP. Trigger de prioridade alta quando o health check falha ou fica sem dados.
- **Grafana** (`:3000`): dashboards provisionados de contêineres (CPU, memória, rede, disco) e do host (CPU, memória, disco, rede, load, I/O).
- **Prometheus**: coleta cAdvisor, Node Exporter e o **Docker Exporter** próprio (`infra/container-exporter`), que expõe CPU, memória, rede e disco por container com nomes legíveis.

Guia e comandos de demonstração em [docs/MONITORAMENTO.md](docs/MONITORAMENTO.md).

## Estrutura

```text
.
├── backend/                 API Express, schema, seed e testes
├── frontend/                React/Vite, Nginx e Dockerfile
├── deploy/                  Compose da aplicação (prod/staging/local)
├── infra/                   Compose do Postgres, Zabbix, Grafana, Prometheus e exporter
├── scripts/                 Setup da VM, bootstrap do Zabbix, smoke test e seed de demonstração
├── postman/                 Collection, environments e JSON de exemplo
├── docs/                    Arquitetura, AWS, monitoramento, Postman, roteiro e screenshots
├── apresentacao/            Apresentação HTML (abrir no navegador)
├── guia-aws/                Passo a passo HTML para o deploy na AWS
└── .github/workflows/       CI, deploy staging e deploy produção
```

## Checklist do trabalho

O mapa completo dos requisitos com evidências está em [docs/CHECKLIST.md](docs/CHECKLIST.md). Resumo:

- ✅ GET/POST + arquivos JSON
- ✅ Front-end e back-end
- ✅ PostgreSQL com criação e alteração de dados
- ✅ Docker para aplicação, banco e monitoramento
- ✅ 3+ branches no GitHub
- ✅ Deploy automático de staging e master na AWS
- ✅ Zabbix via Docker + monitoramento real
- ✅ Grafana com gráficos de contêineres e host
- ✅ Postman com testes (documentação pública pendente de publicação)

## Apresentação

Abra [`apresentacao/index.html`](apresentacao/index.html) no navegador. Use as setas do teclado para navegar, `N` para exibir as notas do apresentador e `F` para tela cheia. O roteiro falado também está em [docs/APRESENTACAO.md](docs/APRESENTACAO.md).

O passo a passo completo para colocar a aplicação na AWS está em [`guia-aws/index.html`](guia-aws/index.html), com checklist interativo, comandos copiáveis e troubleshooting. Para o roteiro de retomada, veja [`COMECE_AQUI.md`](COMECE_AQUI.md). O review final com evidências está em [`docs/REVIEW_FINAL.md`](docs/REVIEW_FINAL.md).

## Equipe

Trabalho final de DevOps — 2026. Equipe de 5 integrantes.

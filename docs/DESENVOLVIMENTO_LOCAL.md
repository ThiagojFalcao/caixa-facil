# Desenvolvimento local (opcional)

Este documento é para rodar o projeto na sua máquina. **Para a avaliação, use as URLs de produção no [README](../README.md):** `http://77.112.137.230`.

## Pré-requisitos

- Docker Desktop com Docker Compose
- Node.js 22
- Git
- Python 3 (para o bootstrap do Zabbix e checagens)

## 1. Configurar os arquivos de ambiente

```powershell
Copy-Item infra/.env.example infra/.env
Copy-Item deploy/.env.local.example deploy/.env
```

Edite os dois arquivos e use a mesma senha em `POSTGRES_PASSWORD` (infra) e `DB_PASSWORD` (deploy). Se a porta 5432 estiver ocupada, troque `POSTGRES_PORT` em `infra/.env` (ex.: 5433).

## 2. Subir banco e monitoramento

```powershell
docker compose -f infra/docker-compose.yml --env-file infra/.env up -d --build
```

Acesse:

- Aplicação local: <http://localhost:8088>
- Zabbix local: <http://localhost:8081> (Admin / zabbix)
- Grafana local: porta definida em `GRAFANA_PORT` (padrão 3000)

## 3. Subir a aplicação

```powershell
docker compose -f deploy/docker-compose.app.yml --env-file deploy/.env up -d --build
```

## 4. Configurar o Zabbix local

```powershell
python scripts/zabbix-bootstrap.py --local
python scripts/zabbix-check.py
```

## 5. Popular os dados de demonstração

```powershell
$env:BASE_URL = "http://localhost:8088"
node scripts/seed-demo.mjs
```

Para limpar:

```powershell
Get-Content -Raw scripts/reset-demo.sql |
  docker exec -i caixa-postgres psql -U postgres -d caixa_prod
```

## 6. Rodar testes

Back-end (PostgreSQL local em execução):

```powershell
cd backend
npm ci
$env:TEST_DB_HOST = "127.0.0.1"
$env:TEST_DB_PORT = "5432"
$env:TEST_DB_NAME = "caixa_test"
$env:TEST_DB_USER = "postgres"
$env:TEST_DB_PASSWORD = "SUA_SENHA"
npm test
```

Front-end:

```powershell
cd frontend
npm ci
npm run build
```

Smoke test:

```powershell
$env:BASE_URL = "http://localhost:8088"
node scripts/smoke-test.mjs
```

## 7. Postman local

```powershell
npx newman run postman/CaixaFacil.postman_collection.json `
  -e postman/CaixaFacil-Local.postman_environment.json `
  --working-dir .
```

No Postman, importe `postman/CaixaFacil.postman_collection.json` e `postman/CaixaFacil-Local.postman_environment.json`. Para o teste de importação, selecione `postman/produtos-exemplo.json` no campo `file`.

# Monitoramento — Zabbix + Grafana

## Endereços e credenciais

| Serviço | URL | Usuário | Senha |
|---|---|---|---|
| Zabbix | `http://77.112.137.230:8081` | `Admin` | `zabbix` (padrão; altere em produção) |
| Grafana | `http://77.112.137.230:3000` | `admin` | gerada em `/opt/caixa/ACESSOS.txt` |

No ambiente local, use `http://localhost:8081` e a porta definida em `GRAFANA_PORT` (padrão `3000`). As senhas locais estão em `infra/.env`.

## Zabbix

### O que é monitorado

O script `scripts/zabbix-bootstrap.py` cria automaticamente:

- Grupo **Caixa Fácil**.
- Host **Caixa Fácil — Produção** (`caixa-prod`): item HTTP agent `web.health.body` em `http://host.docker.internal:80/api/health`, a cada 30 s.
- Host **Caixa Fácil — Staging** (`caixa-staging`): mesmo item apontando para `http://host.docker.internal:8080/api/health`.
- Host **Caixa Fácil — VM** (`caixa-vm`): agente Zabbix 2 na porta 10050, template **Linux by Zabbix agent** (CPU, memória, disco, rede, processos).
- Trigger de prioridade **Alta**: `API de produção indisponível` / `API de staging indisponível`.
  - Dispara se o corpo do health check não contiver `"status":"ok"` ou se não houver dados por 3 minutos.
  - Recupera automaticamente quando o health volta a responder `ok`.

O item usa `retrieve_mode = Body` e `status_codes = 200,503`; um 503 do health (banco fora) também é capturado.

### Como validar

Pela interface: **Monitoring → Hosts** e **Monitoring → Latest data**.

Pela API:

```bash
ZBX_URL=http://77.112.137.230:8081 python3 scripts/zabbix-check.py
```

Saída esperada (resumo):

```text
HOSTS MONITORADOS
- Caixa Fácil — Produção (caixa-prod) status=0
- Caixa Fácil — Staging (caixa-staging) status=0
- Caixa Fácil — VM (caixa-vm) status=0

ITENS DE HEALTH CHECK
- caixa-prod: valor='{"status":"ok","db":"ok",...}' estado=0
- caixa-staging: valor='{"status":"ok","db":"ok",...}' estado=0

TRIGGERS DO PROJETO
- [OK] API de produção indisponível (caixa-prod) prioridade=4
- [OK] API de staging indisponível (caixa-staging) prioridade=4
```

### Demonstração de falha (opcional, no staging)

Na VM:

```bash
docker stop staging-api
```

Em até ~1 minuto o item fica sem dados e o trigger `API de staging indisponível` muda para **PROBLEMA** no Zabbix. Para restaurar:

```bash
docker start staging-api
```

> Não pare `prod-api` durante a apresentação. Use o staging para a demonstração de falha.

### Recriar a configuração

```bash
ZBX_URL=http://localhost:8081 python3 scripts/zabbix-bootstrap.py \
  --prod-host prod-web --staging-host staging-web --vm-host host.docker.internal
```

O script é idempotente: atualiza item e trigger se já existirem.

## Grafana

### Provisionamento

- Datasource **Prometheus** (`http://prometheus:9090`) criado em `infra/grafana/provisioning/datasources/prometheus.yml`.
- Dashboards carregados de `infra/grafana/dashboards/`:
  - **Caixa Fácil — Contêineres**: contêineres ativos, memória total, tráfego, CPU/memória/rede/disco por container.
  - **Caixa Fácil — Host**: CPU, memória, disco, uptime, load average e I/O.
- O dashboard inicial é o de contêineres (`GF_DASHBOARDS_DEFAULT_HOME_DASHBOARD_PATH`).

### Docker Exporter próprio

O cAdvisor não expõe nomes de containers no Docker Desktop; para garantir um dashboard legível em qualquer host, o projeto inclui `infra/container-exporter`. Ele consulta a Docker Engine API via `/var/run/docker.sock` e publica métricas com os labels `name`, `id` e `image`:

```promql
caixa_containers_total
caixa_container_cpu_percent{name="prod-api"}
caixa_container_memory_bytes{name="local-api"}
caixa_container_network_receive_bytes_total{name="local-web"}
caixa_container_block_read_bytes_total{name="caixa-postgres"}
```

O Prometheus coleta o exporter no job `container-exporter:9101`. O dashboard filtra os containers do projeto (`caixa-*`, `local-*`, `prod-*`, `staging-*`), então não mistura outros containers do host.

### Queries úteis

```promql
# CPU por container (%)
caixa_container_cpu_percent{name=~"caixa-.*|local-.*|prod-.*|staging-.*"}

# Memória por container
caixa_container_memory_bytes{name=~"caixa-.*|local-.*|prod-.*|staging-.*"}

# Containers do projeto em execução
count(caixa_container_info{name=~"caixa-.*|local-.*|prod-.*|staging-.*"})

# CPU do host (%)
100 - (avg(rate(node_cpu_seconds_total{mode="idle"}[5m])) * 100)

# Memória do host (%)
(1 - (node_memory_MemAvailable_bytes / node_memory_MemTotal_bytes)) * 100
```

### Verificar targets do Prometheus

```bash
docker exec caixa-prometheus wget -qO- http://localhost:9090/api/v1/targets
```

Os jobs `prometheus`, `cadvisor`, `container-exporter` e `node-exporter` devem estar `"health":"up"`.

## Divisão de papéis

- **Zabbix**: disponibilidade e saúde do serviço/VM, triggers e alertas.
- **Grafana**: visualização temporal, comparação entre containers, capacidade e tendências.
- **Prometheus**: coleta e armazenamento das métricas usadas pelo Grafana.
- **Docker Exporter**: métricas de containers via Docker API, com nomes legíveis.
- **cAdvisor**: métricas brutas de containers (stack padrão).
- **Node Exporter**: métricas do sistema operacional.

## Comandos de diagnóstico

```bash
docker stats --no-stream
docker compose -f /opt/caixa/infra/docker-compose.yml ps
docker logs caixa-zabbix-server --tail=100
docker logs caixa-grafana --tail=100
docker logs caixa-prometheus --tail=100
free -h
df -h
```

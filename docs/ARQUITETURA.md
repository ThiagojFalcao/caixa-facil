# Arquitetura — Caixa Fácil

## Visão geral

O Caixa Fácil é uma aplicação de controle de caixa para pequenos negócios. A arquitetura foi desenhada para ser **barata, reproduzível e fácil de demonstrar**: uma única VM na AWS executa todas as stacks com Docker Compose, mas produção, homologação e monitoramento ficam isolados por redes, bancos e portas.

```mermaid
flowchart TB
    subgraph Internet
        U[Usuário / Postman / Navegador]
    end

    subgraph EC2["EC2 t3.small — Ubuntu 24.04"]
        subgraph Prod["Stack produção"]
            PW[prod-web :80<br/>Nginx + React]
            PA[prod-api :3000<br/>Node/Express]
        end
        subgraph Staging["Stack staging"]
            SW[staging-web :8080<br/>Nginx + React]
            SA[staging-api :3000<br/>Node/Express]
        end
        subgraph Infra["Stack infraestrutura"]
            PG[(PostgreSQL 16)]
            ZS[Zabbix Server]
            ZW[Zabbix Web :8081]
            PR[Prometheus]
            CA[cAdvisor]
            NE[Node Exporter]
            GF[Grafana :3000]
        end
    end

    U --> PW
    U --> SW
    U --> ZW
    U --> GF
    PW --> PA
    SW --> SA
    PA --> PG
    SA --> PG
    PA --> ZS
    SA --> ZS
    ZS --> ZW
    PR --> CA
    PR --> NE
    GF --> PR
```

## Componentes

| Componente | Imagem / tecnologia | Porta pública | Função |
|---|---|---|---|
| `prod-web` | Nginx 1.27 + React 18 | 80 | Interface de produção e proxy `/api` |
| `prod-api` | Node.js 22 + Express | interna 3000 | API de produção |
| `staging-web` | Nginx 1.27 + React 18 | 8080 | Interface de homologação |
| `staging-api` | Node.js 22 + Express | interna 3000 | API de homologação |
| `caixa-postgres` | PostgreSQL 16 | somente `127.0.0.1:5432` | Bancos `caixa_prod`, `caixa_staging`, `caixa_test` e `zabbix` |
| `caixa-zabbix-server` | Zabbix 7.0 | interna 10051 | Coleta e avaliação de triggers |
| `caixa-zabbix-web` | Zabbix Web/Nginx | 8081 | Interface do Zabbix |
| `caixa-prometheus` | Prometheus 2.55 | interna 9090 | Coleta de métricas |
| `caixa-container-exporter` | Node.js 22 (exporter próprio) | interna 9101 | Métricas de CPU/RAM/rede/disco por container via Docker API |
| `caixa-cadvisor` | cAdvisor 0.49 | interna 8080 | Métricas brutas de containers (stack padrão) |
| `caixa-node-exporter` | Node Exporter 1.8 | interna 9100 | Métricas do host |
| `caixa-grafana` | Grafana 11.4 | 3000 | Dashboards provisionados |
| Agente Zabbix | `zabbix-agent2` nativo | interna 10050 | Métricas da VM (CPU, RAM, disco, rede) |

## Redes e volumes

- **`caixa_net`**: rede Docker externa compartilhada por todas as stacks. Permite que o Zabbix alcance `prod-web` e `staging-web` pelo nome do container.
- Cada stack de aplicação tem também uma rede `default` isolada entre `web` e `api`; o Nginx resolve `api` nessa rede.
- **Volumes**: `postgres_data`, `prometheus_data` e `grafana_data` persistem dados entre recriações de containers.
- O PostgreSQL só escuta em `127.0.0.1` no host; o Security Group não libera a porta 5432.
- Os arquivos `.env` ficam fora do Git e são gerados no servidor por `scripts/setup-server.sh`.

## Fluxo de uma requisição

1. O navegador acessa `http://IP/` e recebe o bundle React servido pelo Nginx.
2. O front chama `/api/...` na mesma origem.
3. O Nginx faz proxy para `http://api:3000` preservando o caminho.
4. A API valida o JSON com Zod, executa a regra de negócio e acessa o PostgreSQL via pool `pg`.
5. Operações de venda e fechamento usam transação e `SELECT ... FOR UPDATE` para evitar concorrência.
6. A resposta JSON volta ao front, que atualiza o estado e exibe o resultado.

## Modelo de dados

```mermaid
erDiagram
    PRODUTOS {
        int id PK
        text nome UK
        numeric preco
        boolean ativo
        timestamptz criado_em
    }
    SESSOES_CAIXA {
        int id PK
        text status
        numeric valor_abertura
        timestamptz aberta_em
        timestamptz fechada_em
        numeric valor_informado
        numeric dinheiro_esperado
        numeric diferenca
        jsonb totais
        text observacao
    }
    VENDAS {
        int id PK
        int sessao_id FK
        text forma_pagamento
        numeric total
        timestamptz criado_em
    }
    VENDA_ITENS {
        int id PK
        int venda_id FK
        int produto_id FK
        text nome_produto
        numeric preco_unitario
        int quantidade
        numeric subtotal
    }
    MOVIMENTOS_CAIXA {
        int id PK
        int sessao_id FK
        text tipo
        numeric valor
        text descricao
        timestamptz criado_em
    }

    SESSOES_CAIXA ||--o{ VENDAS : possui
    VENDAS ||--|{ VENDA_ITENS : contem
    PRODUTOS ||--o{ VENDA_ITENS : referencia
    SESSOES_CAIXA ||--o{ MOVIMENTOS_CAIXA : possui
```

Decisões do modelo:

- **Centavos na regra de negócio**: os cálculos de fechamento são feitos em centavos inteiros (`backend/src/services/fechamento.js`) para eliminar erro de ponto flutuante; o banco usa `NUMERIC(10,2)`.
- **Snapshot do item**: `venda_itens` guarda nome e preço no momento da venda, então mudanças futuras no catálogo não alteram o histórico.
- **Índice único parcial**: garante no máximo uma sessão aberta por banco (`sessoes_caixa_uma_aberta`).
- **`totais` em JSONB**: o fechamento armazena o resumo consolidado, permitindo exportar o histórico sem recalcular.
- **Fuso horário**: consultas de vendas/relatório usam `America/Sao_Paulo` independentemente do fuso do servidor.

## Regra de fechamento

```text
dinheiro_esperado = fundo_de_troco
                  + vendas em dinheiro
                  + suprimentos
                  - sangrias

diferença = dinheiro_contado - dinheiro_esperado
```

Totais por forma de pagamento são calculados no servidor, nunca no front. O fechamento grava um snapshot do resumo e retorna a diferença.

## Decisões de arquitetura

| Decisão | Alternativa descartada | Motivo |
|---|---|---|
| Uma VM com duas stacks | Duas VMs (prod + staging) | Mesmo resultado acadêmico, metade do custo e do setup |
| PostgreSQL único com vários bancos | Um Postgres por stack | Economiza ~200 MB de RAM e simplifica backup |
| Build na VM | Push de imagens no GHCR | Menos peças móveis; o build de 2 min é aceitável |
| Nginx proxy no front | API em subdomínio/CORS | Elimina CORS e simplifica a configuração |
| Zabbix server/web em Docker + agente nativo | Tudo em Docker | O agente nativo entrega métricas reais do host sem hacks de `/proc` |
| Zabbix + Grafana | Só Grafana ou só Zabbix | Atende literalmente os dois requisitos e mostra papéis complementares |
| Docker Exporter próprio | Depender só do cAdvisor | O cAdvisor não expõe nomes de containers no Docker Desktop; o exporter via Docker API funciona em qualquer host |
| Dashboards provisionados | Criados manualmente | Reprodutibilidade: sobem junto com o Grafana |

## Segurança

- Security Group: 22 restrito ao IP do apresentador; 80, 8080, 8081 e 3000 abertos para a demonstração.
- PostgreSQL não exposto à internet.
- `.env` fora do Git; senhas geradas com `openssl rand`.
- SSH somente por chave.
- Containers da aplicação com `no-new-privileges`.
- Limites de memória por serviço e swap de 2 GB na VM.
- Sem autenticação de usuários: fora do escopo acadêmico, documentado como evolução.

## Limitações e evoluções

- Sem login/perfis de operador.
- Sem emissão fiscal ou integração com maquininha.
- Deploy recria os containers da aplicação; não há zero-downtime.
- Para produção real: ALB, RDS gerenciado, Secrets Manager, backups automatizados, HTTPS com ACM e múltiplas AZs.

# Caixa Fácil — Especificação de Projeto DevOps

**Data:** 2026-12-07
**Entrega:** apresentação em 08/12/2026 + documentação no Teams
**Equipe:** 5 integrantes
**Repositório:** GitHub `ThiagojFalcao/caixa-facil`

## 1. Objetivo

Aplicação web de controle de caixa e fechamento diário para pequenos negócios, demonstrando
todo o ciclo DevOps: código versionado com branches, build Docker, deploy automatizado em
nuvem AWS, monitoramento com Zabbix/Grafana e testes/documentação de API com Postman.

## 2. Mapa dos requisitos

| Requisito do professor | Como o projeto atende |
|---|---|
| Aplicação com GET e POST e transferência de arquivos JSON | API REST com GET/POST; importação de catálogo via upload `.json` e exportação de produtos/fechamentos via download `.json` |
| Back-end e front-end | API Node.js/Express + SPA React/Vite |
| Armazenar e alterar dados em banco | PostgreSQL 16; tabelas de produtos, sessões de caixa, vendas, itens e movimentos |
| Docker para todas as partes | Dockerfiles multi-stage + Docker Compose para app, banco, Zabbix, Grafana, Prometheus, cAdvisor e Node Exporter |
| Git com mínimo de 3 branches no GitHub | `master`, `staging`, `develop` + branches `feature/*`; repositório público no GitHub |
| Máquina de produção na AWS | EC2 Ubuntu 24.04 (t3.small) com Elastic IP |
| Push em Staging/Master atualiza a aplicação na AWS | GitHub Actions com SSH: `staging` → porta 8080; `master` → porta 80 |
| Zabbix via Docker | `zabbix-server-pgsql`, `zabbix-web-nginx-pgsql` e `zabbix-agent2` no Compose |
| Grafana para gráficos e contêineres | Grafana + Prometheus + cAdvisor + Node Exporter com dashboards provisionados |
| Postman para testes e documentação | Collection com testes automáticos, environment e guia de publicação |

## 3. Escopo funcional

### Incluído
- Abrir caixa com valor inicial.
- Registrar venda com itens, quantidades e forma de pagamento (dinheiro, Pix, débito, crédito).
- Registrar sangria e suprimento.
- Fechar caixa informando o dinheiro contado; calcular dinheiro esperado, diferença e totais por forma de pagamento.
- Histórico de fechamentos com exportação individual em JSON.
- Cadastro e listagem de produtos.
- Importação de produtos por arquivo JSON e exportação do catálogo.
- Relatório do dia com totais, quantidade de vendas e produtos mais vendidos.
- Health check para monitoramento.
- Interface responsiva em português.

### Fora de escopo
- Autenticação de usuários e multiusuário.
- Emissão fiscal, integração com maquininha/TEF e controle de estoque.
- Aplicativo mobile nativo.
- Multi-loja.

## 4. Arquitetura

```
Internet
├─ :80    → prod-web (React/Nginx) ─→ prod-api (Node) ─┐
├─ :8080  → staging-web             → staging-api      ├─→ PostgreSQL
├─ :8081  → Zabbix Web → Zabbix Server → Agent          │   (caixa_prod,
└─ :3000  → Grafana → Prometheus → cAdvisor/Node Exp.  ┘    caixa_staging, zabbix)
```

Uma instância EC2 `t3.small` (2 vCPU, 2 GB, 20 GB gp3), Ubuntu 24.04 LTS, Elastic IP,
Docker Engine + Compose. A stack de infraestrutura (`postgres`, Zabbix, Grafana, Prometheus,
cAdvisor, Node Exporter) roda uma vez; as stacks `prod` e `staging` são compostas por
`web` + `api`, cada uma com seu banco e sua porta. Todas compartilham a rede Docker externa
`caixa_net`.

### Decisões
- **Duas aplicações no mesmo host** para demonstrar staging e produção sem dobrar custo.
- **PostgreSQL único com três bancos** para economizar memória.
- **Banco acessível apenas na rede Docker** (sem porta pública).
- **Nginx no front** faz proxy de `/api` para o back-end, eliminando CORS.
- **Build das imagens na VM** via `docker compose up -d --build`, mantendo o fluxo simples e auditável.

## 5. Modelo de dados

- `produtos`: id, nome (único case-insensitive), preco, ativo, criado_em.
- `sessoes_caixa`: id, status (`aberta`/`fechada`), valor_abertura, aberta_em, fechada_em,
  valor_informado, dinheiro_esperado, diferenca, totais (JSONB), observacao.
- `vendas`: id, sessao_id, forma_pagamento, total, criado_em.
- `venda_itens`: id, venda_id, produto_id, nome_produto, preco_unitario, quantidade, subtotal.
- `movimentos_caixa`: id, sessao_id, tipo (`sangria`/`suprimento`), valor, descricao, criado_em.

Índice único parcial garante no máximo uma sessão aberta.
Valores monetários em `NUMERIC(10,2)`, arredondados a duas casas.

## 6. API REST

Base: `/api`

| Método | Rota | Descrição |
|---|---|---|
| GET | `/health` | Status da API + banco + versão/ambiente |
| GET | `/produtos` | Lista produtos ativos |
| POST | `/produtos` | Cria produto |
| GET | `/produtos/export` | Download do catálogo em JSON |
| POST | `/produtos/import` | Upload multipart de arquivo JSON |
| GET | `/caixa/atual` | Sessão aberta + resumo |
| POST | `/caixa/abrir` | Abre caixa |
| POST | `/caixa/movimentos` | Sangria ou suprimento |
| POST | `/caixa/fechar` | Fecha caixa e calcula diferença |
| GET | `/vendas?data=YYYY-MM-DD` | Vendas do dia |
| POST | `/vendas` | Registra venda |
| GET | `/fechamentos` | Histórico de fechamentos |
| GET | `/fechamentos/:id` | Detalhe do fechamento |
| GET | `/fechamentos/:id/export` | Download do fechamento em JSON |
| GET | `/relatorio/dia?data=YYYY-MM-DD` | Totais e destaques do dia |

Erros padronizados em `{ "erro": "...", "detalhes": [...] }`.

## 7. Front-end

SPA React com abas:
- **Caixa:** status, abrir/fechar, sangria/suprimento, resumo por forma de pagamento.
- **Nova venda:** catálogo, carrinho, forma de pagamento e finalização.
- **Produtos:** cadastro, lista, importar/exportar JSON.
- **Histórico:** fechamentos, detalhes e exportação.
- **Relatório do dia:** totais e produtos mais vendidos.

Identidade visual própria ("Caixa Fácil"), responsiva, com estados de carregamento, vazio e erro.

## 8. Git e CI/CD

- `master`: produção (porta 80).
- `staging`: homologação (porta 8080).
- `develop`: integração.
- `feature/*`: funcionalidades, integradas em `develop` e promovidas para `staging` e `master`.

GitHub Actions:
- **CI:** instala dependências, roda testes do back-end, builda o front-end e valida as imagens Docker.
- **Deploy Staging:** push em `staging` → SSH na VM → `git reset --hard origin/staging` → `docker compose up -d --build`.
- **Deploy Produção:** push em `master` → SSH na VM → `git reset --hard origin/master` → `docker compose up -d --build`.
- Segredos: `AWS_HOST`, `AWS_USER`, `AWS_SSH_KEY`.
- Health check pós-deploy e versão (`APP_VERSION` = SHA curto) expostos em `/api/health`.

## 9. Monitoramento

- **Zabbix:** host da VM, disponibilidade HTTP de produção e staging, e contêineres via agent 2 + Docker socket. Template de trigger para API indisponível.
- **Grafana:** dashboards provisionados de contêineres (CPU, memória, rede, disco) e host (CPU, memória, disco, rede), usando Prometheus + cAdvisor + Node Exporter + Docker Exporter próprio.
- **Prometheus:** coleta cAdvisor e Node Exporter.
- Portas: Zabbix 8081, Grafana 3000.

## 10. Postman

- Collection v2.1 com pastas por domínio, variáveis `baseUrl`, `produtoId`, `sessaoId`.
- Testes: status code, content-type, campos obrigatórios, tempo de resposta e regras de negócio.
- Environment `Caixa Fácil — Local` e `Caixa Fácil — AWS`.
- Arquivo de exemplo para importação.
- Guia de publicação da documentação.

## 11. Segurança e limitações

- Security Group: 22 restrito ao IP do apresentador; 80, 8080, 8081 e 3000 abertos.
- Senhas em `.env` fora do Git; exemplos em `.env.example`.
- SSH por chave; sem senha.
- PostgreSQL sem exposição pública.
- Sem autenticação de usuários (fora do escopo acadêmico).
- Instância deve ser parada após a apresentação para evitar cobrança.

## 12. Critérios de aceite

1. `docker compose up` local sobe app + banco; GET/POST funcionam.
2. Fluxo completo: abrir caixa → venda → sangria/suprimento → fechar caixa → histórico → exportar JSON.
3. Importação de produtos via arquivo `.json` funciona e aparece na lista.
4. Testes do back-end passam; build do front passa.
5. Três branches no GitHub e workflows verdes.
6. Push em `staging` atualiza a porta 8080; push em `master` atualiza a porta 80.
7. Zabbix mostra host/API/contêineres; Grafana mostra gráficos.
8. Collection Postman executa e documenta a API.
9. README e documentos de apoio completos.
10. Demonstração ensaiada cabe em 8 minutos, com plano B.

## 13. Riscos

| Risco | Mitigação |
|---|---|
| Conta AWS ainda não criada | Criar em paralelo; script de bootstrap idempotente; validar tudo localmente antes |
| RAM de 2 GB | Swap 2 GB, limites de memória e stack enxuta |
| Tempo até 23:59 | Priorizar MVP funcional; monitoramento e docs em paralelo; sem features fora do escopo |
| Queda de internet na apresentação | Screenshots, vídeo curto e execução local como plano B |
| Credenciais expostas | `.env` no `.gitignore`; GitHub Secrets; senhas geradas no servidor |

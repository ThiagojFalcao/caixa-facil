# Review final — Caixa Fácil

**Data:** 07/12/2026
**Ambiente validado:** AWS (`us-east-2`) + GitHub Actions + Postman/Newman
**Produção:** <http://77.112.137.230>
**Staging:** <http://77.112.137.230:8080>
**Repositório:** <https://github.com/ThiagojFalcao/caixa-facil>

## Veredito

O projeto está **no ar e validado de ponta a ponta na AWS**. Produção, staging, PostgreSQL, Zabbix, Grafana, pipelines de deploy e collection do Postman estão funcionando. A execução do Postman está compartilhada; faltam apenas subir o material no Teams e parar a instância após a apresentação.

## Evidências de validação

| Verificação | Resultado | Evidência |
|---|---|---|
| Produção | **200 OK**, `ambiente=production` | `http://77.112.137.230/api/health` |
| Staging | **200 OK**, `ambiente=staging` | `http://77.112.137.230:8080/api/health` |
| Deploy Staging | **sucesso** com SSH, compose, health e smoke test | GitHub Actions |
| Deploy Produção | **sucesso** com SSH, compose e health | GitHub Actions |
| Testes do back-end | **7/7 passando** | `backend/test/`; `npm test` |
| Build do front-end | **sucesso** | `npm run build` |
| Postman local | **17 requests, 38 assertions, 0 falhas** | `postman/` |
| Postman AWS staging | **17 requests, 38 assertions, 0 falhas** | Newman contra `:8080` |
| Zabbix | **3 hosts**, health OK, `agent.ping=1` | `zabbix-check.py` |
| Grafana | dashboards provisionados e saudáveis | API Grafana |
| Banco | healthy; dados persistidos | `caixa-postgres` |
| Segredos no Git | nenhum encontrado | `git ls-files`, `git grep` |
| GitHub | 3 branches + CI/deploy verdes | Actions |

## Requisitos do professor

| Requisito | Status | Observação |
|---|---|---|
| GET/POST + arquivos JSON | ✅ | Importação multipart e exportação com `Content-Disposition` |
| Front-end + back-end | ✅ | React/Vite + Node/Express |
| Banco de dados | ✅ | PostgreSQL 16, schema idempotente, transações |
| Docker | ✅ | App, banco, Zabbix, Grafana, Prometheus e exporter |
| 3+ branches no GitHub | ✅ | `master`, `staging`, `develop` |
| Repositório atualizado | ✅ | Pushes reais + merges |
| Máquina de produção na AWS | ✅ | EC2 `t3.small` + Elastic IP em us-east-2 |
| Staging/Master atualizam a AWS | ✅ | Workflows executados com sucesso |
| Zabbix via Docker | ✅ | Server/web em Compose; agente nativo |
| Zabbix monitorando | ✅ | 2 health checks + agente + triggers |
| Grafana com containers | ✅ | Dashboards provisionados + Docker Exporter |
| Postman testes | ✅ | Collection reexecutável |
| Postman documentação | ✅ | Collection + [execução compartilhada](https://thiagojfalcao-930933.postman.co/workspace/Thiago's-Workspace~52e17343-d3b3-49ba-80ed-2a25b39fb59c/run/60762538-57eea55c-71c3-4aa6-bac8-b68e312890f5?action=share&creator=60762538&active-environment=60762538-0c4c90a2-aff0-46dd-8c57-3cfdd1af6ae4) |
| Apresentação + Teams | ⏳ | Slides prontos; subir no Teams |

## Dados de demonstração

A produção está populada com:

- 2 turnos fechados: um sem diferença e outro com falta de R$ 2,00.
- Caixa aberto com 5 vendas, R$ 99,50 em vendas.
- Sangria de R$ 30,00 e suprimento de R$ 20,00.
- Dinheiro esperado: **R$ 164,50**.

Script: `scripts/seed-demo.mjs` · reset: `scripts/reset-demo.sql`.

## Riscos e mitigações

| Risco | Mitigação |
|---|---|
| SSH do GitHub bloqueado | Regra SSH temporária liberada; remover após a apresentação |
| Instância ficar ligada | Parar em EC2 → Instance state → Stop |
| Falta de dados na demo | Produção já populada; reset/seed disponíveis |
| Internet falhar na sala | Screenshots, stack local e prints dos workflows |
| Postman não publicado | Execução compartilhada no link do README; Docs Site opcional |
| Custo inesperado | Budget de US$ 5 + instância parada após a apresentação |

## O que falta para fechar 100%

1. Subir `apresentacao/index.html`, o PDF e o link do repositório no Teams.
2. Parar a instância após a apresentação.
3. Opcional: publicar o Docs Site do Postman (o run já está compartilhado).
4. Opcional: remover a regra SSH `0.0.0.0/0` e restringir ao seu IP.

Tudo isso está detalhado em `guia-aws/index.html`.

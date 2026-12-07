# Review final — Caixa Fácil

**Data:** 07/12/2026
**Ambiente validado:** local (Docker Desktop) + GitHub Actions
**Repositório:** <https://github.com/ThiagojFalcao/caixa-facil>

## Veredito

O projeto está **pronto para a apresentação e para o deploy na AWS**. Toda a aplicação, banco, containers, CI/CD, monitoramento, testes e documentação foram implementados e validados localmente. A única etapa não executada é a criação da instância EC2 e o deploy real na sua conta AWS, porque isso exige o seu login/credenciais. O passo a passo está em `guia-aws/index.html`.

## Evidências de validação

| Verificação | Resultado | Evidência |
|---|---|---|
| Testes do back-end | **7/7 passando** | `backend/test/`; `npm test` |
| Build do front-end | **sucesso** | `npm run build` |
| Smoke test ponta a ponta | **17/17 verificações** | `scripts/smoke-test.mjs` |
| Postman/Newman | **17 requests, 38 assertions, 0 falhas** | `postman/CaixaFacil.postman_collection.json` |
| Containers locais | **10 saudáveis** | `docker ps` |
| Postgres | healthy; dados persistidos | `caixa-postgres` |
| Zabbix | host + item + trigger OK | `zabbix-check.py` |
| Prometheus | **4/4 targets up** | `caixa-prometheus` |
| Grafana | dashboards provisionados com dados | `caixa-containers`, `caixa-host` |
| Docker Compose | configuração válida | `docker compose config --quiet` |
| Python/Bash | sintaxe válida | `py_compile`, `bash -n` |
| Segredos no Git | nenhum encontrado | `git ls-files`, `git grep` |
| GitHub | 3 branches + workflows verdes | Actions |

## Requisitos do professor

| Requisito | Status | Observação |
|---|---|---|
| GET/POST + arquivos JSON | ✅ | Importação multipart e exportação com `Content-Disposition` |
| Front-end + back-end | ✅ | React/Vite + Node/Express |
| Banco de dados | ✅ | PostgreSQL 16, schema idempotente, transações |
| Docker | ✅ | App, banco, Zabbix, Grafana, Prometheus e exporter |
| 3+ branches no GitHub | ✅ | `master`, `staging`, `develop` |
| Repositório atualizado | ✅ | Pushes reais + merges |
| Máquina na AWS | ⏳ | Guia HTML pronto; executar com sua conta |
| Staging/Master atualizam a AWS | ✅ (pipeline) / ⏳ (execução) | Workflows prontos; falta configurar secrets e rodar |
| Zabbix via Docker | ✅ | Server/web em Compose; agente nativo |
| Zabbix monitorando | ✅ | Health HTTP + trigger de indisponibilidade |
| Grafana com containers | ✅ | Dashboards provisionados + Docker Exporter |
| Postman testes | ✅ | Collection reexecutável |
| Postman documentação | ⏳ | Publicar a collection (passo 12 do guia) |
| Apresentação + Teams | ⏳ | Slides prontos; subir no Teams |

## Dados de demonstração

O banco local está populado com:

- 2 turnos fechados: um sem diferença e outro com falta de R$ 2,00.
- Caixa aberto com 5 vendas, R$ 99,50 em vendas.
- Sangria de R$ 30,00 e suprimento de R$ 20,00.
- Dinheiro esperado: **R$ 164,50**.

Script: `scripts/seed-demo.mjs` · reset: `scripts/reset-demo.sql`.

## Riscos e mitigações

| Risco | Mitigação |
|---|---|
| Esquecer de configurar secrets | Workflow avisa e ignora o deploy; guia passo 7 |
| `.pem` com CRLF quebrar o SSH | Comando do guia remove `\r` |
| Security Group incompleto | Tabela de portas no guia |
| Instância ficar ligada | Seção de custos e stop após a apresentação |
| Falta de dados na demo | Seed script + dados já populados localmente |
| Internet falhar na sala | Screenshots, stack local e prints dos workflows |
| Postman não publicado | Guia passo 12 com o caminho exato |

## O que falta para fechar 100%

1. Criar EC2 t3.small + Elastic IP + Security Group.
2. Rodar `scripts/setup-server.sh` na VM.
3. Configurar `AWS_HOST`, `AWS_USER`, `AWS_SSH_KEY`.
4. Fazer push em `staging` e `master` para validar o deploy.
5. Rodar `node scripts/seed-demo.mjs` apontando para a produção.
6. Publicar a documentação do Postman.
7. Subir o material no Teams.
8. Parar a instância depois da apresentação.

Tudo isso está detalhado, com comandos copiáveis, em `guia-aws/index.html`.

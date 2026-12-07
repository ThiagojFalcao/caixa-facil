# Plano de Implementação — Caixa Fácil

**Spec:** `docs/superpowers/specs/2026-12-07-caixa-facil-design.md`

## Fase 0 — Fundação (30 min)
- [ ] `.gitignore`, `.dockerignore`, `.editorconfig`, README inicial.
- [ ] Estrutura de pastas `backend/`, `frontend/`, `infra/`, `deploy/`, `.github/workflows/`, `postman/`, `scripts/`, `docs/`.
- [ ] `git init`, branch `develop`, commits atômicos.

**Verificação:** `git status` limpo; estrutura criada.

## Fase 1 — Back-end (2 h)
- [ ] `package.json`, config, pool PostgreSQL, schema idempotente e seed.
- [ ] Endpoints de health, produtos, import/export JSON, caixa, vendas, fechamentos, relatório.
- [ ] Validação Zod, transações, tratamento de erros e arredondamento monetário.
- [ ] Testes unitários dos cálculos e testes de API com banco real.
- [ ] Dockerfile multi-stage.

**Verificação:** `npm test` verde; `curl /api/health` retorna 200; fluxo completo via curl.

## Fase 2 — Front-end (2 h)
- [ ] Vite + React, cliente de API, layout, navegação e identidade visual.
- [ ] Caixa, nova venda, produtos (upload/download), histórico e relatório.
- [ ] Estados de carregamento/vazio/erro, responsividade.
- [ ] Nginx com proxy `/api`, Dockerfile multi-stage.

**Verificação:** `npm run build` sem erros; navegação e fluxo completo no navegador.

## Fase 3 — Docker local (1 h)
- [ ] `infra/docker-compose.yml` com Postgres + inits.
- [ ] `deploy/docker-compose.app.yml` parametrizado (prod/staging/local).
- [ ] Rede `caixa_net`, healthchecks, limites de memória.
- [ ] Subir stack completa localmente e validar.

**Verificação:** `docker compose ps` saudável; API e front acessíveis; dados persistem.

## Fase 4 — Monitoramento (1 h)
- [ ] Zabbix server/web/agent via Docker e template de host/HTTP.
- [ ] Prometheus + cAdvisor + Node Exporter + Docker Exporter próprio.
- [ ] Provisionamento Grafana (datasource + dashboards).
- [ ] Validar dashboards e triggers.

**Verificação:** Zabbix acessível e host monitorado; Grafana com métricas de contêiner.

## Fase 5 — Git/CI/CD (1 h)
- [ ] Workflows CI, deploy staging e deploy produção.
- [ ] Script `setup-server.sh` idempotente.
- [ ] Repositório público no GitHub, branches `master`, `staging`, `develop`.
- [ ] Secrets de deploy documentados.

**Verificação:** GitHub Actions verde; branches remotas visíveis.

## Fase 6 — AWS (depende da conta do usuário)
- [ ] Criar EC2 t3.small, Elastic IP e Security Group.
- [ ] Rodar `setup-server.sh`.
- [ ] Configurar secrets e disparar deploy.
- [ ] Validar portas 80, 8080, 8081 e 3000.

**Verificação:** URLs públicas respondem; push em staging/master atualiza a versão.

## Fase 7 — Postman e documentação (1 h)
- [ ] Collection + environment + arquivo de exemplo.
- [ ] Executar via Postman/Newman e publicar documentação.
- [ ] README, arquitetura, deploy, monitoramento, apresentação e checklist.
- [ ] Screenshots das telas e evidências.

**Verificação:** collection executa; docs completos; checklist 100%.

## Fase 8 — Ensaio e entrega
- [ ] Roteiro de 8 minutos cronometrado.
- [ ] Plano B (screenshots/vídeo/local).
- [ ] Upload no Teams.

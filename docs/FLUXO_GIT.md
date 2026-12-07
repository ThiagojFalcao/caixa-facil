# Fluxo de branches e deploy

## Modelo

```text
feature/*  →  develop  →  staging  →  master
                 │           │           │
               CI          CI + deploy  CI + deploy
                           (:8080)      (:80)
```

| Branch | Papel | Deploy | URL |
|---|---|---|---|
| `master` | Produção | `deploy-prod.yml` | `http://IP` |
| `staging` | Homologação | `deploy-staging.yml` | `http://IP:8080` |
| `develop` | Integração | somente CI | — |
| `feature/*` | Funcionalidade | somente CI | — |

## Ciclo de uma mudança

```bash
# 1. criar a feature a partir de develop
git checkout develop
git pull
git checkout -b feature/nome-curto

# 2. desenvolver e commitar
git add .
git commit -m "feat: descreve a mudanca"
git push -u origin feature/nome-curto

# 3. abrir PR para develop (CI roda em cada push)
# 4. integrar em develop
git checkout develop
git merge --no-ff feature/nome-curto
git push origin develop

# 5. promover para homologação
git checkout staging
git merge --no-ff develop
git push origin staging

# 6. promover para produção
git checkout master
git merge --no-ff staging
git push origin master
```

## O que cada push dispara

- **develop / feature / PR:** `CI` (testes do back-end com PostgreSQL, build do front e build das imagens Docker).
- **staging:** `CI` + `Deploy Staging` (testes, build, SSH, `git reset --hard origin/staging`, `docker compose up -d --build`, health check e smoke test contra `:8080`).
- **master:** `CI` + `Deploy Produção` (mesmo fluxo, health check contra `:80`).

## Convenção de commits

Usamos Conventional Commits:

- `feat:` nova funcionalidade
- `fix:` correção
- `docs:` documentação
- `chore:` infraestrutura, scripts, dependências
- `test:` testes
- `refactor:` refatoração sem mudança de comportamento

## Segredos

O deploy usa três secrets em **Settings → Secrets and variables → Actions**:

- `AWS_HOST`
- `AWS_USER`
- `AWS_SSH_KEY`

Sem eles, o workflow de deploy é ignorado com aviso (o CI continua rodando). Isso permite validar o repositório antes de criar a VM.

## Boas práticas aplicadas

- Branches curtas e com propósito único.
- Merge `--no-ff` para preservar o contexto das promoções.
- CI obrigatório antes do deploy (o deploy roda testes antes do SSH).
- Health check pós-deploy e smoke test no staging.
- Nunca commitar `.env`, chaves `.pem` ou senhas.

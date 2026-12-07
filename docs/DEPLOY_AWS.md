# Deploy na AWS — passo a passo

Este guia cria a máquina de produção do Caixa Fácil na AWS e conecta o GitHub Actions a ela. Tempo estimado: **30–45 minutos** (a criação da conta pode variar).

> **Versão interativa:** abra [`guia-aws/index.html`](../guia-aws/index.html) no navegador para acompanhar com checklist, comandos copiáveis e progresso salvo.

> **Importante:** a conta AWS é pessoal e exige cartão de crédito/débito e verificação de telefone. Este é o único passo que precisa ser feito por você no console. Todo o restante é automatizado.

## 0. Antes de começar

- Conta AWS ativa (free tier/créditos) com acesso ao console.
- Cartão internacional para validação (a AWS cobra uma pequena verificação; créditos de free tier podem cobrir o uso).
- Chave SSH ou disposição para criar uma no console.
- Repositório no GitHub: <https://github.com/ThiagojFalcao/caixa-facil>
- `gh` CLI autenticado (opcional, para configurar secrets por linha de comando).

## 1. Região e alerta de custo

1. Acesse <https://console.aws.amazon.com/>.
2. No canto superior direito, selecione **South America (São Paulo) `sa-east-1`**.
3. Em **Billing and Cost Management → Budgets**, crie um orçamento de **US$ 5** com alerta por e-mail. Isso evita surpresa se a instância ficar ligada.

## 2. Criar a instância EC2

1. Vá em **EC2 → Instances → Launch instance**.
2. Nome: `caixa-facil`.
3. AMI: **Ubuntu Server 24.04 LTS (HVM), SSD Volume Type**, arquitetura **64-bit (x86)**.
4. Tipo: **t3.small** (2 vCPU, 2 GB). O `t3.micro` funciona com swap, mas pode ficar apertado com Zabbix + Grafana + duas stacks.
5. Key pair: **Create new key pair** → nome `caixa-facil-key` → tipo RSA → formato `.pem`. Guarde o arquivo; ele não pode ser baixado de novo.
6. Network settings:
   - VPC padrão.
   - Auto-assign public IP: **Enable**.
   - Security group: **Create security group** com as regras abaixo.

| Tipo | Protocolo | Porta | Origem | Para quê |
|---|---|---|---|---|
| SSH | TCP | 22 | **My IP** | Administração |
| HTTP | TCP | 80 | 0.0.0.0/0 | Produção |
| Custom TCP | TCP | 8080 | 0.0.0.0/0 | Staging |
| Custom TCP | TCP | 8081 | 0.0.0.0/0 | Zabbix |
| Custom TCP | TCP | 3000 | 0.0.0.0/0 | Grafana |

7. Storage: **20 GiB**, tipo **gp3**.
8. Launch instance.

## 3. IP fixo (Elastic IP)

1. Em **EC2 → Elastic IPs → Allocate Elastic IP address** → Allocate.
2. Selecione o IP → **Actions → Associate Elastic IP address**.
3. Associe à instância `caixa-facil`.
4. Anote o IP. Ele será usado em todos os links e nos secrets.

> Sem Elastic IP, o IP público muda quando a instância é parada/iniciada, quebrando os secrets do GitHub.

## 4. Conectar por SSH

No Windows (PowerShell), ajuste a permissão do `.pem` antes de conectar:

```powershell
icacls "C:\caminho\caixa-facil-key.pem" /inheritance:r
icacls "C:\caminho\caixa-facil-key.pem" /grant:r "$($env:USERNAME):(R)"
ssh -i "C:\caminho\caixa-facil-key.pem" ubuntu@SEU_IP
```

No Linux/macOS:

```bash
chmod 400 caixa-facil-key.pem
ssh -i caixa-facil-key.pem ubuntu@SEU_IP
```

## 5. Provisionar tudo com um comando

Já dentro da VM:

```bash
git clone https://github.com/ThiagojFalcao/caixa-facil.git /tmp/caixa-facil
sudo bash /tmp/caixa-facil/scripts/setup-server.sh
```

O script é idempotente e faz:

- instala Docker Engine + Compose, Git, Python, jq e Zabbix Agent 2;
- cria swap de 2 GB e ajusta o fuso para `America/Sao_Paulo`;
- clona `master` em `/opt/caixa/infra`, `/opt/caixa/prod` e `staging` em `/opt/caixa/staging`;
- gera senhas fortes para PostgreSQL e Grafana em `.env` (fora do Git);
- sobe Postgres, Zabbix, Grafana, Prometheus, cAdvisor e Node Exporter;
- sobe produção na porta 80 e staging na 8080;
- cria hosts, item de health check e trigger no Zabbix;
- salva credenciais em `/opt/caixa/ACESSOS.txt`.

Ao final, ele imprime as URLs. Se algo falhar, rode novamente: o script não duplica dados.

## 6. Configurar os secrets do GitHub

O deploy usa SSH, não chaves da AWS. Configure três secrets no repositório:

### Pelo GitHub CLI

```bash
gh secret set AWS_HOST --body "SEU_IP"
gh secret set AWS_USER --body "ubuntu"
(Get-Content -Raw "C:\caminho\caixa-facil-key.pem") -replace "`r", "" | gh secret set AWS_SSH_KEY
```

### Pelo site

**GitHub → repositório → Settings → Secrets and variables → Actions → New repository secret**:

| Nome | Valor |
|---|---|
| `AWS_HOST` | IP do Elastic IP |
| `AWS_USER` | `ubuntu` |
| `AWS_SSH_KEY` | conteúdo completo do `.pem` |

## 7. Disparar o primeiro deploy

O provisionamento já deixou as duas versões no ar. Para validar o pipeline:

```bash
git checkout staging
git commit --allow-empty -m "chore: dispara deploy de staging"
git push origin staging
```

Acompanhe em **GitHub → Actions → Deploy Staging**. O workflow:

1. roda testes do back-end e build do front;
2. entra na VM por SSH;
3. faz `git fetch/reset` para `origin/staging`;
4. rebuilda e sobe os containers na porta 8080;
5. aguarda o health check;
6. executa o smoke test completo.

Depois, repita para produção:

```bash
git checkout master
git commit --allow-empty -m "chore: dispara deploy de produção"
git push origin master
```

## 8. Validar

```bash
# Saúde
curl http://SEU_IP/api/health
curl http://SEU_IP:8080/api/health

# Smoke test completo (use staging para não criar dados de teste em produção)
BASE_URL=http://SEU_IP:8080 node scripts/smoke-test.mjs

# Zabbix (a partir da sua máquina)
ZBX_URL=http://SEU_IP:8081 python3 scripts/zabbix-check.py
```

Checklist visual:

- [ ] `http://SEU_IP` abre o Caixa Fácil.
- [ ] `http://SEU_IP:8080` abre o staging com versão diferente no rodapé (após um commit).
- [ ] `http://SEU_IP:8081` abre o Zabbix (Admin/zabbix); hosts `Caixa Fácil — Produção`, `Staging` e `VM`.
- [ ] `http://SEU_IP:3000` abre o Grafana; dashboards "Contêineres" e "Host" com dados.
- [ ] Push em `staging` deixa o workflow verde e atualiza a porta 8080.
- [ ] Push em `master` deixa o workflow verde e atualiza a porta 80.

## 9. Popular dados de demonstração

O banco de produção começa limpo (apenas o catálogo de produtos). Para criar um dia realista de operação, rode **do seu PC**:

```bash
BASE_URL=http://SEU_IP node scripts/seed-demo.mjs
```

No PowerShell:

```powershell
$env:BASE_URL = "http://SEU_IP"
node scripts/seed-demo.mjs
```

O script cria dois turnos fechados (um com diferença de R$ 2,00) e deixa o caixa atual aberto com cinco vendas, sangria e suprimento. Se precisar limpar:

```bash
# dentro da VM
docker exec -i caixa-postgres psql -U postgres -d caixa_prod \
  < /opt/caixa/prod/scripts/reset-demo.sql
```

## 10. Custos e limpeza

- `t3.small` em `sa-east-1`: aproximadamente **US$ 0,03/hora**.
- 20 GB gp3: aproximadamente **US$ 1,60/mês**.
- Elastic IP é gratuito enquanto associado a uma instância em execução.
- **Depois da apresentação:** pare a instância em **EC2 → Instances → Instance state → Stop**. Se não for usar mais, terminate e release o Elastic IP.

## Troubleshooting

| Sintoma | Causa provável | Solução |
|---|---|---|
| `Permission denied (publickey)` | Permissão do `.pem` ou usuário errado | Use `ubuntu`; no Windows, `icacls`; no Linux, `chmod 400` |
| Site retorna 502 | API ainda subindo ou banco indisponível | `cd /opt/caixa/prod && docker compose -f deploy/docker-compose.app.yml logs --tail=100` |
| Workflow falha em "Verificar configuração" | Secrets ausentes | Configure `AWS_HOST`, `AWS_USER`, `AWS_SSH_KEY` |
| Deploy falha no `git fetch` | Dono dos arquivos em `/opt/caixa` | `sudo chown -R ubuntu:ubuntu /opt/caixa` |
| Zabbix web não abre | Security Group sem 8081 | Adicione a regra |
| Grafana sem dados | Prometheus ainda coletando | Aguarde 30–60 s e recarregue |
| Disco cheio | Imagens antigas | `docker image prune -af` |
| VM lenta | Pouca RAM | Confirme o swap com `swapon --show`; `docker stats` |

## Comandos úteis na VM

```bash
# Status geral
cd /opt/caixa/infra && docker compose ps
cd /opt/caixa/prod && docker compose -f deploy/docker-compose.app.yml ps
cd /opt/caixa/staging && docker compose -f deploy/docker-compose.app.yml ps

# Logs
docker logs prod-api --tail=100
docker logs staging-api --tail=100
docker logs caixa-zabbix-server --tail=100

# Reiniciar uma stack
cd /opt/caixa/prod
docker compose -f deploy/docker-compose.app.yml --env-file .env up -d --build

# Credenciais geradas
sudo cat /opt/caixa/ACESSOS.txt
```

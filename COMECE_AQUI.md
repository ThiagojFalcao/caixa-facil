# Bom dia! Comece por aqui ☕

O projeto **Caixa Fácil** está pronto, testado e populado no ambiente local. Falta apenas a parte que depende do seu login na AWS: criar a instância, rodar o setup e configurar os secrets. O guia abaixo foi feito para você executar em 30–45 minutos.

## O caminho mais curto

1. **Abra o guia interativo:** [`guia-aws/index.html`](guia-aws/index.html) no navegador. Ele tem checklist com progresso salvo, comandos copiáveis e troubleshooting.
2. **Crie a EC2** `t3.small` (Ubuntu 24.04), o Elastic IP e o Security Group (portas 22, 80, 8080, 8081, 3000).
3. **Conecte por SSH** e rode:
   ```bash
   git clone https://github.com/ThiagojFalcao/caixa-facil.git /tmp/caixa-facil
   sudo bash /tmp/caixa-facil/scripts/setup-server.sh
   ```
4. **Configure os secrets** `AWS_HOST`, `AWS_USER` e `AWS_SSH_KEY` no GitHub.
5. **Dispare os deploys** com um commit vazio em `staging` e `master` (comandos no guia).
6. **Popule a produção**:
   ```powershell
   $env:BASE_URL = "http://SEU_IP"
   node scripts/seed-demo.mjs
   ```
7. **Atualize os links** com o IP real (comando pronto no guia, passo 11).
8. **Publique o Postman** (passo 12) e cole o link no README/Teams.
9. **Abra a apresentação:** [`apresentacao/index.html`](apresentacao/index.html). Use as setas, `N` para notas e `F` para tela cheia.
10. **Suba a documentação no Teams** e pare a instância depois da apresentação.

## O que já está pronto

- Aplicação React + Node + PostgreSQL, com GET/POST, importação e exportação de arquivos JSON.
- Docker Compose de produção, staging, banco e monitoramento.
- 7 testes de back-end, 17 verificações de smoke test e 38 asserções Postman (0 falhas).
- Branches `master`, `staging`, `develop` e workflows de CI/CD no GitHub.
- Zabbix, Grafana, Prometheus, cAdvisor, Node Exporter e Docker Exporter.
- Dados fictícios: dois turnos fechados (um com diferença de R$ 2,00) e caixa aberto com 5 vendas, sangria e suprimento.
- Apresentação HTML com 14 slides e notas do apresentador.
- Guia AWS em HTML com checklist interativo.
- Documentação completa em `README.md`, `docs/` e no repositório.

## O que depende só de você

| Item | Onde |
|---|---|
| Criar a EC2, Elastic IP e Security Group | `guia-aws/index.html`, passo 3 e 4 |
| Rodar o setup na VM | `guia-aws/index.html`, passo 6 |
| Configurar secrets do GitHub | `guia-aws/index.html`, passo 7 |
| Publicar a documentação do Postman | `guia-aws/index.html`, passo 12 |
| Subir o material no Teams | `guia-aws/index.html`, passo 13 |
| Parar a instância após a apresentação | `guia-aws/index.html`, seção Custos |

## Evidências para a apresentação

```text
Back-end:  7/7 testes
Smoke:     17/17 verificações
Postman:   17 requests · 38 assertions · 0 failures
Zabbix:    item web.health.body = {"status":"ok","db":"ok",...}
Grafana:   10 containers do projeto monitorados (12 na AWS)
```

Repositório: <https://github.com/ThiagojFalcao/caixa-facil>

> Se algo travar, o guia tem a tabela de troubleshooting. O mais comum é o `.pem` com permissão errada ou o Security Group sem a porta 8081/3000.

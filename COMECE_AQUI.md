# Caixa Fácil no ar ☕

O projeto está **implantado e validado na AWS**. Não falta nenhuma etapa técnica: produção, staging, banco, Zabbix, Grafana, CI/CD e Postman estão funcionando.

## Acessos

| Serviço | URL | Credenciais |
|---|---|---|
| Produção | <http://77.112.137.230> | — |
| Staging | <http://77.112.137.230:8080> | — |
| Zabbix | <http://77.112.137.230:8081> | Admin / zabbix |
| Grafana | <http://77.112.137.230:3000> | admin / senha em `/opt/caixa/ACESSOS.txt` |
| Repositório | <https://github.com/ThiagojFalcao/caixa-facil> | público |

Instância EC2 `caixa-facil` em **us-east-2 (Ohio)**, Ubuntu 24.04, `t3.small`, Elastic IP `77.112.137.230`.

## Evidências

```text
Produção:  ambiente=production · versao=f090aba · db=ok
Staging:   ambiente=staging    · versao=addf0e9 · db=ok
Deploy:    GitHub Actions · SSH + compose + health check · sucesso
Smoke CI:  staging · 16 verificações OK
Postman:   17 requests · 38 assertions · 0 failures (contra a AWS)
Zabbix:    3 hosts · health OK · agent.ping=1
Grafana:   dashboards Caixa Fácil — Contêineres e Host provisionados
Dados:     2 turnos fechados + caixa aberto com 5 vendas e R$ 164,50 esperados
```

## O que ainda falta (ações suas)

1. **Publicar a documentação do Postman** (a collection já roda; falta o link público).
   - Abra <https://web.postman.co>, importe `postman/CaixaFacil.postman_collection.json` e `postman/CaixaFacil-AWS.postman_environment.json`.
   - O environment AWS já aponta para `http://77.112.137.230`.
   - Rode a collection (0 falhas) e clique em **Publish docs**.
   - Cole o link no README e no Teams.
2. **Subir o material no Teams**: `apresentacao/index.html`, o PDF da apresentação, `guia-aws/index.html` e o link do repositório.
3. **Parar a instância depois da apresentação**: EC2 → Instances → `caixa-facil` → Instance state → Stop. Se não for usar mais, terminate e release o Elastic IP.

## Demo para a apresentação

A produção já está populada. O roteiro é:

1. Abrir <http://77.112.137.230> e mostrar o caixa aberto com R$ 164,50 esperados.
2. **Nova venda** → adicionar produtos → Pix → finalizar.
3. Voltar ao **Caixa** → mostrar o resumo por forma de pagamento.
4. Lançar uma **sangria** e um **suprimento**.
5. **Fechar caixa** com o valor esperado → mostrar “sem diferença”.
6. Abrir **Histórico** e exportar o JSON.
7. Abrir **Produtos** e mostrar importação/exportação JSON.
8. Mostrar o Zabbix (`:8081`) e o Grafana (`:3000`).
9. Mostrar o workflow verde no GitHub Actions.

## Comandos úteis

```powershell
# SSH na VM
ssh -i "C:\Users\Usuario\Downloads\caixa-facil-key.pem" ubuntu@77.112.137.230

# Ver credenciais geradas (Grafana/Postgres)
sudo cat /opt/caixa/ACESSOS.txt

# Rodar o smoke test contra a AWS
$env:BASE_URL = "http://77.112.137.230:8080"
node scripts/smoke-test.mjs

# Rodar Postman/Newman contra a AWS
npx newman run postman/CaixaFacil.postman_collection.json `
  -e postman/CaixaFacil-AWS.postman_environment.json `
  --working-dir .
```

Se precisar recriar a infraestrutura do zero, o passo a passo completo continua em [`guia-aws/index.html`](guia-aws/index.html).

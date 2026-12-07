# Postman — testes e documentação da API

## Arquivos

| Arquivo | Uso |
|---|---|
| `postman/CaixaFacil.postman_collection.json` | Collection com 17 requisições e 38 asserções |
| `postman/CaixaFacil-Local.postman_environment.json` | Environment local (`http://localhost:8088`) |
| `postman/CaixaFacil-AWS.postman_environment.json` | Environment AWS (troque `SEU_IP_PUBLICO`) |
| `postman/produtos-exemplo.json` | Arquivo usado no teste de upload |

## Importar no Postman

1. Abra o Postman.
2. **Import** → arraste a collection e o environment local.
3. Selecione o environment **Caixa Fácil — Local** no canto superior direito.
4. Abra a pasta **01 — Produtos → Importar produtos (upload JSON)**.
5. No campo `file`, selecione `postman/produtos-exemplo.json` (o Postman pode pedir para reencontrar o arquivo após a importação).
6. Execute a collection na ordem: **Run → Run Caixa Fácil — API DevOps**.

A collection é reexecutável: se o caixa já estiver aberto, ela reaproveita a sessão, registra os movimentos/venda e fecha ao final. Se estiver fechado, abre com R$ 100,00.

## O que é testado

- **Saúde**: status 200, banco `ok`, ambiente/versão e tempo de resposta.
- **Produtos**: listagem, criação, exportação com `Content-Disposition: attachment` e importação multipart de `.json`.
- **Caixa**: consulta, abertura idempotente (201 ou 409), sangria e suprimento.
- **Vendas**: cálculo no servidor, forma de pagamento, itens e listagem do dia.
- **Fechamento**: resumo por forma de pagamento, diferença zero, histórico, detalhe e exportação.
- **Relatório**: faturamento, ticket médio, formas de pagamento e top produtos.

## Rodar via Newman (CI/local)

```bash
npx newman run postman/CaixaFacil.postman_collection.json \
  -e postman/CaixaFacil-Local.postman_environment.json \
  --working-dir .
```

Resultado esperado:

```text
requests: 17   failed: 0
assertions: 38 failed: 0
```

Para a AWS:

```bash
npx newman run postman/CaixaFacil.postman_collection.json \
  -e postman/CaixaFacil-AWS.postman_environment.json \
  --working-dir .
```

Antes, edite `baseUrl` no environment AWS para `http://SEU_IP` (produção) ou `http://SEU_IP:8080` (staging).

## Publicar a documentação

O requisito pede a documentação da API no Postman. Para publicar:

1. Abra a collection no Postman.
2. Clique em **... → Publish docs** (ou **View documentation → Publish**).
3. Escolha o workspace e confirme.
4. Copie o link público e adicione ao README e ao documento do Teams.

O Postman gera uma página com todas as pastas, exemplos de request/response, parâmetros e os testes executados.

## Dicas para a apresentação

- Mostre primeiro o **Runner** rodando a collection inteira (17 requests, 38 testes).
- Abra a documentação publicada e mostre a aba **Produtos → Importar** com o arquivo JSON.
- Destaque o teste de **diferença zero** no fechamento: é a regra de negócio principal.
- Tenha o environment AWS configurado para rodar contra a VM, se a internet permitir.

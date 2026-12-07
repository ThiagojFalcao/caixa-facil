import assert from 'node:assert/strict';

const base = (process.env.BASE_URL || 'http://localhost:8088').replace(/\/$/, '');
let checks = 0;

function ok(message) {
  checks += 1;
  console.log(`  \u2714 ${message}`);
}

async function call(path, { method = 'GET', body, headers = {} } = {}) {
  const response = await fetch(`${base}${path}`, { method, body, headers });
  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? await response.json()
    : await response.text();
  return { response, data };
}

function json(body) {
  return {
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  };
}

const sufixo = Date.now();
const nomeProduto = `Produto Smoke ${sufixo}`;

console.log(`\nSmoke test — Caixa Fácil\nBase: ${base}\n`);

// 1. Health
{
  const { response, data } = await call('/api/health');
  assert.equal(response.status, 200);
  assert.equal(data.status, 'ok');
  assert.equal(data.db, 'ok');
  ok(`health 200 (ambiente=${data.ambiente}, versão=${data.versao})`);
}

// 2. Produtos
let produtoId;
{
  const { response, data } = await call('/api/produtos');
  assert.equal(response.status, 200);
  assert.ok(Array.isArray(data.produtos));
  assert.ok(data.produtos.length >= 8);
  ok(`catálogo com ${data.produtos.length} produtos`);
}

// 3. Criar produto
{
  const { response, data } = await call(
    '/api/produtos',
    { method: 'POST', ...json({ nome: nomeProduto, preco: 9.9 }) },
  );
  assert.equal(response.status, 201);
  assert.equal(data.produto.nome, nomeProduto);
  produtoId = data.produto.id;
  ok(`produto criado (id=${produtoId})`);
}

// 4. Importar JSON
{
  const form = new FormData();
  form.append(
    'file',
    new Blob(
      [
        JSON.stringify({
          produtos: [
            { nome: `Importado A ${sufixo}`, preco: 3.5 },
            { nome: `Importado B ${sufixo}`, preco: 4.25 },
          ],
        }),
      ],
      { type: 'application/json' },
    ),
    'produtos.json',
  );
  const { response, data } = await call('/api/produtos/import', {
    method: 'POST',
    body: form,
  });
  assert.equal(response.status, 200);
  assert.equal(data.importados, 2);
  ok('importação de arquivo JSON (2 produtos)');
}

// 5. Exportar JSON
{
  const { response, data } = await call('/api/produtos/export');
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-disposition') || '', /attachment/);
  assert.ok(Array.isArray(data.produtos));
  ok(`exportação de JSON (${data.produtos.length} produtos, download)`);
}

// 6. Garantir caixa fechado antes do teste
{
  const { data } = await call('/api/caixa/atual');
  if (data.aberto) {
    const fechamento = await call('/api/caixa/fechar', {
      method: 'POST',
      ...json({ valor_informado: data.resumo.dinheiro_esperado }),
    });
    assert.equal(fechamento.response.status, 200);
    ok('caixa anterior fechado para iniciar o teste limpo');
  }
}

// 7. Abrir caixa
let sessaoId;
{
  const { response, data } = await call('/api/caixa/abrir', {
    method: 'POST',
    ...json({ valor_abertura: 100 }),
  });
  assert.equal(response.status, 201);
  assert.equal(data.sessao.valor_abertura, 100);
  sessaoId = data.sessao.id;
  ok(`caixa aberto (sessão ${sessaoId}, fundo R$ 100,00)`);
}

// 8. Vendas
{
  const produtos = (await call('/api/produtos')).data.produtos;
  const cafe = produtos.find((produto) => produto.nome === 'Café expresso');
  const pao = produtos.find((produto) => produto.nome === 'Pão de queijo');
  assert.ok(cafe && pao);

  const vendaPix = await call('/api/vendas', {
    method: 'POST',
    ...json({
      forma_pagamento: 'pix',
      itens: [
        { produto_id: cafe.id, quantidade: 1 },
        { produto_id: produtoId, quantidade: 1 },
      ],
    }),
  });
  assert.equal(vendaPix.response.status, 201);
  assert.equal(vendaPix.data.venda.total, 14.9);
  ok(`venda Pix de R$ 14,90 (${vendaPix.data.venda.itens.length} itens)`);

  const vendaDinheiro = await call('/api/vendas', {
    method: 'POST',
    ...json({
      forma_pagamento: 'dinheiro',
      itens: [{ produto_id: pao.id, quantidade: 1 }],
    }),
  });
  assert.equal(vendaDinheiro.response.status, 201);
  assert.equal(vendaDinheiro.data.venda.total, 6.5);
  ok('venda em dinheiro de R$ 6,50');
}

// 9. Movimentos
{
  const sangria = await call('/api/caixa/movimentos', {
    method: 'POST',
    ...json({ tipo: 'sangria', valor: 10, descricao: 'Smoke test' }),
  });
  assert.equal(sangria.response.status, 201);
  const suprimento = await call('/api/caixa/movimentos', {
    method: 'POST',
    ...json({ tipo: 'suprimento', valor: 5, descricao: 'Smoke test' }),
  });
  assert.equal(suprimento.response.status, 201);
  ok('sangria de R$ 10,00 e suprimento de R$ 5,00');
}

// 10. Resumo do caixa
{
  const { response, data } = await call('/api/caixa/atual');
  assert.equal(response.status, 200);
  assert.equal(data.aberto, true);
  assert.equal(data.resumo.por_forma.dinheiro, 6.5);
  assert.equal(data.resumo.por_forma.pix, 14.9);
  assert.equal(data.resumo.total_vendas, 21.4);
  assert.equal(data.resumo.dinheiro_esperado, 101.5);
  assert.equal(data.resumo.qtd_vendas, 2);
  ok('resumo correto (esperado na gaveta: R$ 101,50)');
}

// 11. Fechar caixa
let fechamentoId;
{
  const { response, data } = await call('/api/caixa/fechar', {
    method: 'POST',
    ...json({ valor_informado: 101.5, observacao: 'Smoke test automatizado' }),
  });
  assert.equal(response.status, 200);
  assert.equal(data.sessao.status, 'fechada');
  assert.equal(data.resumo.diferenca, 0);
  fechamentoId = data.sessao.id;
  ok(`caixa fechado sem diferença (fechamento ${fechamentoId})`);
}

// 12. Venda com caixa fechado deve falhar
{
  const produtos = (await call('/api/produtos')).data.produtos;
  const { response } = await call('/api/vendas', {
    method: 'POST',
    ...json({
      forma_pagamento: 'dinheiro',
      itens: [{ produto_id: produtos[0].id, quantidade: 1 }],
    }),
  });
  assert.equal(response.status, 409);
  ok('regra de negócio: venda bloqueada com caixa fechado (409)');
}

// 13. Histórico e detalhe
{
  const historico = await call('/api/fechamentos');
  assert.equal(historico.response.status, 200);
  assert.ok(historico.data.fechamentos.some((item) => item.id === fechamentoId));
  ok(`histórico com ${historico.data.fechamentos.length} fechamento(s)`);

  const detalhe = await call(`/api/fechamentos/${fechamentoId}`);
  assert.equal(detalhe.response.status, 200);
  assert.equal(detalhe.data.fechamento.vendas.length, 2);
  assert.equal(detalhe.data.fechamento.movimentos.length, 2);
  ok('detalhe do fechamento com vendas e movimentos');
}

// 14. Exportar fechamento
{
  const { response, data } = await call(`/api/fechamentos/${fechamentoId}/export`);
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-disposition') || '', /attachment/);
  assert.equal(data.sessao.id, fechamentoId);
  ok('exportação do fechamento em JSON (download)');
}

// 15. Relatório
{
  const { response, data } = await call('/api/relatorio/dia');
  assert.equal(response.status, 200);
  assert.ok(data.totais.qtd_vendas >= 2);
  assert.ok(data.top_produtos.length >= 1);
  ok(
    `relatório do dia (${data.totais.qtd_vendas} vendas, ticket médio R$ ${data.totais.ticket_medio})`,
  );
}

console.log(`\nRESULTADO: ${checks} verificações OK — fluxo completo funcionando.\n`);

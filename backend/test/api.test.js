import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';

Object.assign(process.env, {
  NODE_ENV: 'test',
  APP_ENV: 'test',
  APP_VERSION: 'test-sha',
  DB_HOST: process.env.TEST_DB_HOST || '127.0.0.1',
  DB_PORT: process.env.TEST_DB_PORT || '5432',
  DB_NAME: process.env.TEST_DB_NAME || 'caixa_test',
  DB_USER: process.env.TEST_DB_USER || 'postgres',
  DB_PASSWORD: process.env.TEST_DB_PASSWORD || 'postgres',
});

let app;
let pool;

before(async () => {
  const appModule = await import('../src/app.js');
  const dbModule = await import('../src/db.js');
  app = appModule.app;
  pool = dbModule.pool;

  await pool.query('DROP SCHEMA IF EXISTS public CASCADE');
  await pool.query('CREATE SCHEMA public');
  await dbModule.initDb();
});

after(async () => {
  await pool?.end();
});

test('GET /api/health responde com banco ok', async () => {
  const resposta = await request(app).get('/api/health').expect(200);

  assert.equal(resposta.body.status, 'ok');
  assert.equal(resposta.body.db, 'ok');
  assert.equal(resposta.body.ambiente, 'test');
  assert.equal(resposta.body.versao, 'test-sha');
});

test('fluxo completo do caixa com produtos, venda, fechamento e exportação', async () => {
  const produtosIniciais = await request(app).get('/api/produtos').expect(200);
  assert.ok(produtosIniciais.body.produtos.length >= 8);

  const cafe = produtosIniciais.body.produtos.find(
    (produto) => produto.nome === 'Café expresso',
  );
  const pao = produtosIniciais.body.produtos.find(
    (produto) => produto.nome === 'Pão de queijo',
  );
  assert.ok(cafe);
  assert.ok(pao);

  const produtoCriado = await request(app)
    .post('/api/produtos')
    .send({ nome: 'Produto de Teste', preco: 9.9 })
    .expect(201);
  assert.equal(produtoCriado.body.produto.preco, 9.9);

  await request(app)
    .post('/api/produtos')
    .send({ nome: 'Produto de Teste', preco: 9.9 })
    .expect(409);

  const importacao = await request(app)
    .post('/api/produtos/import')
    .attach(
      'file',
      Buffer.from(
        JSON.stringify({
          produtos: [
            { nome: 'Produto Importado', preco: 3.5 },
            { nome: 'Outro Importado', preco: 4.25 },
          ],
        }),
      ),
      { filename: 'produtos.json', contentType: 'application/json' },
    )
    .expect(200);
  assert.equal(importacao.body.importados, 2);

  const exportacao = await request(app).get('/api/produtos/export').expect(200);
  assert.match(exportacao.headers['content-disposition'], /attachment/);
  assert.ok(exportacao.body.produtos.length >= 11);

  const caixaInicial = await request(app).get('/api/caixa/atual').expect(200);
  assert.equal(caixaInicial.body.aberto, false);

  const abertura = await request(app)
    .post('/api/caixa/abrir')
    .send({ valor_abertura: 100 })
    .expect(201);
  const sessaoId = abertura.body.sessao.id;

  await request(app)
    .post('/api/caixa/abrir')
    .send({ valor_abertura: 50 })
    .expect(409);

  const vendaPix = await request(app)
    .post('/api/vendas')
    .send({
      forma_pagamento: 'pix',
      itens: [
        { produto_id: cafe.id, quantidade: 2 },
        { produto_id: produtoCriado.body.produto.id, quantidade: 1 },
      ],
    })
    .expect(201);
  assert.equal(vendaPix.body.venda.total, 19.9);

  const vendaDinheiro = await request(app)
    .post('/api/vendas')
    .send({
      forma_pagamento: 'dinheiro',
      itens: [{ produto_id: pao.id, quantidade: 1 }],
    })
    .expect(201);
  assert.equal(vendaDinheiro.body.venda.total, 6.5);

  await request(app)
    .post('/api/caixa/movimentos')
    .send({ tipo: 'sangria', valor: 10, descricao: 'Retirada para troco' })
    .expect(201);
  await request(app)
    .post('/api/caixa/movimentos')
    .send({ tipo: 'suprimento', valor: 5, descricao: 'Reforço de caixa' })
    .expect(201);

  const caixaAberto = await request(app).get('/api/caixa/atual').expect(200);
  assert.equal(caixaAberto.body.aberto, true);
  assert.equal(caixaAberto.body.resumo.por_forma.dinheiro, 6.5);
  assert.equal(caixaAberto.body.resumo.por_forma.pix, 19.9);
  assert.equal(caixaAberto.body.resumo.total_vendas, 26.4);
  assert.equal(caixaAberto.body.resumo.dinheiro_esperado, 101.5);
  assert.equal(caixaAberto.body.resumo.qtd_vendas, 2);

  const fechamento = await request(app)
    .post('/api/caixa/fechar')
    .send({ valor_informado: 101.5, observacao: 'Fechamento de teste' })
    .expect(200);
  assert.equal(fechamento.body.resumo.diferenca, 0);
  assert.equal(fechamento.body.sessao.status, 'fechada');

  await request(app)
    .post('/api/vendas')
    .send({
      forma_pagamento: 'dinheiro',
      itens: [{ produto_id: cafe.id, quantidade: 1 }],
    })
    .expect(409);

  const historico = await request(app).get('/api/fechamentos').expect(200);
  assert.ok(historico.body.fechamentos.some((item) => item.id === sessaoId));

  const detalhe = await request(app)
    .get(`/api/fechamentos/${sessaoId}`)
    .expect(200);
  assert.equal(detalhe.body.fechamento.vendas.length, 2);
  assert.equal(detalhe.body.fechamento.movimentos.length, 2);

  const exportacaoFechamento = await request(app)
    .get(`/api/fechamentos/${sessaoId}/export`)
    .expect(200);
  assert.match(exportacaoFechamento.headers['content-disposition'], /attachment/);

  const relatorio = await request(app).get('/api/relatorio/dia').expect(200);
  assert.equal(relatorio.body.totais.qtd_vendas, 2);
  assert.equal(relatorio.body.totais.total, 26.4);
  assert.equal(relatorio.body.totais.qtd_fechamentos, 1);
  assert.ok(relatorio.body.top_produtos.length >= 1);
});

test('validações retornam 400 com detalhes', async () => {
  const resposta = await request(app)
    .post('/api/caixa/abrir')
    .send({ valor_abertura: -1 })
    .expect(400);

  assert.equal(resposta.body.erro, 'Dados inválidos.');
  assert.ok(Array.isArray(resposta.body.detalhes));

  await request(app)
    .get('/api/vendas?data=07-12-2026')
    .expect(400);

  await request(app)
    .post('/api/vendas')
    .send({ forma_pagamento: 'bitcoin', itens: [] })
    .expect(400);
});

import assert from 'node:assert/strict';

const base = (process.env.BASE_URL || 'http://localhost:8088').replace(/\/$/, '');
let passos = 0;

function ok(message) {
  passos += 1;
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

async function abrir(valor) {
  const { response, data } = await call('/api/caixa/abrir', {
    method: 'POST',
    ...json({ valor_abertura: valor }),
  });
  assert.equal(response.status, 201, JSON.stringify(data));
  return data.sessao;
}

async function venda(forma, itens) {
  const { response, data } = await call('/api/vendas', {
    method: 'POST',
    ...json({ forma_pagamento: forma, itens }),
  });
  assert.equal(response.status, 201, JSON.stringify(data));
  return data.venda;
}

async function movimento(tipo, valor, descricao) {
  const { response, data } = await call('/api/caixa/movimentos', {
    method: 'POST',
    ...json({ tipo, valor, descricao }),
  });
  assert.equal(response.status, 201, JSON.stringify(data));
  return data.movimento;
}

async function fechar(valor, observacao) {
  const { response, data } = await call('/api/caixa/fechar', {
    method: 'POST',
    ...json({ valor_informado: valor, observacao }),
  });
  assert.equal(response.status, 200, JSON.stringify(data));
  return data;
}

async function atual() {
  return (await call('/api/caixa/atual')).data;
}

console.log(`\nPopulando demonstração do Caixa Fácil\nBase: ${base}\n`);

const catalogoBase = [
  { nome: 'Café expresso', preco: 5.0 },
  { nome: 'Pão de queijo', preco: 6.5 },
  { nome: 'Sanduíche natural', preco: 12.0 },
  { nome: 'Suco de laranja', preco: 8.0 },
  { nome: 'Bolo de cenoura', preco: 7.5 },
  { nome: 'Água mineral', preco: 3.0 },
  { nome: 'Refrigerante lata', preco: 6.0 },
  { nome: 'Coxinha', preco: 7.0 },
];

let catalogo = (await call('/api/produtos')).data.produtos;
for (const item of catalogoBase) {
  if (!catalogo.some((produto) => produto.nome === item.nome)) {
    const criado = await call('/api/produtos', {
      method: 'POST',
      ...json(item),
    });
    if (![201, 409].includes(criado.response.status)) {
      throw new Error(
        `Falha ao criar produto ${item.nome}: ${JSON.stringify(criado.data)}`,
      );
    }
  }
}
catalogo = (await call('/api/produtos')).data.produtos;
ok(`catálogo com ${catalogo.length} produtos`);

const produto = (nome) => {
  const encontrado = catalogo.find((item) => item.nome === nome);
  if (!encontrado) throw new Error(`Produto ausente no catálogo: ${nome}`);
  return encontrado.id;
};

const cafe = produto('Café expresso');
const pao = produto('Pão de queijo');
const sanduiche = produto('Sanduíche natural');
const suco = produto('Suco de laranja');
const bolo = produto('Bolo de cenoura');
const coxinha = produto('Coxinha');
const refrigerante = produto('Refrigerante lata');

// Encerra uma eventual sessão deixada aberta por testes.
const estadoInicial = await atual();
if (estadoInicial.aberto) {
  await fechar(
    estadoInicial.resumo.dinheiro_esperado,
    'Sessão de testes encerrada antes da demonstração',
  );
  ok('sessão de teste encerrada');
}

// ---------- Turno da manhã (fechado) ----------
await abrir(100);
await venda('pix', [
  { produto_id: cafe, quantidade: 2 },
  { produto_id: pao, quantidade: 1 },
]);
await venda('debito', [
  { produto_id: sanduiche, quantidade: 1 },
  { produto_id: suco, quantidade: 1 },
]);
await venda('dinheiro', [
  { produto_id: pao, quantidade: 3 },
  { produto_id: cafe, quantidade: 1 },
]);
await movimento('sangria', 10, 'Retirada para depósito');
let sessao = await atual();
let resultado = await fechar(
  sessao.resumo.dinheiro_esperado,
  'Fechamento do turno da manhã',
);
ok(
  `turno da manhã fechado (${resultado.resumo.qtd_vendas} vendas, R$ ${resultado.resumo.total_vendas.toFixed(2)})`,
);

// ---------- Turno da tarde (fechado com diferença) ----------
await abrir(120);
await venda('credito', [
  { produto_id: bolo, quantidade: 1 },
  { produto_id: cafe, quantidade: 1 },
]);
await venda('pix', [
  { produto_id: coxinha, quantidade: 2 },
  { produto_id: refrigerante, quantidade: 2 },
]);
await venda('debito', [{ produto_id: sanduiche, quantidade: 2 }]);
resultado = await fechar(118, 'Diferença de R$ 2,00 identificada e registrada');
ok('turno da tarde fechado com diferença de R$ 2,00');

// ---------- Turno atual (aberto para a demonstração) ----------
await abrir(150);
await venda('pix', [
  { produto_id: cafe, quantidade: 2 },
  { produto_id: pao, quantidade: 1 },
]);
await venda('debito', [
  { produto_id: sanduiche, quantidade: 1 },
  { produto_id: suco, quantidade: 1 },
]);
await venda('dinheiro', [
  { produto_id: pao, quantidade: 3 },
  { produto_id: cafe, quantidade: 1 },
]);
await venda('credito', [
  { produto_id: bolo, quantidade: 1 },
  { produto_id: cafe, quantidade: 1 },
]);
await venda('pix', [
  { produto_id: coxinha, quantidade: 2 },
  { produto_id: refrigerante, quantidade: 2 },
]);
await movimento('sangria', 30, 'Retirada para depósito');
await movimento('suprimento', 20, 'Reforço de troco');

const atualFinal = await atual();
console.log('\nResumo do caixa aberto para a apresentação:');
console.log(`  Vendas:            R$ ${atualFinal.resumo.total_vendas.toFixed(2)}`);
console.log(`  Quantidade:        ${atualFinal.resumo.qtd_vendas} vendas`);
console.log(`  Dinheiro esperado: R$ ${atualFinal.resumo.dinheiro_esperado.toFixed(2)}`);
console.log(`  Sangrias:          R$ ${atualFinal.resumo.total_sangrias.toFixed(2)}`);
console.log(`  Suprimentos:       R$ ${atualFinal.resumo.total_suprimentos.toFixed(2)}`);
console.log(`\n${passos} etapa(s) de demonstração criadas com sucesso.\n`);

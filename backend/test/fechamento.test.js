import test from 'node:test';
import assert from 'node:assert/strict';
import { calcularFechamento } from '../src/services/fechamento.js';

test('calcula dinheiro esperado e diferença com sangria e suprimento', () => {
  const resultado = calcularFechamento({
    valorAbertura: '100.00',
    vendasPorForma: { dinheiro: '50.00', pix: '30.00', debito: '20.00' },
    movimentos: [
      { tipo: 'sangria', total: '20.00' },
      { tipo: 'suprimento', total: '10.00' },
    ],
    valorInformado: '145.00',
  });

  assert.equal(resultado.por_forma.dinheiro, 50);
  assert.equal(resultado.por_forma.credito, 0);
  assert.equal(resultado.total_vendas, 100);
  assert.equal(resultado.total_sangrias, 20);
  assert.equal(resultado.total_suprimentos, 10);
  assert.equal(resultado.dinheiro_esperado, 140);
  assert.equal(resultado.diferenca, 5);
});

test('sem vendas, dinheiro esperado é o valor de abertura', () => {
  const resultado = calcularFechamento({
    valorAbertura: 80,
    vendasPorForma: {},
    movimentos: [],
    valorInformado: 80,
  });

  assert.equal(resultado.dinheiro_esperado, 80);
  assert.equal(resultado.diferenca, 0);
  assert.equal(resultado.total_vendas, 0);
});

test('não sofre com erro de ponto flutuante', () => {
  const resultado = calcularFechamento({
    valorAbertura: 0.1,
    vendasPorForma: { dinheiro: 0.2 },
    movimentos: [],
    valorInformado: 0.3,
  });

  assert.equal(resultado.dinheiro_esperado, 0.3);
  assert.equal(resultado.diferenca, 0);
});

test('diferença fica nula quando o caixa ainda está aberto', () => {
  const resultado = calcularFechamento({
    valorAbertura: 50,
    vendasPorForma: { dinheiro: 10 },
    movimentos: [],
    valorInformado: null,
  });

  assert.equal(resultado.dinheiro_esperado, 60);
  assert.equal(resultado.diferenca, null);
});

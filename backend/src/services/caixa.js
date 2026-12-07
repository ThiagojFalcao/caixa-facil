import { query } from '../db.js';
import { calcularFechamento } from './fechamento.js';

export function serializeSessao(row) {
  if (!row) return null;
  return {
    id: row.id,
    status: row.status,
    valor_abertura: Number(row.valor_abertura),
    aberta_em: row.aberta_em,
    fechada_em: row.fechada_em,
    valor_informado: row.valor_informado === null ? null : Number(row.valor_informado),
    dinheiro_esperado:
      row.dinheiro_esperado === null ? null : Number(row.dinheiro_esperado),
    diferenca: row.diferenca === null ? null : Number(row.diferenca),
    totais: row.totais,
    observacao: row.observacao,
  };
}

export async function buscarSessaoAberta(client = { query }, { forUpdate = false } = {}) {
  const { rows } = await client.query(
    `SELECT * FROM sessoes_caixa
     WHERE status = 'aberta'
     ${forUpdate ? 'FOR UPDATE' : ''}`,
  );
  return rows[0] || null;
}

export async function montarResumo(sessao, client = { query }, valorInformado = null) {
  const [vendasResult, movimentosResult] = await Promise.all([
    client.query(
      `SELECT forma_pagamento, COALESCE(SUM(total), 0) AS total, COUNT(*)::int AS quantidade
       FROM vendas
       WHERE sessao_id = $1
       GROUP BY forma_pagamento`,
      [sessao.id],
    ),
    client.query(
      `SELECT tipo, COALESCE(SUM(valor), 0) AS total
       FROM movimentos_caixa
       WHERE sessao_id = $1
       GROUP BY tipo`,
      [sessao.id],
    ),
  ]);

  const vendasPorForma = {};
  let qtdVendas = 0;
  for (const row of vendasResult.rows) {
    vendasPorForma[row.forma_pagamento] = row.total;
    qtdVendas += row.quantidade;
  }

  const movimentos = movimentosResult.rows.map((row) => ({
    tipo: row.tipo,
    total: row.total,
  }));

  const calculo = calcularFechamento({
    valorAbertura: sessao.valor_abertura,
    vendasPorForma,
    movimentos,
    valorInformado,
  });

  return {
    ...calculo,
    qtd_vendas: qtdVendas,
  };
}

export async function buscarUltimoFechamento(client = { query }) {
  const { rows } = await client.query(
    `SELECT * FROM sessoes_caixa
     WHERE status = 'fechada'
     ORDER BY fechada_em DESC
     LIMIT 1`,
  );
  return rows[0] || null;
}

export async function listarVendasDaSessao(sessaoId, client = { query }) {
  const { rows } = await client.query(
    `SELECT v.id, v.forma_pagamento, v.total::float8 AS total, v.criado_em,
            COALESCE(
              json_agg(
                json_build_object(
                  'id', i.id,
                  'produto_id', i.produto_id,
                  'nome', i.nome_produto,
                  'preco_unitario', i.preco_unitario::float8,
                  'quantidade', i.quantidade,
                  'subtotal', i.subtotal::float8
                ) ORDER BY i.id
              ) FILTER (WHERE i.id IS NOT NULL),
              '[]'
            ) AS itens
     FROM vendas v
     LEFT JOIN venda_itens i ON i.venda_id = v.id
     WHERE v.sessao_id = $1
     GROUP BY v.id
     ORDER BY v.criado_em DESC`,
    [sessaoId],
  );
  return rows;
}

export async function listarMovimentosDaSessao(sessaoId, client = { query }) {
  const { rows } = await client.query(
    `SELECT id, tipo, valor::float8 AS valor, descricao, criado_em
     FROM movimentos_caixa
     WHERE sessao_id = $1
     ORDER BY criado_em DESC`,
    [sessaoId],
  );
  return rows;
}

export async function buscarFechamentoDetalhado(id) {
  const { rows } = await query('SELECT * FROM sessoes_caixa WHERE id = $1', [id]);
  const sessao = rows[0];
  if (!sessao) return null;
  const [vendas, movimentos] = await Promise.all([
    listarVendasDaSessao(sessao.id),
    listarMovimentosDaSessao(sessao.id),
  ]);
  return {
    sessao: serializeSessao(sessao),
    vendas,
    movimentos,
  };
}

import { Router } from 'express';
import { z } from 'zod';
import { query, withTransaction } from '../db.js';
import { config } from '../config.js';
import { asyncHandler } from '../lib/http.js';
import { ApiError } from '../lib/http.js';
import { buscarSessaoAberta } from '../services/caixa.js';
import { decimalString, fromCents, toCents, todayInTimeZone } from '../utils/money.js';

export const vendasRouter = Router();

const dataSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use o formato YYYY-MM-DD.');

const vendaSchema = z.object({
  forma_pagamento: z.enum(['dinheiro', 'pix', 'debito', 'credito']),
  itens: z
    .array(
      z.object({
        produto_id: z.coerce.number().int().positive(),
        quantidade: z.coerce.number().int().positive().max(999),
      }),
    )
    .min(1, 'Inclua ao menos um item.')
    .max(50),
});

vendasRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    const { forma_pagamento, itens } = vendaSchema.parse(req.body);

    const venda = await withTransaction(async (client) => {
      const sessao = await buscarSessaoAberta(client, { forUpdate: true });
      if (!sessao) {
        throw new ApiError(409, 'Abra o caixa antes de registrar uma venda.');
      }

      // Agrupa itens repetidos do mesmo produto.
      const quantidades = new Map();
      for (const item of itens) {
        quantidades.set(
          item.produto_id,
          (quantidades.get(item.produto_id) || 0) + item.quantidade,
        );
      }

      const ids = [...quantidades.keys()];
      const { rows: produtos } = await client.query(
        `SELECT id, nome, preco
         FROM produtos
         WHERE id = ANY($1::int[]) AND ativo = TRUE`,
        [ids],
      );

      if (produtos.length !== ids.length) {
        throw new ApiError(
          400,
          'Um ou mais produtos não existem ou estão inativos.',
        );
      }

      let totalCents = 0;
      const itensCalculados = produtos.map((produto) => {
        const quantidade = quantidades.get(produto.id);
        const precoCents = toCents(produto.preco);
        const subtotalCents = precoCents * quantidade;
        totalCents += subtotalCents;
        return {
          produto_id: produto.id,
          nome_produto: produto.nome,
          preco_unitario: fromCents(precoCents),
          quantidade,
          subtotal: fromCents(subtotalCents),
        };
      });

      const total = fromCents(totalCents);

      const { rows: vendaRows } = await client.query(
        `INSERT INTO vendas (sessao_id, forma_pagamento, total)
         VALUES ($1, $2, $3)
         RETURNING id, sessao_id, forma_pagamento, total::float8 AS total, criado_em`,
        [sessao.id, forma_pagamento, decimalString(total)],
      );
      const vendaCriada = vendaRows[0];

      for (const item of itensCalculados) {
        await client.query(
          `INSERT INTO venda_itens
             (venda_id, produto_id, nome_produto, preco_unitario, quantidade, subtotal)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [
            vendaCriada.id,
            item.produto_id,
            item.nome_produto,
            decimalString(item.preco_unitario),
            item.quantidade,
            decimalString(item.subtotal),
          ],
        );
      }

      return {
        ...vendaCriada,
        itens: itensCalculados.map((item) => ({
          produto_id: item.produto_id,
          nome: item.nome_produto,
          preco_unitario: item.preco_unitario,
          quantidade: item.quantidade,
          subtotal: item.subtotal,
        })),
      };
    });

    res.status(201).json({ venda, mensagem: 'Venda registrada com sucesso.' });
  }),
);

vendasRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const data = dataSchema.parse(req.query.data || todayInTimeZone(config.timezone));

    const { rows } = await query(
      `SELECT v.id, v.forma_pagamento, v.total::float8 AS total, v.criado_em,
              COALESCE(
                json_agg(
                  json_build_object(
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
       WHERE (v.criado_em AT TIME ZONE $1)::date = $2::date
       GROUP BY v.id
       ORDER BY v.criado_em DESC`,
      [config.timezone, data],
    );

    const total = fromCents(
      rows.reduce((acc, row) => acc + toCents(row.total), 0),
    );

    res.json({
      data,
      qtd_vendas: rows.length,
      total,
      vendas: rows,
    });
  }),
);

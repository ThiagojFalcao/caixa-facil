import { Router } from 'express';
import { z } from 'zod';
import { query } from '../db.js';
import { config } from '../config.js';
import { asyncHandler } from '../lib/http.js';
import { round2, todayInTimeZone } from '../utils/money.js';

export const relatorioRouter = Router();

const dataSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use o formato YYYY-MM-DD.');

relatorioRouter.get(
  '/dia',
  asyncHandler(async (req, res) => {
    const data = dataSchema.parse(req.query.data || todayInTimeZone(config.timezone));

    const [totaisResult, porFormaResult, topResult, fechamentosResult] = await Promise.all([
      query(
        `SELECT COUNT(*)::int AS qtd_vendas,
                COALESCE(SUM(total), 0)::float8 AS total
         FROM vendas
         WHERE (criado_em AT TIME ZONE $1)::date = $2::date`,
        [config.timezone, data],
      ),
      query(
        `SELECT forma_pagamento,
                COUNT(*)::int AS quantidade,
                COALESCE(SUM(total), 0)::float8 AS total
         FROM vendas
         WHERE (criado_em AT TIME ZONE $1)::date = $2::date
         GROUP BY forma_pagamento
         ORDER BY forma_pagamento`,
        [config.timezone, data],
      ),
      query(
        `SELECT i.nome_produto AS nome,
                SUM(i.quantidade)::int AS quantidade,
                COALESCE(SUM(i.subtotal), 0)::float8 AS total
         FROM venda_itens i
         JOIN vendas v ON v.id = i.venda_id
         WHERE (v.criado_em AT TIME ZONE $1)::date = $2::date
         GROUP BY i.nome_produto
         ORDER BY quantidade DESC, total DESC
         LIMIT 5`,
        [config.timezone, data],
      ),
      query(
        `SELECT COUNT(*)::int AS qtd_fechamentos
         FROM sessoes_caixa
         WHERE status = 'fechada'
           AND (fechada_em AT TIME ZONE $1)::date = $2::date`,
        [config.timezone, data],
      ),
    ]);

    const totais = totaisResult.rows[0];
    const ticketMedio =
      totais.qtd_vendas > 0 ? round2(totais.total / totais.qtd_vendas) : 0;

    res.json({
      data,
      totais: {
        qtd_vendas: totais.qtd_vendas,
        total: totais.total,
        ticket_medio: ticketMedio,
        qtd_fechamentos: fechamentosResult.rows[0].qtd_fechamentos,
      },
      por_forma: porFormaResult.rows,
      top_produtos: topResult.rows,
    });
  }),
);

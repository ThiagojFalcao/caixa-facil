import { Router } from 'express';
import { z } from 'zod';
import { query } from '../db.js';
import { asyncHandler } from '../lib/http.js';
import { ApiError } from '../lib/http.js';
import {
  buscarFechamentoDetalhado,
  serializeSessao,
} from '../services/caixa.js';

export const fechamentosRouter = Router();

const idSchema = z.coerce.number().int().positive();

fechamentosRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const { rows } = await query(
      `SELECT * FROM sessoes_caixa
       WHERE status = 'fechada'
       ORDER BY fechada_em DESC
       LIMIT 50`,
    );

    res.json({
      total: rows.length,
      fechamentos: rows.map(serializeSessao),
    });
  }),
);

fechamentosRouter.get(
  '/:id/export',
  asyncHandler(async (req, res) => {
    const id = idSchema.parse(req.params.id);
    const detalhe = await buscarFechamentoDetalhado(id);

    if (!detalhe) {
      throw new ApiError(404, 'Fechamento não encontrado.');
    }
    if (detalhe.sessao.status !== 'fechada') {
      throw new ApiError(409, 'Este caixa ainda está aberto.');
    }

    const payload = {
      exportado_em: new Date().toISOString(),
      ...detalhe,
    };
    const data = detalhe.sessao.fechada_em
      ? String(detalhe.sessao.fechada_em).slice(0, 10)
      : 'sem-data';
    const arquivo = `fechamento-${id}-${data}.json`;

    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${arquivo}"`);
    res.send(JSON.stringify(payload, null, 2));
  }),
);

fechamentosRouter.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = idSchema.parse(req.params.id);
    const detalhe = await buscarFechamentoDetalhado(id);

    if (!detalhe) {
      throw new ApiError(404, 'Fechamento não encontrado.');
    }
    if (detalhe.sessao.status !== 'fechada') {
      throw new ApiError(409, 'Este caixa ainda está aberto.');
    }

    res.json({ fechamento: detalhe });
  }),
);

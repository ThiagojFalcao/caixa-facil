import { Router } from 'express';
import { z } from 'zod';
import { withTransaction } from '../db.js';
import { asyncHandler } from '../lib/http.js';
import { ApiError } from '../lib/http.js';
import {
  buscarSessaoAberta,
  buscarUltimoFechamento,
  listarMovimentosDaSessao,
  listarVendasDaSessao,
  montarResumo,
  serializeSessao,
} from '../services/caixa.js';
import { decimalString, todayInTimeZone } from '../utils/money.js';

export const caixaRouter = Router();

const abrirSchema = z.object({
  valor_abertura: z.coerce
    .number()
    .min(0, 'O valor de abertura não pode ser negativo.')
    .max(999999.99),
});

const movimentoSchema = z.object({
  tipo: z.enum(['sangria', 'suprimento']),
  valor: z.coerce.number().positive('O valor deve ser maior que zero.').max(999999.99),
  descricao: z.string().trim().max(200).optional().nullable(),
});

const fecharSchema = z.object({
  valor_informado: z.coerce
    .number()
    .min(0, 'O valor informado não pode ser negativo.')
    .max(999999.99),
  observacao: z.string().trim().max(500).optional().nullable(),
});

caixaRouter.get(
  '/caixa/atual',
  asyncHandler(async (req, res) => {
    const sessao = await buscarSessaoAberta();

    if (!sessao) {
      const ultimo = await buscarUltimoFechamento();
      return res.json({
        aberto: false,
        hoje: todayInTimeZone(),
        sessao: null,
        resumo: null,
        ultimo_fechamento: serializeSessao(ultimo),
      });
    }

    const [resumo, movimentos, vendas] = await Promise.all([
      montarResumo(sessao),
      listarMovimentosDaSessao(sessao.id),
      listarVendasDaSessao(sessao.id),
    ]);

    return res.json({
      aberto: true,
      hoje: todayInTimeZone(),
      sessao: serializeSessao(sessao),
      resumo,
      movimentos,
      ultimas_vendas: vendas.slice(0, 5),
      ultimo_fechamento: null,
    });
  }),
);

caixaRouter.post(
  '/caixa/abrir',
  asyncHandler(async (req, res) => {
    const { valor_abertura } = abrirSchema.parse(req.body);

    const sessao = await withTransaction(async (client) => {
      const aberta = await buscarSessaoAberta(client, { forUpdate: true });
      if (aberta) {
        throw new ApiError(409, 'Já existe um caixa aberto.', { sessao_id: aberta.id });
      }

      const { rows } = await client.query(
        `INSERT INTO sessoes_caixa (valor_abertura)
         VALUES ($1)
         RETURNING *`,
        [decimalString(valor_abertura)],
      );
      return rows[0];
    });

    res.status(201).json({ sessao: serializeSessao(sessao) });
  }),
);

caixaRouter.post(
  '/caixa/movimentos',
  asyncHandler(async (req, res) => {
    const { tipo, valor, descricao } = movimentoSchema.parse(req.body);

    const movimento = await withTransaction(async (client) => {
      const sessao = await buscarSessaoAberta(client, { forUpdate: true });
      if (!sessao) {
        throw new ApiError(409, 'Abra o caixa antes de registrar movimentos.');
      }

      const { rows } = await client.query(
        `INSERT INTO movimentos_caixa (sessao_id, tipo, valor, descricao)
         VALUES ($1, $2, $3, $4)
         RETURNING id, tipo, valor::float8 AS valor, descricao, criado_em`,
        [sessao.id, tipo, decimalString(valor), descricao || null],
      );
      return rows[0];
    });

    res.status(201).json({ movimento });
  }),
);

caixaRouter.post(
  '/caixa/fechar',
  asyncHandler(async (req, res) => {
    const { valor_informado, observacao } = fecharSchema.parse(req.body);

    const resultado = await withTransaction(async (client) => {
      const sessao = await buscarSessaoAberta(client, { forUpdate: true });
      if (!sessao) {
        throw new ApiError(409, 'Não há caixa aberto para fechar.');
      }

      const resumo = await montarResumo(sessao, client, valor_informado);

      const { rows } = await client.query(
        `UPDATE sessoes_caixa
         SET status = 'fechada',
             fechada_em = NOW(),
             valor_informado = $2,
             dinheiro_esperado = $3,
             diferenca = $4,
             totais = $5,
             observacao = $6
         WHERE id = $1
         RETURNING *`,
        [
          sessao.id,
          decimalString(valor_informado),
          decimalString(resumo.dinheiro_esperado),
          decimalString(resumo.diferenca),
          JSON.stringify(resumo),
          observacao || null,
        ],
      );

      return { sessao: rows[0], resumo };
    });

    res.json({
      sessao: serializeSessao(resultado.sessao),
      resumo: resultado.resumo,
      mensagem: 'Caixa fechado com sucesso.',
    });
  }),
);

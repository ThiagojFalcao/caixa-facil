import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { query, withTransaction } from '../db.js';
import { asyncHandler } from '../lib/http.js';
import { ApiError } from '../lib/http.js';
import { decimalString, todayInTimeZone } from '../utils/money.js';

export const produtosRouter = Router();

const produtoSchema = z.object({
  nome: z.string().trim().min(2, 'Informe ao menos 2 caracteres.').max(120),
  preco: z.coerce
    .number()
    .positive('O preço deve ser maior que zero.')
    .max(999999.99),
});

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (req, file, callback) => {
    const isJson =
      file.mimetype === 'application/json' ||
      file.originalname.toLowerCase().endsWith('.json');
    if (!isJson) {
      return callback(new ApiError(400, 'Envie um arquivo com extensão .json.'));
    }
    return callback(null, true);
  },
});

const serializar = (row) => ({
  id: row.id,
  nome: row.nome,
  preco: Number(row.preco),
  ativo: row.ativo,
  criado_em: row.criado_em,
});

produtosRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const { rows } = await query(
      `SELECT id, nome, preco, ativo, criado_em
       FROM produtos
       WHERE ativo = TRUE
       ORDER BY nome`,
    );
    res.json({ total: rows.length, produtos: rows.map(serializar) });
  }),
);

produtosRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    const { nome, preco } = produtoSchema.parse(req.body);
    const { rows } = await query(
      `INSERT INTO produtos (nome, preco)
       VALUES ($1, $2)
       RETURNING id, nome, preco, ativo, criado_em`,
      [nome, decimalString(preco)],
    );
    res.status(201).json({ produto: serializar(rows[0]) });
  }),
);

produtosRouter.get(
  '/export',
  asyncHandler(async (req, res) => {
    const { rows } = await query(
      `SELECT nome, preco
       FROM produtos
       WHERE ativo = TRUE
       ORDER BY nome`,
    );

    const payload = {
      exportado_em: new Date().toISOString(),
      total: rows.length,
      produtos: rows.map((row) => ({ nome: row.nome, preco: Number(row.preco) })),
    };

    const arquivo = `produtos-caixa-facil-${todayInTimeZone()}.json`;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${arquivo}"`);
    res.send(JSON.stringify(payload, null, 2));
  }),
);

produtosRouter.post(
  '/import',
  upload.single('file'),
  asyncHandler(async (req, res) => {
    if (!req.file) {
      throw new ApiError(400, 'Envie o arquivo JSON no campo "file" (multipart/form-data).');
    }

    let conteudo;
    try {
      conteudo = JSON.parse(req.file.buffer.toString('utf8'));
    } catch {
      throw new ApiError(400, 'O arquivo enviado não contém um JSON válido.');
    }

    const lista = Array.isArray(conteudo) ? conteudo : conteudo?.produtos;
    if (!Array.isArray(lista) || lista.length === 0) {
      throw new ApiError(
        400,
        'O JSON deve ser uma lista de produtos ou um objeto com a propriedade "produtos".',
      );
    }

    const itens = z
      .array(produtoSchema)
      .max(500, 'Importe no máximo 500 produtos por arquivo.')
      .parse(lista);

    // Última ocorrência do mesmo nome prevalece.
    const unicos = new Map();
    for (const item of itens) {
      unicos.set(item.nome.toLowerCase(), item);
    }

    await withTransaction(async (client) => {
      for (const item of unicos.values()) {
        await client.query(
          `INSERT INTO produtos (nome, preco)
           VALUES ($1, $2)
           ON CONFLICT (nome) DO UPDATE
             SET preco = EXCLUDED.preco, ativo = TRUE`,
          [item.nome, decimalString(item.preco)],
        );
      }
    });

    res.json({
      importados: unicos.size,
      mensagem: `${unicos.size} produto(s) importado(s) com sucesso.`,
    });
  }),
);

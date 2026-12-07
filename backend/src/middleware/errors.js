import { ZodError } from 'zod';
import { ApiError } from '../lib/http.js';

export function notFoundHandler(req, res) {
  res.status(404).json({ erro: 'Rota não encontrada.' });
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) {
    return next(error);
  }

  if (error instanceof ApiError) {
    return res.status(error.status).json({
      erro: error.message,
      ...(error.details ? { detalhes: error.details } : {}),
    });
  }

  if (error instanceof ZodError) {
    return res.status(400).json({
      erro: 'Dados inválidos.',
      detalhes: error.issues.map((issue) => ({
        campo: issue.path.join('.') || 'corpo',
        mensagem: issue.message,
      })),
    });
  }

  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({ erro: 'JSON inválido no corpo da requisição.' });
  }

  if (error.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ erro: 'O arquivo excede o limite de 2 MB.' });
  }

  if (error.code === '23505') {
    return res.status(409).json({ erro: 'Já existe um registro com esses dados.' });
  }

  if (error.code === '23503') {
    return res.status(409).json({ erro: 'O registro está vinculado a outros dados.' });
  }

  console.error('Erro não tratado:', error);
  return res.status(500).json({ erro: 'Erro interno do servidor.' });
}

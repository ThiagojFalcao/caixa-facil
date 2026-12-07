import express from 'express';
import { config } from './config.js';
import { errorHandler, notFoundHandler } from './middleware/errors.js';
import { caixaRouter } from './routes/caixa.js';
import { fechamentosRouter } from './routes/fechamentos.js';
import { healthRouter } from './routes/health.js';
import { produtosRouter } from './routes/produtos.js';
import { relatorioRouter } from './routes/relatorio.js';
import { vendasRouter } from './routes/vendas.js';

export const app = express();

app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use(express.json({ limit: '1mb' }));

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  next();
});

if (config.nodeEnv !== 'test') {
  app.use((req, res, next) => {
    const inicio = Date.now();
    res.on('finish', () => {
      console.log(
        `${req.method} ${req.originalUrl} ${res.statusCode} ${Date.now() - inicio}ms`,
      );
    });
    next();
  });
}

app.get('/api', (req, res) => {
  res.json({
    nome: 'Caixa Fácil API',
    versao: config.version,
    ambiente: config.appEnv,
    health: '/api/health',
  });
});

app.use('/api', healthRouter);
app.use('/api', caixaRouter);
app.use('/api/produtos', produtosRouter);
app.use('/api/vendas', vendasRouter);
app.use('/api/fechamentos', fechamentosRouter);
app.use('/api/relatorio', relatorioRouter);

app.use(notFoundHandler);
app.use(errorHandler);

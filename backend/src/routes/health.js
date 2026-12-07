import { Router } from 'express';
import { pool } from '../db.js';
import { config } from '../config.js';

export const healthRouter = Router();

healthRouter.get('/health', async (req, res) => {
  const base = {
    ambiente: config.appEnv,
    versao: config.version,
    uptime_s: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  };

  try {
    await pool.query('SELECT 1');
    return res.json({ status: 'ok', db: 'ok', ...base });
  } catch (error) {
    console.error('Health check falhou:', error.message);
    return res.status(503).json({ status: 'erro', db: 'erro', ...base });
  }
});

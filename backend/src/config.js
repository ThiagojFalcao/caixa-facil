import 'dotenv/config';

const numberFromEnv = (value, fallback) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

export const config = {
  port: numberFromEnv(process.env.PORT, 3000),
  nodeEnv: process.env.NODE_ENV || 'development',
  appEnv: process.env.APP_ENV || 'local',
  version: process.env.APP_VERSION || 'dev',
  timezone: process.env.TZ || 'America/Sao_Paulo',
  db: {
    host: process.env.DB_HOST || 'localhost',
    port: numberFromEnv(process.env.DB_PORT, 5432),
    database: process.env.DB_NAME || 'caixa_prod',
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'postgres',
  },
};

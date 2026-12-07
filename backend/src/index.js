import { app } from './app.js';
import { config } from './config.js';
import { initDb, pool } from './db.js';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function aguardarBanco(tentativas = 30) {
  for (let tentativa = 1; tentativa <= tentativas; tentativa += 1) {
    try {
      await pool.query('SELECT 1');
      return;
    } catch (error) {
      if (tentativa === tentativas) {
        throw error;
      }
      console.log(
        `Banco indisponível (${tentativa}/${tentativas}): ${error.message}. Nova tentativa em 2s...`,
      );
      await sleep(2000);
    }
  }
}

async function main() {
  await aguardarBanco();
  await initDb();

  const server = app.listen(config.port, '0.0.0.0', () => {
    console.log(
      `Caixa Fácil API [${config.appEnv}] versão ${config.version} em http://0.0.0.0:${config.port}`,
    );
  });

  const encerrar = (sinal) => {
    console.log(`${sinal} recebido. Encerrando...`);
    server.close(async () => {
      await pool.end();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };

  process.on('SIGTERM', () => encerrar('SIGTERM'));
  process.on('SIGINT', () => encerrar('SIGINT'));
}

main().catch((error) => {
  console.error('Falha ao iniciar a API:', error);
  process.exit(1);
});

-- Cria os bancos usados pela aplicação e pelo Zabbix de forma idempotente.
SELECT 'CREATE DATABASE caixa_prod'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'caixa_prod')\gexec

SELECT 'CREATE DATABASE caixa_staging'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'caixa_staging')\gexec

SELECT 'CREATE DATABASE caixa_test'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'caixa_test')\gexec

SELECT 'CREATE DATABASE zabbix'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'zabbix')\gexec

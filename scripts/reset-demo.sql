-- Limpa somente os dados transacionais e produtos de teste do ambiente de demonstração.
-- Uso: docker exec -i caixa-postgres psql -U postgres -d caixa_prod < scripts/reset-demo.sql
TRUNCATE TABLE venda_itens, vendas, movimentos_caixa, sessoes_caixa
  RESTART IDENTITY CASCADE;

DELETE FROM produtos;

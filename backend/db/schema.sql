-- Caixa Fácil — schema idempotente
CREATE TABLE IF NOT EXISTS produtos (
  id SERIAL PRIMARY KEY,
  nome TEXT NOT NULL,
  preco NUMERIC(10, 2) NOT NULL CHECK (preco >= 0),
  ativo BOOLEAN NOT NULL DEFAULT TRUE,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT produtos_nome_unico UNIQUE (nome)
);

CREATE TABLE IF NOT EXISTS sessoes_caixa (
  id SERIAL PRIMARY KEY,
  status TEXT NOT NULL DEFAULT 'aberta' CHECK (status IN ('aberta', 'fechada')),
  valor_abertura NUMERIC(10, 2) NOT NULL CHECK (valor_abertura >= 0),
  aberta_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  fechada_em TIMESTAMPTZ,
  valor_informado NUMERIC(10, 2),
  dinheiro_esperado NUMERIC(10, 2),
  diferenca NUMERIC(10, 2),
  totais JSONB,
  observacao TEXT
);

CREATE UNIQUE INDEX IF NOT EXISTS sessoes_caixa_uma_aberta
  ON sessoes_caixa ((status))
  WHERE status = 'aberta';

CREATE TABLE IF NOT EXISTS vendas (
  id SERIAL PRIMARY KEY,
  sessao_id INTEGER NOT NULL REFERENCES sessoes_caixa (id) ON DELETE RESTRICT,
  forma_pagamento TEXT NOT NULL CHECK (forma_pagamento IN ('dinheiro', 'pix', 'debito', 'credito')),
  total NUMERIC(10, 2) NOT NULL CHECK (total >= 0),
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS venda_itens (
  id SERIAL PRIMARY KEY,
  venda_id INTEGER NOT NULL REFERENCES vendas (id) ON DELETE CASCADE,
  produto_id INTEGER REFERENCES produtos (id) ON DELETE SET NULL,
  nome_produto TEXT NOT NULL,
  preco_unitario NUMERIC(10, 2) NOT NULL CHECK (preco_unitario >= 0),
  quantidade INTEGER NOT NULL CHECK (quantidade > 0),
  subtotal NUMERIC(10, 2) NOT NULL CHECK (subtotal >= 0)
);

CREATE TABLE IF NOT EXISTS movimentos_caixa (
  id SERIAL PRIMARY KEY,
  sessao_id INTEGER NOT NULL REFERENCES sessoes_caixa (id) ON DELETE CASCADE,
  tipo TEXT NOT NULL CHECK (tipo IN ('sangria', 'suprimento')),
  valor NUMERIC(10, 2) NOT NULL CHECK (valor > 0),
  descricao TEXT,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS vendas_sessao_idx ON vendas (sessao_id);
CREATE INDEX IF NOT EXISTS vendas_criado_em_idx ON vendas (criado_em);
CREATE INDEX IF NOT EXISTS venda_itens_venda_idx ON venda_itens (venda_id);
CREATE INDEX IF NOT EXISTS movimentos_sessao_idx ON movimentos_caixa (sessao_id);
CREATE INDEX IF NOT EXISTS sessoes_fechada_em_idx ON sessoes_caixa (fechada_em);

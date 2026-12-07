-- Produtos de demonstração para um café/pequeno comércio
INSERT INTO produtos (nome, preco) VALUES
  ('Café expresso', 5.00),
  ('Pão de queijo', 6.50),
  ('Sanduíche natural', 12.00),
  ('Suco de laranja', 8.00),
  ('Bolo de cenoura', 7.50),
  ('Água mineral', 3.00),
  ('Refrigerante lata', 6.00),
  ('Coxinha', 7.00)
ON CONFLICT (nome) DO NOTHING;

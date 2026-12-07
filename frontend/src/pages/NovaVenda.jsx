import { useEffect, useMemo, useState } from 'react';
import {
  Banknote,
  Check,
  CreditCard,
  Minus,
  Plus,
  QrCode,
  Search,
  ShoppingBag,
  ShoppingCart,
  Trash2,
  Wallet,
} from 'lucide-react';
import { api } from '../api.js';
import {
  formatMoney,
  FORMAS_PAGAMENTO,
  iniciais,
  rotuloForma,
} from '../format.js';
import {
  Badge,
  EmptyState,
  InlineError,
  PageHeader,
  Spinner,
} from '../components/ui.jsx';

const ICONES_FORMA = {
  dinheiro: Banknote,
  pix: QrCode,
  debito: CreditCard,
  credito: Wallet,
};

export default function NovaVenda({ caixa, notify, recarregar, navegar }) {
  const [produtos, setProdutos] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState(null);
  const [busca, setBusca] = useState('');
  const [carrinho, setCarrinho] = useState({});
  const [forma, setForma] = useState('dinheiro');
  const [finalizando, setFinalizando] = useState(false);
  const [erroVenda, setErroVenda] = useState(null);
  const [recibo, setRecibo] = useState(null);

  const aberto = Boolean(caixa?.aberto);

  async function carregarProdutos() {
    setCarregando(true);
    setErro(null);
    try {
      const dados = await api.produtos();
      setProdutos(dados.produtos);
    } catch (error) {
      setErro(error);
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    carregarProdutos();
  }, []);

  const filtrados = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    if (!termo) return produtos;
    return produtos.filter((produto) => produto.nome.toLowerCase().includes(termo));
  }, [produtos, busca]);

  const itens = useMemo(
    () =>
      Object.entries(carrinho)
        .map(([id, quantidade]) => {
          const produto = produtos.find((item) => item.id === Number(id));
          if (!produto) return null;
          return {
            ...produto,
            quantidade,
            subtotal: Number((produto.preco * quantidade).toFixed(2)),
          };
        })
        .filter(Boolean),
    [carrinho, produtos],
  );

  const total = Number(
    itens.reduce((acc, item) => acc + item.subtotal, 0).toFixed(2),
  );
  const quantidadeTotal = itens.reduce((acc, item) => acc + item.quantidade, 0);

  function adicionar(produtoId) {
    setCarrinho((atual) => ({
      ...atual,
      [produtoId]: (atual[produtoId] || 0) + 1,
    }));
    setRecibo(null);
  }

  function alterar(produtoId, delta) {
    setCarrinho((atual) => {
      const nova = (atual[produtoId] || 0) + delta;
      if (nova <= 0) {
        const { [produtoId]: _, ...resto } = atual;
        return resto;
      }
      return { ...atual, [produtoId]: nova };
    });
  }

  function remover(produtoId) {
    setCarrinho((atual) => {
      const { [produtoId]: _, ...resto } = atual;
      return resto;
    });
  }

  async function finalizarVenda() {
    setErroVenda(null);
    if (!aberto) {
      setErroVenda(new Error('Abra o caixa antes de registrar uma venda.'));
      return;
    }
    if (itens.length === 0) {
      setErroVenda(new Error('Adicione ao menos um produto ao carrinho.'));
      return;
    }

    setFinalizando(true);
    try {
      const resposta = await api.criarVenda(
        forma,
        itens.map((item) => ({
          produto_id: item.id,
          quantidade: item.quantidade,
        })),
      );
      setRecibo({ ...resposta.venda, forma_pagamento: forma, total });
      setCarrinho({});
      setForma('dinheiro');
      notify('success', `Venda de ${formatMoney(total)} registrada.`);
      await recarregar();
    } catch (error) {
      setErroVenda(error);
    } finally {
      setFinalizando(false);
    }
  }

  return (
    <div className="stack">
      <PageHeader
        eyebrow="Operação"
        title="Nova venda"
        description="Monte o carrinho, escolha a forma de pagamento e finalize."
        actions={
          aberto ? (
            <Badge tone="success">
              <span className="badge-dot" /> Caixa aberto
            </Badge>
          ) : (
            <Badge tone="danger">
              <span className="badge-dot" /> Caixa fechado
            </Badge>
          )
        }
      />

      {!aberto && (
        <div className="banner banner-warning">
          <Wallet size={20} />
          <div>
            <strong>O caixa está fechado.</strong>
            <span>Abra o caixa para registrar vendas.</span>
          </div>
          <button type="button" className="btn btn-primary btn-small" onClick={() => navegar('caixa')}>
            Ir para o caixa
          </button>
        </div>
      )}

      {recibo && (
        <div className="receipt-card">
          <span className="receipt-check">
            <Check size={22} />
          </span>
          <div className="receipt-content">
            <p className="eyebrow">Venda confirmada</p>
            <h2>Venda #{recibo.id} · {formatMoney(recibo.total)}</h2>
            <p>
              Pagamento em {rotuloForma(recibo.forma_pagamento).toLowerCase()} ·{' '}
              {recibo.itens?.length || 0} item(ns)
            </p>
          </div>
          <button type="button" className="btn btn-primary" onClick={() => setRecibo(null)}>
            <Plus size={17} />
            Nova venda
          </button>
        </div>
      )}

      <div className="sale-layout">
        <section className="stack">
          <div className="search-box">
            <Search size={18} />
            <input
              type="search"
              value={busca}
              onChange={(event) => setBusca(event.target.value)}
              placeholder="Buscar produto por nome…"
            />
          </div>

          {carregando ? (
            <Spinner label="Carregando produtos…" />
          ) : erro ? (
            <InlineError error={erro} onRetry={carregarProdutos} />
          ) : filtrados.length === 0 ? (
            <EmptyState
              icon={ShoppingBag}
              title="Nenhum produto encontrado"
              description={
                produtos.length === 0
                  ? 'Cadastre produtos para começar a vender.'
                  : 'Tente outro termo de busca.'
              }
              action={
                produtos.length === 0 ? (
                  <button type="button" className="btn btn-primary" onClick={() => navegar('produtos')}>
                    Cadastrar produtos
                  </button>
                ) : null
              }
            />
          ) : (
            <div className="product-grid">
              {filtrados.map((produto, indice) => (
                <button
                  key={produto.id}
                  type="button"
                  className="product-card"
                  onClick={() => adicionar(produto.id)}
                  disabled={!aberto}
                >
                  <span className={`product-avatar avatar-${indice % 6}`}>
                    {iniciais(produto.nome)}
                  </span>
                  <span className="product-info">
                    <strong>{produto.nome}</strong>
                    <span>{formatMoney(produto.preco)}</span>
                  </span>
                  <span className="product-add">
                    <Plus size={17} />
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>

        <aside className="cart-card">
          <header className="cart-header">
            <div>
              <h2>Carrinho</h2>
              <p>{quantidadeTotal} item(ns)</p>
            </div>
            <span className="cart-icon">
              <ShoppingCart size={20} />
            </span>
          </header>

          {itens.length === 0 ? (
            <div className="cart-empty">
              <ShoppingCart size={28} />
              <p>Toque em um produto para adicionar.</p>
            </div>
          ) : (
            <ul className="cart-items">
              {itens.map((item) => (
                <li key={item.id}>
                  <div className="cart-item-info">
                    <strong>{item.nome}</strong>
                    <span>{formatMoney(item.preco)}</span>
                  </div>
                  <div className="qty-control">
                    <button type="button" onClick={() => alterar(item.id, -1)} aria-label="Diminuir">
                      <Minus size={14} />
                    </button>
                    <span>{item.quantidade}</span>
                    <button type="button" onClick={() => alterar(item.id, 1)} aria-label="Aumentar">
                      <Plus size={14} />
                    </button>
                  </div>
                  <b>{formatMoney(item.subtotal)}</b>
                  <button
                    type="button"
                    className="cart-remove"
                    onClick={() => remover(item.id)}
                    aria-label={`Remover ${item.nome}`}
                  >
                    <Trash2 size={15} />
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div className="cart-total">
            <span>Total</span>
            <strong>{formatMoney(total)}</strong>
          </div>

          <div className="payment-picker">
            <span className="field-label">Forma de pagamento</span>
            <div className="payment-options">
              {FORMAS_PAGAMENTO.map((opcao) => {
                const Icone = ICONES_FORMA[opcao.valor];
                return (
                  <button
                    key={opcao.valor}
                    type="button"
                    className={forma === opcao.valor ? 'active' : ''}
                    onClick={() => setForma(opcao.valor)}
                  >
                    <Icone size={17} />
                    {opcao.rotulo}
                  </button>
                );
              })}
            </div>
          </div>

          <InlineError error={erroVenda} />

          <button
            type="button"
            className="btn btn-primary btn-full btn-large"
            onClick={finalizarVenda}
            disabled={finalizando || itens.length === 0 || !aberto}
          >
            {finalizando ? 'Finalizando…' : `Finalizar venda · ${formatMoney(total)}`}
          </button>
          <p className="cart-footnote">
            O valor é calculado com os preços atuais do catálogo.
          </p>
        </aside>
      </div>
    </div>
  );
}

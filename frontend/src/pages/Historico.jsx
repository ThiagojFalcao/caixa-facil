import { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  CalendarDays,
  Download,
  Eye,
  History,
  ReceiptText,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { api } from '../api.js';
import {
  formatDateTime,
  formatMoney,
  rotuloForma,
} from '../format.js';
import {
  Badge,
  EmptyState,
  InlineError,
  Modal,
  PageHeader,
  Spinner,
  StatCard,
} from '../components/ui.jsx';

function BadgeDiferenca({ valor }) {
  const diferenca = Number(valor || 0);
  if (diferenca === 0) return <Badge tone="success">Sem diferença</Badge>;
  return (
    <Badge tone={diferenca > 0 ? 'warning' : 'danger'}>
      {diferenca > 0 ? 'Sobra' : 'Falta'} de {formatMoney(Math.abs(diferenca))}
    </Badge>
  );
}

export default function Historico() {
  const [fechamentos, setFechamentos] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState(null);
  const [detalheId, setDetalheId] = useState(null);
  const [detalhe, setDetalhe] = useState(null);
  const [carregandoDetalhe, setCarregandoDetalhe] = useState(false);
  const [erroDetalhe, setErroDetalhe] = useState(null);

  async function carregarFechamentos() {
    setCarregando(true);
    setErro(null);
    try {
      const dados = await api.fechamentos();
      setFechamentos(dados.fechamentos);
    } catch (error) {
      setErro(error);
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    carregarFechamentos();
  }, []);

  useEffect(() => {
    if (!detalheId) {
      setDetalhe(null);
      return;
    }
    let ativo = true;
    setCarregandoDetalhe(true);
    setErroDetalhe(null);
    api
      .fechamento(detalheId)
      .then((dados) => {
        if (ativo) setDetalhe(dados.fechamento);
      })
      .catch((error) => {
        if (ativo) setErroDetalhe(error);
      })
      .finally(() => {
        if (ativo) setCarregandoDetalhe(false);
      });
    return () => {
      ativo = false;
    };
  }, [detalheId]);

  const totais = useMemo(() => {
    const somaVendas = fechamentos.reduce(
      (acc, item) => acc + Number(item.totais?.total_vendas || 0),
      0,
    );
    const somaDiferencas = fechamentos.reduce(
      (acc, item) => acc + Math.abs(Number(item.diferenca || 0)),
      0,
    );
    return { somaVendas, somaDiferencas };
  }, [fechamentos]);

  return (
    <div className="stack">
      <PageHeader
        eyebrow="Fechamentos"
        title="Histórico"
        description="Consulte as sessões encerradas, confira diferenças e baixe os relatórios."
      />

      <div className="stats-grid stats-grid-3">
        <StatCard
          label="Fechamentos"
          value={fechamentos.length}
          hint="Sessões encerradas"
          icon={History}
          tone="green"
        />
        <StatCard
          label="Vendas acumuladas"
          value={formatMoney(totais.somaVendas)}
          hint="Somente sessões listadas"
          icon={TrendingUp}
          tone="blue"
        />
        <StatCard
          label="Diferenças absolutas"
          value={formatMoney(totais.somaDiferencas)}
          hint="Sobra + falta"
          icon={Wallet}
          tone="orange"
        />
      </div>

      <section className="panel">
        {carregando ? (
          <Spinner />
        ) : erro ? (
          <InlineError error={erro} onRetry={carregarFechamentos} />
        ) : fechamentos.length === 0 ? (
          <EmptyState
            icon={CalendarDays}
            title="Nenhum fechamento registrado"
            description="Feche um caixa para que o histórico comece a ser preenchido."
          />
        ) : (
          <div className="history-table">
            <div className="history-head">
              <span>Fechamento</span>
              <span>Vendas</span>
              <span>Esperado</span>
              <span>Contado</span>
              <span>Diferença</span>
              <span />
            </div>
            {fechamentos.map((item) => (
              <div key={item.id} className="history-row">
                <span className="history-date">
                  <strong>#{item.id}</strong>
                  <small>{formatDateTime(item.fechada_em)}</small>
                </span>
                <span>{formatMoney(item.totais?.total_vendas)}</span>
                <span>{formatMoney(item.dinheiro_esperado)}</span>
                <span>{formatMoney(item.valor_informado)}</span>
                <span>
                  <BadgeDiferenca valor={item.diferenca} />
                </span>
                <span className="history-actions">
                  <button
                    type="button"
                    className="icon-button"
                    onClick={() => setDetalheId(item.id)}
                    aria-label={`Ver detalhes do fechamento ${item.id}`}
                  >
                    <Eye size={17} />
                  </button>
                  <a
                    className="icon-button"
                    href={api.urlExportarFechamento(item.id)}
                    download
                    aria-label={`Exportar fechamento ${item.id}`}
                  >
                    <Download size={17} />
                  </a>
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      <Modal
        open={Boolean(detalheId)}
        onClose={() => setDetalheId(null)}
        title={detalhe ? `Fechamento #${detalhe.sessao.id}` : 'Fechamento'}
        subtitle={detalhe ? formatDateTime(detalhe.sessao.fechada_em) : undefined}
        size="lg"
        footer={
          detalhe && (
            <a
              className="btn btn-primary"
              href={api.urlExportarFechamento(detalhe.sessao.id)}
              download
            >
              <Download size={17} />
              Exportar JSON
            </a>
          )
        }
      >
        {carregandoDetalhe ? (
          <Spinner label="Carregando detalhes…" />
        ) : erroDetalhe ? (
          <InlineError error={erroDetalhe} />
        ) : detalhe ? (
          <div className="stack-sm">
            <div className="detail-summary">
              <div>
                <span>Fundo de troco</span>
                <strong>{formatMoney(detalhe.sessao.valor_abertura)}</strong>
              </div>
              <div>
                <span>Vendas</span>
                <strong>{formatMoney(detalhe.sessao.totais?.total_vendas)}</strong>
              </div>
              <div>
                <span>Dinheiro esperado</span>
                <strong>{formatMoney(detalhe.sessao.dinheiro_esperado)}</strong>
              </div>
              <div>
                <span>Dinheiro contado</span>
                <strong>{formatMoney(detalhe.sessao.valor_informado)}</strong>
              </div>
              <div>
                <span>Diferença</span>
                <BadgeDiferenca valor={detalhe.sessao.diferenca} />
              </div>
            </div>

            <h3 className="section-title">
              <ReceiptText size={17} /> Vendas ({detalhe.vendas.length})
            </h3>
            {detalhe.vendas.length === 0 ? (
              <p className="muted">Nenhuma venda nesta sessão.</p>
            ) : (
              <ul className="detail-sales">
                {detalhe.vendas.map((venda) => (
                  <li key={venda.id}>
                    <div>
                      <strong>Venda #{venda.id}</strong>
                      <span>
                        {venda.itens.map((item) => `${item.quantidade}× ${item.nome}`).join(', ')}
                      </span>
                    </div>
                    <div className="detail-sale-meta">
                      <Badge tone="neutral">{rotuloForma(venda.forma_pagamento)}</Badge>
                      <b>{formatMoney(venda.total)}</b>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            <h3 className="section-title">
              <ArrowUpRight size={17} /> Movimentos ({detalhe.movimentos.length})
            </h3>
            {detalhe.movimentos.length === 0 ? (
              <p className="muted">Nenhuma sangria ou suprimento.</p>
            ) : (
              <ul className="detail-movements">
                {detalhe.movimentos.map((movimento) => (
                  <li key={movimento.id}>
                    <span>
                      {movimento.tipo === 'sangria' ? 'Sangria' : 'Suprimento'}
                      {movimento.descricao ? ` · ${movimento.descricao}` : ''}
                    </span>
                    <b>{formatMoney(movimento.valor)}</b>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : null}
      </Modal>
    </div>
  );
}

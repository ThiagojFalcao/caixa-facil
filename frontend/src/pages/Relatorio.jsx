import { useEffect, useState } from 'react';
import {
  CalendarDays,
  Printer,
  ReceiptText,
  ShoppingBag,
  TrendingUp,
  Trophy,
} from 'lucide-react';
import { api } from '../api.js';
import {
  formatMoney,
  rotuloForma,
  todayISO,
} from '../format.js';
import {
  EmptyState,
  InlineError,
  PageHeader,
  ProgressBar,
  Spinner,
  StatCard,
} from '../components/ui.jsx';

export default function Relatorio() {
  const [data, setData] = useState(todayISO());
  const [relatorio, setRelatorio] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState(null);

  async function carregarRelatorio(dia = data) {
    setCarregando(true);
    setErro(null);
    try {
      const dados = await api.relatorio(dia);
      setRelatorio(dados);
    } catch (error) {
      setErro(error);
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    carregarRelatorio(data);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  const totais = relatorio?.totais;
  const maiorTop = Math.max(
    1,
    ...(relatorio?.top_produtos || []).map((item) => Number(item.quantidade)),
  );

  return (
    <div className="stack">
      <PageHeader
        eyebrow="Análise"
        title="Relatório do dia"
        description="Acompanhe faturamento, ticket médio e os produtos que mais saíram."
        actions={
          <>
            <label className="date-picker">
              <CalendarDays size={17} />
              <input
                type="date"
                value={data}
                max={todayISO()}
                onChange={(event) => setData(event.target.value)}
              />
            </label>
            <button type="button" className="btn btn-ghost" onClick={() => window.print()}>
              <Printer size={17} />
              Imprimir
            </button>
          </>
        }
      />

      <InlineError error={erro} onRetry={() => carregarRelatorio(data)} />

      {carregando ? (
        <Spinner label="Calculando o relatório…" />
      ) : (
        <>
          <div className="stats-grid">
            <StatCard
              label="Faturamento"
              value={formatMoney(totais?.total)}
              hint={`${totais?.qtd_vendas ?? 0} venda(s) no dia`}
              icon={TrendingUp}
              tone="green"
            />
            <StatCard
              label="Ticket médio"
              value={formatMoney(totais?.ticket_medio)}
              hint="Valor médio por venda"
              icon={ShoppingBag}
              tone="blue"
            />
            <StatCard
              label="Fechamentos"
              value={totais?.qtd_fechamentos ?? 0}
              hint="Sessões encerradas no dia"
              icon={ReceiptText}
              tone="orange"
            />
            <StatCard
              label="Formas de pagamento"
              value={relatorio?.por_forma?.length ?? 0}
              hint="Meios utilizados"
              icon={Trophy}
            />
          </div>

          <div className="two-column">
            <section className="panel">
              <div className="panel-header">
                <div>
                  <h2>Por forma de pagamento</h2>
                  <p>Como os clientes pagaram neste dia.</p>
                </div>
              </div>
              {relatorio?.por_forma?.length ? (
                <div className="payment-list">
                  {relatorio.por_forma.map((forma) => (
                    <div key={forma.forma_pagamento} className="payment-row">
                      <div className="payment-row-top">
                        <span>
                          {rotuloForma(forma.forma_pagamento)}
                          <small> · {forma.quantidade} venda(s)</small>
                        </span>
                        <strong>{formatMoney(forma.total)}</strong>
                      </div>
                      <ProgressBar
                        value={Number(forma.total)}
                        max={Number(totais?.total || 0)}
                        tone={forma.forma_pagamento === 'dinheiro' ? 'accent' : 'green'}
                      />
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState
                  icon={ShoppingBag}
                  title="Sem vendas neste dia"
                  description="Escolha outra data ou registre uma venda."
                />
              )}
            </section>

            <section className="panel">
              <div className="panel-header">
                <div>
                  <h2>Produtos mais vendidos</h2>
                  <p>Top 5 por quantidade.</p>
                </div>
                <Trophy size={22} className="panel-icon" />
              </div>
              {relatorio?.top_produtos?.length ? (
                <ol className="top-products">
                  {relatorio.top_produtos.map((produto, indice) => (
                    <li key={produto.nome}>
                      <span className="top-position">{indice + 1}</span>
                      <div className="top-info">
                        <div className="top-info-row">
                          <strong>{produto.nome}</strong>
                          <span>
                            {produto.quantidade} un · {formatMoney(produto.total)}
                          </span>
                        </div>
                        <ProgressBar
                          value={Number(produto.quantidade)}
                          max={maiorTop}
                          tone={indice === 0 ? 'accent' : 'green'}
                        />
                      </div>
                    </li>
                  ))}
                </ol>
              ) : (
                <EmptyState
                  icon={Trophy}
                  title="Nenhum produto vendido"
                  description="O ranking aparece quando houver vendas no dia."
                />
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}

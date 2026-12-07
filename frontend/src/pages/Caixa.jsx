import { useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  CalendarClock,
  CircleDollarSign,
  Clock3,
  LockKeyhole,
  Plus,
  ReceiptText,
  ShoppingBasket,
  TrendingUp,
  UnlockKeyhole,
  Wallet,
} from 'lucide-react';
import { api } from '../api.js';
import {
  formatDateTime,
  formatLongDate,
  formatMoney,
  FORMAS_PAGAMENTO,
  parseMoney,
  rotuloForma,
} from '../format.js';
import {
  Badge,
  EmptyState,
  InlineError,
  Modal,
  MoneyInput,
  PageHeader,
  ProgressBar,
  Spinner,
  StatCard,
} from '../components/ui.jsx';

export default function Caixa({ caixa, carregando, erro, recarregar, notify, navegar }) {
  const [valorAbertura, setValorAbertura] = useState('100,00');
  const [abrindo, setAbrindo] = useState(false);
  const [modalFechar, setModalFechar] = useState(false);
  const [modalMovimento, setModalMovimento] = useState(false);
  const [valorInformado, setValorInformado] = useState('');
  const [observacao, setObservacao] = useState('');
  const [tipoMovimento, setTipoMovimento] = useState('sangria');
  const [valorMovimento, setValorMovimento] = useState('');
  const [descricaoMovimento, setDescricaoMovimento] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [erroForm, setErroForm] = useState(null);

  const aberto = Boolean(caixa?.aberto);
  const resumo = caixa?.resumo;
  const sessao = caixa?.sessao;
  const ultimo = caixa?.ultimo_fechamento;
  const esperado = Number(resumo?.dinheiro_esperado || 0);
  const diferencaPrevista =
    valorInformado.trim() === '' ? null : parseMoney(valorInformado) - esperado;

  async function abrirCaixa(event) {
    event.preventDefault();
    setErroForm(null);
    setAbrindo(true);
    try {
      await api.abrirCaixa(parseMoney(valorAbertura));
      notify('success', 'Caixa aberto. Bom trabalho!');
      setValorAbertura('100,00');
      await recarregar();
    } catch (error) {
      setErroForm(error);
    } finally {
      setAbrindo(false);
    }
  }

  async function fecharCaixa(event) {
    event.preventDefault();
    setErroForm(null);
    setSalvando(true);
    try {
      const resultado = await api.fecharCaixa(parseMoney(valorInformado), observacao);
      const diferenca = Number(resultado.resumo.diferenca || 0);
      if (diferenca === 0) {
        notify('success', 'Caixa fechado sem diferença. Excelente!');
      } else {
        notify(
          diferenca > 0 ? 'warning' : 'error',
          `Caixa fechado com ${formatMoney(Math.abs(diferenca))} de ${
            diferenca > 0 ? 'sobra' : 'falta'
          }.`,
        );
      }
      setModalFechar(false);
      setValorInformado('');
      setObservacao('');
      await recarregar();
    } catch (error) {
      setErroForm(error);
    } finally {
      setSalvando(false);
    }
  }

  async function registrarMovimento(event) {
    event.preventDefault();
    setErroForm(null);
    setSalvando(true);
    try {
      await api.registrarMovimento(
        tipoMovimento,
        parseMoney(valorMovimento),
        descricaoMovimento,
      );
      notify(
        'success',
        `${tipoMovimento === 'sangria' ? 'Sangria' : 'Suprimento'} registrado.`,
      );
      setModalMovimento(false);
      setValorMovimento('');
      setDescricaoMovimento('');
      await recarregar();
    } catch (error) {
      setErroForm(error);
    } finally {
      setSalvando(false);
    }
  }

  if (carregando && !caixa) {
    return (
      <div className="stack">
        <PageHeader eyebrow="Operação" title="Caixa" />
        <Spinner label="Consultando o caixa…" />
      </div>
    );
  }

  return (
    <div className="stack">
      <PageHeader
        eyebrow="Operação"
        title="Caixa"
        description={formatLongDate()}
        actions={
          aberto ? (
            <Badge tone="success">
              <span className="badge-dot" /> Caixa aberto
            </Badge>
          ) : (
            <Badge tone="neutral">
              <span className="badge-dot" /> Caixa fechado
            </Badge>
          )
        }
      />

      <InlineError error={erro} onRetry={recarregar} />

      {aberto ? (
        <>
          <section className="caixa-hero">
            <div className="caixa-hero-main">
              <p className="eyebrow light">Dinheiro esperado na gaveta</p>
              <strong className="caixa-hero-value">{formatMoney(esperado)}</strong>
              <p className="caixa-hero-sub">
                <Clock3 size={15} />
                Aberto em {formatDateTime(sessao?.aberta_em)} · fundo de{' '}
                {formatMoney(sessao?.valor_abertura)}
              </p>
            </div>
            <div className="caixa-hero-actions">
              <button type="button" className="btn btn-accent" onClick={() => navegar('venda')}>
                <ShoppingBasket size={18} />
                Registrar venda
              </button>
              <button
                type="button"
                className="btn btn-outline-light"
                onClick={() => {
                  setErroForm(null);
                  setModalFechar(true);
                }}
              >
                <LockKeyhole size={18} />
                Fechar caixa
              </button>
            </div>
            <div className="caixa-hero-orbit orbit-one" />
            <div className="caixa-hero-orbit orbit-two" />
          </section>

          <div className="stats-grid">
            <StatCard
              label="Vendas da sessão"
              value={formatMoney(resumo?.total_vendas)}
              hint={`${resumo?.qtd_vendas ?? 0} venda(s) registrada(s)`}
              icon={TrendingUp}
              tone="green"
            />
            <StatCard
              label="Sangrias"
              value={formatMoney(resumo?.total_sangrias)}
              hint="Retiradas da gaveta"
              icon={ArrowUpRight}
              tone="orange"
            />
            <StatCard
              label="Suprimentos"
              value={formatMoney(resumo?.total_suprimentos)}
              hint="Reforços de caixa"
              icon={ArrowDownLeft}
              tone="blue"
            />
            <StatCard
              label="Fundo de troco"
              value={formatMoney(sessao?.valor_abertura)}
              hint="Valor informado na abertura"
              icon={Wallet}
            />
          </div>

          <div className="two-column">
            <section className="panel">
              <div className="panel-header">
                <div>
                  <h2>Vendas por forma de pagamento</h2>
                  <p>Distribuição do faturamento desta sessão.</p>
                </div>
                <CircleDollarSign size={22} className="panel-icon" />
              </div>
              <div className="payment-list">
                {FORMAS_PAGAMENTO.map((forma) => {
                  const valor = Number(resumo?.por_forma?.[forma.valor] || 0);
                  return (
                    <div key={forma.valor} className="payment-row">
                      <div className="payment-row-top">
                        <span>{forma.rotulo}</span>
                        <strong>{formatMoney(valor)}</strong>
                      </div>
                      <ProgressBar
                        value={valor}
                        max={Number(resumo?.total_vendas || 0)}
                        tone={forma.valor === 'dinheiro' ? 'accent' : 'green'}
                      />
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="panel">
              <div className="panel-header">
                <div>
                  <h2>Movimentos recentes</h2>
                  <p>Sangrias e suprimentos desta sessão.</p>
                </div>
                <button
                  type="button"
                  className="btn btn-ghost btn-small"
                  onClick={() => {
                    setErroForm(null);
                    setModalMovimento(true);
                  }}
                >
                  <Plus size={15} />
                  Novo
                </button>
              </div>
              {caixa.movimentos?.length ? (
                <ul className="movement-list">
                  {caixa.movimentos.slice(0, 5).map((movimento) => (
                    <li key={movimento.id}>
                      <span className={`movement-icon ${movimento.tipo}`}>
                        {movimento.tipo === 'sangria' ? (
                          <ArrowUpRight size={16} />
                        ) : (
                          <ArrowDownLeft size={16} />
                        )}
                      </span>
                      <div>
                        <strong>
                          {movimento.tipo === 'sangria' ? 'Sangria' : 'Suprimento'}
                        </strong>
                        <span>
                          {movimento.descricao || 'Sem descrição'} ·{' '}
                          {formatDateTime(movimento.criado_em)}
                        </span>
                      </div>
                      <b>{formatMoney(movimento.valor)}</b>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState
                  icon={Banknote}
                  title="Nenhum movimento"
                  description="Registre uma sangria ou suprimento quando precisar."
                />
              )}
            </section>
          </div>

          <section className="panel">
            <div className="panel-header">
              <div>
                <h2>Últimas vendas</h2>
                <p>As cinco vendas mais recentes da sessão.</p>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-small"
                onClick={() => navegar('relatorio')}
              >
                Ver relatório
              </button>
            </div>
            {caixa.ultimas_vendas?.length ? (
              <div className="sale-list">
                {caixa.ultimas_vendas.map((venda) => (
                  <div key={venda.id} className="sale-row">
                    <span className="sale-icon">
                      <ReceiptText size={17} />
                    </span>
                    <div>
                      <strong>Venda #{venda.id}</strong>
                      <span>
                        {venda.itens?.length || 0} item(ns) · {rotuloForma(venda.forma_pagamento)} ·{' '}
                        {formatDateTime(venda.criado_em)}
                      </span>
                    </div>
                    <b>{formatMoney(venda.total)}</b>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={ShoppingBasket}
                title="Ainda não há vendas"
                description="A primeira venda do dia aparece aqui."
                action={
                  <button type="button" className="btn btn-primary" onClick={() => navegar('venda')}>
                    Registrar primeira venda
                  </button>
                }
              />
            )}
          </section>
        </>
      ) : (
        <div className="closed-layout">
          <section className="closed-hero">
            <span className="closed-icon">
              <UnlockKeyhole size={30} />
            </span>
            <p className="eyebrow">Tudo pronto para começar</p>
            <h2>Abra o caixa e comece o dia</h2>
            <p>
              Informe o fundo de troco para que o Caixa Fácil calcule o dinheiro esperado
              no fechamento.
            </p>
            <form className="open-form" onSubmit={abrirCaixa}>
              <label className="field">
                <span className="field-label">Fundo de troco</span>
                <MoneyInput value={valorAbertura} onChange={setValorAbertura} />
              </label>
              <button type="submit" className="btn btn-primary btn-large" disabled={abrindo}>
                <UnlockKeyhole size={18} />
                {abrindo ? 'Abrindo…' : 'Abrir caixa'}
              </button>
            </form>
            <InlineError error={erroForm} />
          </section>

          <section className="panel last-closing">
            <div className="panel-header">
              <div>
                <h2>Último fechamento</h2>
                <p>Resumo da sessão anterior.</p>
              </div>
              <CalendarClock size={22} className="panel-icon" />
            </div>
            {ultimo ? (
              <div className="closing-summary">
                <div className="closing-date">
                  <span>{formatDateTime(ultimo.fechada_em)}</span>
                  <Badge tone={Number(ultimo.diferenca) === 0 ? 'success' : 'warning'}>
                    {Number(ultimo.diferenca) === 0
                      ? 'Sem diferença'
                      : `${Number(ultimo.diferenca) > 0 ? 'Sobra' : 'Falta'} de ${formatMoney(
                          Math.abs(Number(ultimo.diferenca)),
                        )}`}
                  </Badge>
                </div>
                <dl className="summary-grid">
                  <div>
                    <dt>Vendas</dt>
                    <dd>{formatMoney(ultimo.totais?.total_vendas)}</dd>
                  </div>
                  <div>
                    <dt>Dinheiro esperado</dt>
                    <dd>{formatMoney(ultimo.dinheiro_esperado)}</dd>
                  </div>
                  <div>
                    <dt>Dinheiro contado</dt>
                    <dd>{formatMoney(ultimo.valor_informado)}</dd>
                  </div>
                </dl>
                <button
                  type="button"
                  className="btn btn-ghost btn-small"
                  onClick={() => navegar('historico')}
                >
                  Ver histórico completo
                </button>
              </div>
            ) : (
              <EmptyState
                icon={CalendarClock}
                title="Nenhum fechamento ainda"
                description="Quando você fechar o primeiro caixa, o resumo aparece aqui."
              />
            )}
          </section>
        </div>
      )}

      <Modal
        open={modalFechar}
        onClose={() => setModalFechar(false)}
        title="Fechar caixa"
        subtitle="Confira o dinheiro da gaveta antes de confirmar."
        footer={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setModalFechar(false)}>
              Cancelar
            </button>
            <button
              type="submit"
              form="form-fechar"
              className="btn btn-primary"
              disabled={salvando || valorInformado.trim() === ''}
            >
              <LockKeyhole size={17} />
              {salvando ? 'Fechando…' : 'Confirmar fechamento'}
            </button>
          </>
        }
      >
        <form id="form-fechar" className="stack-sm" onSubmit={fecharCaixa}>
          <div className="expected-box">
            <span>Dinheiro esperado</span>
            <strong>{formatMoney(esperado)}</strong>
            <small>
              Fundo + vendas em dinheiro + suprimentos − sangrias
            </small>
          </div>
          <label className="field">
            <span className="field-label">Dinheiro contado na gaveta</span>
            <MoneyInput
              value={valorInformado}
              onChange={setValorInformado}
              autoFocus
            />
          </label>
          {diferencaPrevista !== null && (
            <div
              className={`difference-preview ${
                diferencaPrevista === 0
                  ? 'ok'
                  : diferencaPrevista > 0
                    ? 'warn'
                    : 'bad'
              }`}
            >
              <span>Diferença</span>
              <strong>
                {diferencaPrevista === 0
                  ? 'Sem diferença'
                  : `${diferencaPrevista > 0 ? '+' : '−'} ${formatMoney(
                      Math.abs(diferencaPrevista),
                    )}`}
              </strong>
            </div>
          )}
          <label className="field">
            <span className="field-label">Observação (opcional)</span>
            <textarea
              rows={3}
              value={observacao}
              onChange={(event) => setObservacao(event.target.value)}
              placeholder="Ex.: conferido por Maria"
              maxLength={500}
            />
          </label>
          <InlineError error={erroForm} />
        </form>
      </Modal>

      <Modal
        open={modalMovimento}
        onClose={() => setModalMovimento(false)}
        title="Novo movimento"
        subtitle="Registre uma retirada ou um reforço de caixa."
        footer={
          <>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setModalMovimento(false)}
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="form-movimento"
              className="btn btn-primary"
              disabled={salvando || valorMovimento.trim() === ''}
            >
              {salvando ? 'Salvando…' : 'Registrar movimento'}
            </button>
          </>
        }
      >
        <form id="form-movimento" className="stack-sm" onSubmit={registrarMovimento}>
          <div className="segmented">
            <button
              type="button"
              className={tipoMovimento === 'sangria' ? 'active' : ''}
              onClick={() => setTipoMovimento('sangria')}
            >
              <ArrowUpRight size={16} />
              Sangria
            </button>
            <button
              type="button"
              className={tipoMovimento === 'suprimento' ? 'active' : ''}
              onClick={() => setTipoMovimento('suprimento')}
            >
              <ArrowDownLeft size={16} />
              Suprimento
            </button>
          </div>
          <label className="field">
            <span className="field-label">Valor</span>
            <MoneyInput value={valorMovimento} onChange={setValorMovimento} autoFocus />
          </label>
          <label className="field">
            <span className="field-label">Descrição (opcional)</span>
            <input
              type="text"
              value={descricaoMovimento}
              onChange={(event) => setDescricaoMovimento(event.target.value)}
              placeholder="Ex.: retirada para depósito"
              maxLength={200}
            />
          </label>
          <InlineError error={erroForm} />
        </form>
      </Modal>
    </div>
  );
}

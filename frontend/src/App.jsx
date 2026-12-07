import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Coins,
  History,
  Info,
  Package,
  ShoppingBasket,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import { api } from './api.js';
import Caixa from './pages/Caixa.jsx';
import Historico from './pages/Historico.jsx';
import NovaVenda from './pages/NovaVenda.jsx';
import Produtos from './pages/Produtos.jsx';
import Relatorio from './pages/Relatorio.jsx';

const NAV = [
  { id: 'caixa', rotulo: 'Caixa', icone: Wallet },
  { id: 'venda', rotulo: 'Nova venda', icone: ShoppingBasket },
  { id: 'produtos', rotulo: 'Produtos', icone: Package },
  { id: 'historico', rotulo: 'Histórico', icone: History },
  { id: 'relatorio', rotulo: 'Relatório', icone: BarChart3 },
];

const TOAST_ICONS = {
  success: CheckCircle2,
  error: XCircle,
  warning: AlertTriangle,
  info: Info,
};

export default function App() {
  const [pagina, setPagina] = useState('caixa');
  const [caixa, setCaixa] = useState(null);
  const [carregandoCaixa, setCarregandoCaixa] = useState(true);
  const [erroCaixa, setErroCaixa] = useState(null);
  const [health, setHealth] = useState(null);
  const [online, setOnline] = useState(false);
  const [toast, setToast] = useState(null);

  const carregarCaixa = useCallback(async () => {
    setErroCaixa(null);
    try {
      const dados = await api.caixaAtual();
      setCaixa(dados);
      setOnline(true);
    } catch (error) {
      setErroCaixa(error);
      setOnline(false);
    } finally {
      setCarregandoCaixa(false);
    }
  }, []);

  useEffect(() => {
    carregarCaixa();
  }, [carregarCaixa]);

  useEffect(() => {
    let ativo = true;
    async function verificarSaude() {
      try {
        const dados = await api.health();
        if (ativo) {
          setHealth(dados);
          setOnline(true);
        }
      } catch {
        if (ativo) setOnline(false);
      }
    }
    verificarSaude();
    const intervalo = setInterval(verificarSaude, 30_000);
    return () => {
      ativo = false;
      clearInterval(intervalo);
    };
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(timer);
  }, [toast]);

  const notify = useCallback((tone, message) => {
    setToast({ tone, message, id: Date.now() });
  }, []);

  function navegar(destino) {
    setPagina(destino);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const IconeToast = toast ? TOAST_ICONS[toast.tone] || Info : Info;

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark">
            <Coins size={24} strokeWidth={1.9} />
          </span>
          <div className="brand-text">
            <strong>Caixa Fácil</strong>
            <span>fechamento sem sustos</span>
          </div>
        </div>

        <nav className="nav" aria-label="Navegação principal">
          {NAV.map((item) => {
            const Icone = item.icone;
            return (
              <button
                key={item.id}
                type="button"
                className={`nav-item ${pagina === item.id ? 'active' : ''}`}
                onClick={() => navegar(item.id)}
              >
                <Icone size={19} strokeWidth={1.8} />
                <span>{item.rotulo}</span>
              </button>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <div className={`health-pill ${online ? 'online' : 'offline'}`}>
            <span className="health-dot" />
            {online ? 'API online' : 'API offline'}
          </div>
          <span className="api-version">
            {health ? `${health.ambiente} · v${health.versao}` : 'conectando…'}
          </span>
          <span className="sidebar-note">Projeto DevOps · 2026</span>
        </div>
      </aside>

      <main className="main">
        <div className="mobile-brand">
          <span className="brand-mark small">
            <Coins size={20} />
          </span>
          <strong>Caixa Fácil</strong>
          <span className={`health-dot ${online ? 'online' : 'offline'}`} />
        </div>

        <div className="content">
          {pagina === 'caixa' && (
            <Caixa
              caixa={caixa}
              carregando={carregandoCaixa}
              erro={erroCaixa}
              recarregar={carregarCaixa}
              notify={notify}
              navegar={navegar}
            />
          )}
          {pagina === 'venda' && (
            <NovaVenda
              caixa={caixa}
              notify={notify}
              recarregar={carregarCaixa}
              navegar={navegar}
            />
          )}
          {pagina === 'produtos' && <Produtos notify={notify} />}
          {pagina === 'historico' && <Historico />}
          {pagina === 'relatorio' && <Relatorio />}
        </div>

        <footer className="app-footer">
          <span>Caixa Fácil · controle de caixa para pequenos negócios</span>
          <span>Docker · AWS · Zabbix · Grafana · Postman</span>
        </footer>
      </main>

      {toast && (
        <div className={`toast toast-${toast.tone}`} role="status" key={toast.id}>
          <IconeToast size={20} />
          <span>{toast.message}</span>
          <button type="button" onClick={() => setToast(null)} aria-label="Fechar aviso">
            <X size={16} />
          </button>
        </div>
      )}
    </div>
  );
}

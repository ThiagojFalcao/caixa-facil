import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  FileJson,
  Package,
  Plus,
  Search,
  Upload,
} from 'lucide-react';
import { api } from '../api.js';
import { formatDate, formatMoney, iniciais, parseMoney } from '../format.js';
import {
  EmptyState,
  InlineError,
  MoneyInput,
  PageHeader,
  Spinner,
} from '../components/ui.jsx';

export default function Produtos({ notify }) {
  const [produtos, setProdutos] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState(null);
  const [busca, setBusca] = useState('');
  const [nome, setNome] = useState('');
  const [preco, setPreco] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [erroForm, setErroForm] = useState(null);
  const [importando, setImportando] = useState(false);
  const [erroImport, setErroImport] = useState(null);
  const inputArquivo = useRef(null);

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

  async function criarProduto(event) {
    event.preventDefault();
    setErroForm(null);
    setSalvando(true);
    try {
      await api.criarProduto(nome.trim(), parseMoney(preco));
      notify('success', 'Produto cadastrado.');
      setNome('');
      setPreco('');
      await carregarProdutos();
    } catch (error) {
      setErroForm(error);
    } finally {
      setSalvando(false);
    }
  }

  async function importarArquivo(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setErroImport(null);
    setImportando(true);
    try {
      const resultado = await api.importarProdutos(file);
      notify('success', resultado.mensagem || 'Produtos importados.');
      await carregarProdutos();
    } catch (error) {
      setErroImport(error);
    } finally {
      setImportando(false);
      if (inputArquivo.current) inputArquivo.current.value = '';
    }
  }

  return (
    <div className="stack">
      <PageHeader
        eyebrow="Catálogo"
        title="Produtos"
        description="Cadastre o que você vende e mantenha o catálogo sempre atualizado."
        actions={
          <>
            <a className="btn btn-ghost" href="/produtos-exemplo.json" download>
              <FileJson size={17} />
              Modelo JSON
            </a>
            <a className="btn btn-ghost" href={api.urlExportarProdutos} download>
              <Download size={17} />
              Exportar
            </a>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => inputArquivo.current?.click()}
              disabled={importando}
            >
              <Upload size={17} />
              {importando ? 'Importando…' : 'Importar JSON'}
            </button>
            <input
              ref={inputArquivo}
              type="file"
              accept=".json,application/json"
              onChange={importarArquivo}
              hidden
            />
          </>
        }
      />

      <InlineError error={erroImport} />

      <section className="panel">
        <div className="panel-header">
          <div>
            <h2>Novo produto</h2>
            <p>Informe o nome e o preço de venda.</p>
          </div>
          <Package size={22} className="panel-icon" />
        </div>
        <form className="product-form" onSubmit={criarProduto}>
          <label className="field grow">
            <span className="field-label">Nome do produto</span>
            <input
              type="text"
              value={nome}
              onChange={(event) => setNome(event.target.value)}
              placeholder="Ex.: Cappuccino"
              required
              minLength={2}
              maxLength={120}
            />
          </label>
          <label className="field field-price">
            <span className="field-label">Preço</span>
            <MoneyInput value={preco} onChange={setPreco} />
          </label>
          <button type="submit" className="btn btn-primary" disabled={salvando}>
            <Plus size={17} />
            {salvando ? 'Salvando…' : 'Cadastrar'}
          </button>
        </form>
        <InlineError error={erroForm} />
      </section>

      <section className="panel">
        <div className="panel-header">
          <div>
            <h2>Catálogo</h2>
            <p>{produtos.length} produto(s) ativo(s).</p>
          </div>
          <div className="search-box search-small">
            <Search size={16} />
            <input
              type="search"
              value={busca}
              onChange={(event) => setBusca(event.target.value)}
              placeholder="Buscar…"
            />
          </div>
        </div>

        {carregando ? (
          <Spinner />
        ) : erro ? (
          <InlineError error={erro} onRetry={carregarProdutos} />
        ) : filtrados.length === 0 ? (
          <EmptyState
            icon={Package}
            title={produtos.length === 0 ? 'Catálogo vazio' : 'Nada encontrado'}
            description={
              produtos.length === 0
                ? 'Cadastre o primeiro produto acima ou importe um arquivo JSON.'
                : 'Tente outro termo de busca.'
            }
          />
        ) : (
          <div className="product-table">
            <div className="product-table-head">
              <span>Produto</span>
              <span>Preço</span>
              <span>Cadastrado em</span>
            </div>
            {filtrados.map((produto, indice) => (
              <div key={produto.id} className="product-table-row">
                <span className="product-table-name">
                  <span className={`product-avatar small avatar-${indice % 6}`}>
                    {iniciais(produto.nome)}
                  </span>
                  <strong>{produto.nome}</strong>
                </span>
                <span className="product-table-price">{formatMoney(produto.preco)}</span>
                <span className="product-table-date">{formatDate(produto.criado_em)}</span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

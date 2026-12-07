const BASE = import.meta.env.VITE_API_BASE || '/api';

async function request(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (options.body && !(options.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }

  let response;
  try {
    response = await fetch(`${BASE}${path}`, { ...options, headers });
  } catch {
    const error = new Error('Não foi possível conectar à API. Verifique sua conexão.');
    error.offline = true;
    throw error;
  }

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? await response.json()
    : null;

  if (!response.ok) {
    const error = new Error(data?.erro || `Erro ${response.status} ao chamar a API.`);
    error.status = response.status;
    error.details = data?.detalhes;
    throw error;
  }

  return data;
}

export const api = {
  health: () => request('/health'),
  caixaAtual: () => request('/caixa/atual'),
  abrirCaixa: (valor_abertura) =>
    request('/caixa/abrir', {
      method: 'POST',
      body: JSON.stringify({ valor_abertura }),
    }),
  fecharCaixa: (valor_informado, observacao) =>
    request('/caixa/fechar', {
      method: 'POST',
      body: JSON.stringify({ valor_informado, observacao }),
    }),
  registrarMovimento: (tipo, valor, descricao) =>
    request('/caixa/movimentos', {
      method: 'POST',
      body: JSON.stringify({ tipo, valor, descricao }),
    }),
  produtos: () => request('/produtos'),
  criarProduto: (nome, preco) =>
    request('/produtos', {
      method: 'POST',
      body: JSON.stringify({ nome, preco }),
    }),
  importarProdutos: (file) => {
    const formData = new FormData();
    formData.append('file', file);
    return request('/produtos/import', { method: 'POST', body: formData });
  },
  vendas: (data) => request(`/vendas${data ? `?data=${data}` : ''}`),
  criarVenda: (forma_pagamento, itens) =>
    request('/vendas', {
      method: 'POST',
      body: JSON.stringify({ forma_pagamento, itens }),
    }),
  fechamentos: () => request('/fechamentos'),
  fechamento: (id) => request(`/fechamentos/${id}`),
  relatorio: (data) => request(`/relatorio/dia${data ? `?data=${data}` : ''}`),
  urlExportarProdutos: `${BASE}/produtos/export`,
  urlExportarFechamento: (id) => `${BASE}/fechamentos/${id}/export`,
};

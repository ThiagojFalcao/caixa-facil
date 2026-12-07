import { fromCents, toCents } from '../utils/money.js';

export const FORMAS_PAGAMENTO = ['dinheiro', 'pix', 'debito', 'credito'];

/**
 * Calcula o fechamento em centavos para eliminar erro de ponto flutuante.
 * @param {object} entrada
 * @param {number|string} entrada.valorAbertura
 * @param {Record<string, number|string>} entrada.vendasPorForma
 * @param {Array<{tipo: string, total: number|string}>} entrada.movimentos
 * @param {number|string|null} entrada.valorInformado
 */
export function calcularFechamento({
  valorAbertura,
  vendasPorForma = {},
  movimentos = [],
  valorInformado = null,
}) {
  const porForma = Object.fromEntries(FORMAS_PAGAMENTO.map((forma) => [forma, 0]));

  for (const [forma, total] of Object.entries(vendasPorForma)) {
    if (forma in porForma) {
      porForma[forma] = fromCents(toCents(total));
    }
  }

  const totalVendasCents = FORMAS_PAGAMENTO.reduce(
    (acc, forma) => acc + toCents(porForma[forma]),
    0,
  );

  let sangriasCents = 0;
  let suprimentosCents = 0;
  for (const movimento of movimentos) {
    if (movimento.tipo === 'sangria') {
      sangriasCents += toCents(movimento.total);
    } else if (movimento.tipo === 'suprimento') {
      suprimentosCents += toCents(movimento.total);
    }
  }

  const vendasDinheiroCents = toCents(porForma.dinheiro);
  const dinheiroEsperadoCents =
    toCents(valorAbertura) + vendasDinheiroCents + suprimentosCents - sangriasCents;

  const diferencaCents =
    valorInformado === null || valorInformado === undefined
      ? null
      : toCents(valorInformado) - dinheiroEsperadoCents;

  return {
    por_forma: porForma,
    total_vendas: fromCents(totalVendasCents),
    total_sangrias: fromCents(sangriasCents),
    total_suprimentos: fromCents(suprimentosCents),
    dinheiro_esperado: fromCents(dinheiroEsperadoCents),
    diferenca: diferencaCents === null ? null : fromCents(diferencaCents),
  };
}

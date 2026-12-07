export function toCents(value) {
  if (value === null || value === undefined || value === '') {
    throw new Error('Valor monetário ausente.');
  }
  const normalized = typeof value === 'string' ? value.replace(',', '.') : value;
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed)) {
    throw new Error('Valor monetário inválido.');
  }
  return Math.round(parsed * 100);
}

export function fromCents(cents) {
  return Math.round(Number(cents)) / 100;
}

export function round2(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

export function decimalString(value) {
  return round2(value).toFixed(2);
}

export function todayInTimeZone(timeZone = 'America/Sao_Paulo') {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export function formatBRL(value) {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(Number(value));
}

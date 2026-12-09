/**
 * Utilitários estritos para moeda brasileira (Real - R$) com centavos.
 *
 * POR QUE USAR CENTAVOS INTEIROS?
 * Em JavaScript, números decimais (float) podem gerar imprecisões como 0.1 + 0.2 = 0.30000000000000004.
 * Guardar preços em centavos inteiros (ex: 8990 = R$ 89,90) garante exatidão financeira
 * e facilita muito quando migrarmos o sistema para um banco de dados online no futuro.
 */

const formatadorBRL = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatarReal(precoCentavos: number | null): string {
  if (precoCentavos === null || !Number.isFinite(precoCentavos)) {
    return 'Sem preço';
  }
  return formatadorBRL.format(precoCentavos / 100);
}

export function centavosParaInput(precoCentavos: number | null): string {
  if (precoCentavos === null || !Number.isFinite(precoCentavos)) {
    return '';
  }
  return (precoCentavos / 100).toFixed(2).replace('.', ',');
}

export type ResultadoValidacaoPreco =
  | { ok: true; centavos: number | null }
  | { ok: false; erro: string };

/**
 * Converte um texto digitado pelo usuário para centavos em Real (R$).
 * Aceita vazio (pois o preço é opcional no MVP) e bloqueia valores negativos,
 * moedas estrangeiras ou mais de duas casas decimais.
 */
export function parseInputParaCentavos(valorBruto: string): ResultadoValidacaoPreco {
  const limpo = valorBruto.trim();

  if (limpo === '') {
    return { ok: true, centavos: null };
  }

  // Bloqueia moedas estrangeiras explícitas
  if (/USD|EUR|US\$|€|£/i.test(limpo)) {
    return { ok: false, erro: 'O preço deve ser informado apenas em Real (R$).' };
  }

  if (limpo.includes('-')) {
    return { ok: false, erro: 'O preço não pode ser negativo.' };
  }

  // Remove prefixo opcional "R$" e espaços internos
  const semPrefixo = limpo.replace(/^R\$\s*/i, '').replace(/\s+/g, '');

  // Aceita formato brasileiro: "89", "89,9", "89,90" ou "1.299,90"
  // Também tolera ponto simples como separador decimal se não houver vírgula (ex: "89.90")
  let normalizado = semPrefixo;
  if (normalizado.includes(',')) {
    // Remove pontos de milhar e troca vírgula decimal por ponto
    normalizado = normalizado.replace(/\./g, '').replace(',', '.');
  }

  if (!/^\d+(\.\d{1,2})?$/.test(normalizado)) {
    return {
      ok: false,
      erro: 'Informe um valor válido em Real com até 2 centavos (ex.: 89,90).',
    };
  }

  const valorNumerico = Number(normalizado);
  if (!Number.isFinite(valorNumerico) || valorNumerico < 0) {
    return { ok: false, erro: 'Valor de preço inválido.' };
  }

  const centavos = Math.round(valorNumerico * 100);
  return { ok: true, centavos };
}

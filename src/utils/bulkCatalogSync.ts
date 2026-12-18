import { ESTOQUE_MINIMO_PADRAO, Produto } from '../types/inventory';

export interface ItemListaContagem {
  nome: string;
  quantidade: number;
}

/**
 * Lista oficial de reposição/contagem de Body Splash informada pelo usuário
 * (25 produtos · 57 unidades no total).
 */
export const LISTA_BODYSPLASH_REVISADA: ItemListaContagem[] = [
  { nome: 'MY WE DAISY', quantidade: 2 },
  { nome: 'VF BLOOM', quantidade: 1 },
  { nome: 'LIBERTÉ PLATINÉ', quantidade: 1 },
  { nome: 'LIBERTÉ DORÉ', quantidade: 1 },
  { nome: 'PUREBLIXX', quantidade: 1 },
  { nome: 'FATAL BLACK', quantidade: 1 },
  { nome: 'RUBY RHODOLITE', quantidade: 4 },
  { nome: 'INFINITY TRADICIONAL', quantidade: 1 },
  { nome: 'HAYLAS', quantidade: 1 },
  { nome: 'SCARLETTE RADIANCE', quantidade: 2 },
  { nome: 'HEAVEN SANTAL', quantidade: 3 },
  { nome: 'CEDRÉ RAFI', quantidade: 3 },
  { nome: 'ONE TOUCH TRADICIONAL', quantidade: 5 },
  { nome: 'PERFECT PEAR', quantidade: 2 },
  { nome: 'VANILLA SOFT', quantidade: 1 },
  { nome: 'CASSERA', quantidade: 2 },
  { nome: 'MERRY CHRISTMAS', quantidade: 2 },
  { nome: 'ETERNAL CHERISH', quantidade: 4 },
  { nome: 'BOURBON', quantidade: 2 },
  { nome: 'CASTILLO', quantidade: 1 },
  { nome: 'RUBY AMETIST', quantidade: 3 },
  { nome: 'SCARLETTE TRADICIONAL', quantidade: 7 },
  { nome: 'ONE TOUCH LATTE', quantidade: 3 },
  { nome: 'INFINITY PURPLE', quantidade: 2 },
  { nome: 'HEAVEN TRADICIONAL', quantidade: 2 },
];

export const TEXTO_BODYSPLASH_REVISADA = LISTA_BODYSPLASH_REVISADA.map(
  (item) => `${item.quantidade} - ${item.nome}`
).join('\n');

export function paraMaiusculoPtBR(valor: string): string {
  return valor.trim().replace(/\s+/g, ' ').toLocaleUpperCase('pt-BR');
}

export function temLetrasMinusculas(nome: string): boolean {
  return nome !== paraMaiusculoPtBR(nome);
}

/**
 * Normaliza texto removendo acentos e pontuação extra para comparação flexível.
 */
function normalizarChaveComparacao(valor: string): string {
  return valor
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Remove prefixo/sufixo genérico da linha Body Splash apenas para tentar casar
 * nomes existentes como "BODY SPLASH MY WE DAISY 200ML" com "MY WE DAISY".
 */
function normalizarChaveSemPrefixoBodySplash(valor: string): string {
  return normalizarChaveComparacao(valor)
    .replace(/^BODY\s+SPLASH\s+/i, '')
    .replace(/\s+\d+\s*ML$/i, '')
    .trim();
}

/**
 * Interpreta uma lista no formato "QTD - NOME" (por linha ou colada sem quebras).
 * Caso o mesmo nome apareça mais de uma vez, soma as quantidades.
 */
export function parseListaContagemTexto(textoBruto: string): ItemListaContagem[] {
  const texto = textoBruto.trim();
  if (!texto) return [];

  // Separa também quando os itens vêm colados sem quebra de linha (ex.: "DAISY1 - VF BLOOM")
  const normalizado = texto.replace(/(\d+)\s*-\s*/g, '\n$1 - ');
  const linhas = normalizado
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const mapa = new Map<string, ItemListaContagem>();

  for (const linha of linhas) {
    const match = linha.match(/^(\d+)\s*-\s*(.+)$/);
    if (!match) continue;

    const quantidade = Math.max(0, Math.min(1_000_000, parseInt(match[1], 10)));
    const nome = paraMaiusculoPtBR(match[2]).slice(0, 120);
    if (!Number.isFinite(quantidade) || nome.length < 2) continue;

    const chave = normalizarChaveComparacao(nome);
    const existente = mapa.get(chave);
    if (existente) {
      existente.quantidade = Math.min(1_000_000, existente.quantidade + quantidade);
    } else {
      mapa.set(chave, { nome, quantidade });
    }
  }

  return Array.from(mapa.values());
}

export interface CriacaoCatalogoPlano {
  nome: string;
  categoria: string;
  quantidade: number;
  estoqueMinimo: number;
  precoCentavos: number | null;
}

export interface AtualizacaoCatalogoPlano {
  produto: Produto;
  nomeNovo: string;
  quantidadeNova: number;
  motivo: 'lista' | 'zerar_ausente' | 'maiusculo';
}

export interface PlanoSincronizacaoCatalogo {
  criacoes: CriacaoCatalogoPlano[];
  atualizacoesLista: AtualizacaoCatalogoPlano[];
  zerados: AtualizacaoCatalogoPlano[];
  maiusculasOutros: AtualizacaoCatalogoPlano[];
  semAlteracao: number;
  totalItensLista: number;
  totalUnidadesLista: number;
  totalAlteracoes: number;
}

/**
 * Gera o plano exato de alterações (criações, atualizações, zeramentos e padronização
 * em MAIÚSCULO) sem alterar nenhum dado antes da confirmação do usuário.
 */
export function planejarSincronizacaoCatalogo(params: {
  produtosAtuais: Produto[];
  categoriaAlvo: string;
  precoPadraoCategoria: number | null;
  itensLista: ItemListaContagem[];
  zerarAusentes: boolean;
  padronizarMaiusculasTodos: boolean;
}): PlanoSincronizacaoCatalogo {
  const {
    produtosAtuais,
    categoriaAlvo,
    precoPadraoCategoria,
    itensLista,
    zerarAusentes,
    padronizarMaiusculasTodos,
  } = params;

  const categoriaLower = categoriaAlvo.trim().toLowerCase();
  const produtosDaCategoria = produtosAtuais.filter(
    (p) => p.categoria.trim().toLowerCase() === categoriaLower
  );

  // Índices de busca dentro da categoria alvo
  const porChaveExata = new Map<string, Produto[]>();
  const porChaveFlex = new Map<string, Produto[]>();

  for (const prod of produtosDaCategoria) {
    const kExata = normalizarChaveComparacao(prod.nome);
    const kFlex = normalizarChaveSemPrefixoBodySplash(prod.nome);

    const listaExata = porChaveExata.get(kExata) ?? [];
    listaExata.push(prod);
    porChaveExata.set(kExata, listaExata);

    const listaFlex = porChaveFlex.get(kFlex) ?? [];
    listaFlex.push(prod);
    porChaveFlex.set(kFlex, listaFlex);
  }

  const idsCasados = new Set<string>();
  const criacoes: CriacaoCatalogoPlano[] = [];
  const atualizacoesLista: AtualizacaoCatalogoPlano[] = [];
  let semAlteracao = 0;
  let totalUnidadesLista = 0;

  for (const item of itensLista) {
    const nomeFinal = paraMaiusculoPtBR(item.nome);
    totalUnidadesLista += item.quantidade;

    const kExata = normalizarChaveComparacao(nomeFinal);
    const kFlex = normalizarChaveSemPrefixoBodySplash(nomeFinal);

    const candidato =
      (porChaveExata.get(kExata) ?? []).find((p) => !idsCasados.has(p.id)) ??
      (porChaveFlex.get(kFlex) ?? []).find((p) => !idsCasados.has(p.id));

    if (!candidato) {
      criacoes.push({
        nome: nomeFinal,
        categoria: categoriaAlvo.trim(),
        quantidade: item.quantidade,
        estoqueMinimo: ESTOQUE_MINIMO_PADRAO,
        precoCentavos: precoPadraoCategoria,
      });
      continue;
    }

    idsCasados.add(candidato.id);
    const mudouNome = candidato.nome !== nomeFinal;
    const mudouQtd = candidato.quantidade !== item.quantidade;

    if (!mudouNome && !mudouQtd) {
      semAlteracao += 1;
      continue;
    }

    atualizacoesLista.push({
      produto: candidato,
      nomeNovo: nomeFinal,
      quantidadeNova: item.quantidade,
      motivo: 'lista',
    });
  }

  // Demais produtos da categoria alvo que não estão na lista
  const zerados: AtualizacaoCatalogoPlano[] = [];
  const maiusculasOutros: AtualizacaoCatalogoPlano[] = [];

  for (const prod of produtosAtuais) {
    if (idsCasados.has(prod.id)) continue;

    const ehDaCategoriaAlvo =
      prod.categoria.trim().toLowerCase() === categoriaLower;
    const nomeMaiusculo = paraMaiusculoPtBR(prod.nome);
    const precisaMaiusculo =
      padronizarMaiusculasTodos && prod.nome !== nomeMaiusculo;

    if (ehDaCategoriaAlvo && zerarAusentes && prod.quantidade > 0) {
      zerados.push({
        produto: prod,
        nomeNovo: padronizarMaiusculasTodos ? nomeMaiusculo : prod.nome,
        quantidadeNova: 0,
        motivo: 'zerar_ausente',
      });
      continue;
    }

    if (precisaMaiusculo) {
      maiusculasOutros.push({
        produto: prod,
        nomeNovo: nomeMaiusculo,
        quantidadeNova: prod.quantidade,
        motivo: 'maiusculo',
      });
    }
  }

  return {
    criacoes,
    atualizacoesLista,
    zerados,
    maiusculasOutros,
    semAlteracao,
    totalItensLista: itensLista.length,
    totalUnidadesLista,
    totalAlteracoes:
      criacoes.length +
      atualizacoesLista.length +
      zerados.length +
      maiusculasOutros.length,
  };
}

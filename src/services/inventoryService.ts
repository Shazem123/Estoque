import { criarCatalogoInicial } from '../data/seedProducts';
import {
  CATEGORIAS_PADRAO,
  CategoriaProduto,
  ESTOQUE_MINIMO_PADRAO,
  Produto,
  ProdutoInput,
  TemaApp,
} from '../types/inventory';

/**
 * CAMADA DE SERVIÇO LOCAL ("BACKEND LOCAL" DO MVP)
 *
 * Concentra as regras de negócio e gravação de produtos, categorias e tema
 * no armazenamento local do navegador / Electron.
 */

const CHAVE_PRODUTOS = 'wepink_estoque_produtos_v1';
const CHAVE_CATEGORIAS = 'wepink_estoque_categorias_v1';
const CHAVE_TEMA = 'wepink_estoque_tema_v1';

function gerarIdUnico(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `wp-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `wp-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
}

function sanitizarQuantidade(valor: number): number {
  if (!Number.isFinite(valor)) return 0;
  return Math.max(0, Math.floor(valor));
}

function sanitizarPreco(centavos: number | null): number | null {
  if (centavos === null || !Number.isFinite(centavos)) return null;
  return Math.max(0, Math.round(centavos));
}

function normalizarNomeCategoria(valor: string): string {
  return valor.trim().replace(/\s+/g, ' ');
}

function validarCategoria(categoria: unknown): CategoriaProduto {
  if (typeof categoria === 'string') {
    const limpa = normalizarNomeCategoria(categoria);
    if (limpa.length > 0 && limpa.toLowerCase() !== 'todas') {
      return limpa;
    }
  }
  return CATEGORIAS_PADRAO[0];
}

function deduplicarCategorias(lista: string[]): CategoriaProduto[] {
  const vistos = new Set<string>();
  const resultado: CategoriaProduto[] = [];

  for (const item of lista) {
    if (typeof item !== 'string') continue;
    const limpo = normalizarNomeCategoria(item);
    if (limpo.length < 2 || limpo.toLowerCase() === 'todas') continue;
    const chave = limpo.toLowerCase();
    if (!vistos.has(chave)) {
      vistos.add(chave);
      resultado.push(limpo);
    }
  }

  return resultado;
}

export function carregarProdutos(): Produto[] {
  try {
    const bruto = localStorage.getItem(CHAVE_PRODUTOS);

    // Primeiro acesso: grava e devolve o catálogo inicial da Wepink
    if (bruto === null) {
      const iniciais = criarCatalogoInicial();
      salvarProdutos(iniciais);
      return iniciais;
    }

    const parsed: unknown = JSON.parse(bruto);
    if (!Array.isArray(parsed)) {
      const iniciais = criarCatalogoInicial();
      salvarProdutos(iniciais);
      return iniciais;
    }

    // Higieniza cada registro lido para proteger contra dados corrompidos
    return parsed
      .filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null)
      .map((item) => ({
        id: typeof item.id === 'string' && item.id ? item.id : gerarIdUnico(),
        nome: typeof item.nome === 'string' && item.nome.trim() ? item.nome.trim() : 'Produto sem nome',
        categoria: validarCategoria(item.categoria),
        quantidade: sanitizarQuantidade(Number(item.quantidade)),
        estoqueMinimo:
          item.estoqueMinimo !== undefined && item.estoqueMinimo !== null
            ? sanitizarQuantidade(Number(item.estoqueMinimo))
            : ESTOQUE_MINIMO_PADRAO,
        precoCentavos:
          item.precoCentavos === null || item.precoCentavos === undefined
            ? null
            : sanitizarPreco(Number(item.precoCentavos)),
        atualizadoEm:
          typeof item.atualizadoEm === 'string' ? item.atualizadoEm : new Date().toISOString(),
      }));
  } catch {
    const iniciais = criarCatalogoInicial();
    salvarProdutos(iniciais);
    return iniciais;
  }
}

export function salvarProdutos(produtos: Produto[]): void {
  try {
    localStorage.setItem(CHAVE_PRODUTOS, JSON.stringify(produtos));
  } catch {
    // Em ambientes com armazenamento restrito, mantém o estado em memória sem quebrar a UI
  }
}

export function carregarCategorias(produtosAtuais: Produto[] = []): CategoriaProduto[] {
  const categoriasDosProdutos = produtosAtuais.map((p) => p.categoria);

  try {
    const bruto = localStorage.getItem(CHAVE_CATEGORIAS);
    if (bruto === null) {
      const iniciais = deduplicarCategorias([
        ...CATEGORIAS_PADRAO,
        ...categoriasDosProdutos,
      ]);
      salvarCategorias(iniciais);
      return iniciais;
    }

    const parsed: unknown = JSON.parse(bruto);
    if (!Array.isArray(parsed)) {
      const iniciais = deduplicarCategorias([
        ...CATEGORIAS_PADRAO,
        ...categoriasDosProdutos,
      ]);
      salvarCategorias(iniciais);
      return iniciais;
    }

    const combinadas = deduplicarCategorias([
      ...parsed.filter((item): item is string => typeof item === 'string'),
      ...categoriasDosProdutos,
    ]);

    if (combinadas.length === 0) {
      const padrao = [...CATEGORIAS_PADRAO];
      salvarCategorias(padrao);
      return padrao;
    }

    return combinadas;
  } catch {
    const padrao = deduplicarCategorias([
      ...CATEGORIAS_PADRAO,
      ...categoriasDosProdutos,
    ]);
    salvarCategorias(padrao);
    return padrao;
  }
}

export function salvarCategorias(categorias: CategoriaProduto[]): void {
  try {
    localStorage.setItem(CHAVE_CATEGORIAS, JSON.stringify(categorias));
  } catch {
    // ignora falha de armazenamento
  }
}

export type ResultadoCategoria =
  | { ok: true; categorias: CategoriaProduto[]; nomeFinal: string }
  | { ok: false; erro: string };

export function adicionarCategoria(
  categoriasAtuais: CategoriaProduto[],
  nomeBruto: string
): ResultadoCategoria {
  const nome = normalizarNomeCategoria(nomeBruto);

  if (nome.length < 2) {
    return {
      ok: false,
      erro: 'Informe um nome de categoria com pelo menos 2 caracteres.',
    };
  }

  if (nome.toLowerCase() === 'todas') {
    return {
      ok: false,
      erro: '"Todas" é reservado para o filtro geral. Escolha outro nome.',
    };
  }

  const jaExiste = categoriasAtuais.some(
    (cat) => cat.toLowerCase() === nome.toLowerCase()
  );
  if (jaExiste) {
    return {
      ok: false,
      erro: `A categoria "${nome}" já está cadastrada.`,
    };
  }

  const proximas = [...categoriasAtuais, nome];
  salvarCategorias(proximas);
  return { ok: true, categorias: proximas, nomeFinal: nome };
}

export type ResultadoRenomearCategoria =
  | {
      ok: true;
      categorias: CategoriaProduto[];
      produtos: Produto[];
      nomeFinal: string;
    }
  | { ok: false; erro: string };

export function renomearCategoria(
  categoriasAtuais: CategoriaProduto[],
  produtosAtuais: Produto[],
  nomeAntigo: string,
  nomeNovoBruto: string
): ResultadoRenomearCategoria {
  const nomeNovo = normalizarNomeCategoria(nomeNovoBruto);

  if (nomeNovo.length < 2) {
    return {
      ok: false,
      erro: 'O nome da categoria precisa ter pelo menos 2 caracteres.',
    };
  }

  if (nomeNovo.toLowerCase() === 'todas') {
    return {
      ok: false,
      erro: '"Todas" é reservado para o filtro geral. Escolha outro nome.',
    };
  }

  const colideComOutra = categoriasAtuais.some(
    (cat) =>
      cat !== nomeAntigo && cat.toLowerCase() === nomeNovo.toLowerCase()
  );
  if (colideComOutra) {
    return {
      ok: false,
      erro: `Já existe outra categoria chamada "${nomeNovo}".`,
    };
  }

  const proximasCategorias = categoriasAtuais.map((cat) =>
    cat === nomeAntigo ? nomeNovo : cat
  );

  const agora = new Date().toISOString();
  const proximosProdutos = produtosAtuais.map((produto) =>
    produto.categoria === nomeAntigo
      ? { ...produto, categoria: nomeNovo, atualizadoEm: agora }
      : produto
  );

  salvarCategorias(proximasCategorias);
  salvarProdutos(proximosProdutos);

  return {
    ok: true,
    categorias: proximasCategorias,
    produtos: proximosProdutos,
    nomeFinal: nomeNovo,
  };
}

export type ResultadoRemoverCategoria =
  | { ok: true; categorias: CategoriaProduto[] }
  | { ok: false; erro: string };

export function removerCategoria(
  categoriasAtuais: CategoriaProduto[],
  produtosAtuais: Produto[],
  nome: string
): ResultadoRemoverCategoria {
  if (categoriasAtuais.length <= 1) {
    return {
      ok: false,
      erro: 'Mantenha pelo menos uma categoria cadastrada.',
    };
  }

  const vinculados = produtosAtuais.filter((p) => p.categoria === nome).length;
  if (vinculados > 0) {
    return {
      ok: false,
      erro: `Não é possível excluir "${nome}" porque há ${vinculados} ${
        vinculados === 1 ? 'produto vinculado' : 'produtos vinculados'
      }.`,
    };
  }

  const proximas = categoriasAtuais.filter((cat) => cat !== nome);
  salvarCategorias(proximas);
  return { ok: true, categorias: proximas };
}

export function criarProduto(listaAtual: Produto[], input: ProdutoInput): Produto[] {
  const novo: Produto = {
    id: gerarIdUnico(),
    nome: input.nome.trim().replace(/\s+/g, ' ').toLocaleUpperCase('pt-BR'),
    categoria: validarCategoria(input.categoria),
    quantidade: sanitizarQuantidade(input.quantidade),
    estoqueMinimo: sanitizarQuantidade(input.estoqueMinimo),
    precoCentavos: sanitizarPreco(input.precoCentavos),
    atualizadoEm: new Date().toISOString(),
  };

  const proximaLista = [novo, ...listaAtual];
  salvarProdutos(proximaLista);
  return proximaLista;
}

export function atualizarProduto(
  listaAtual: Produto[],
  id: string,
  input: ProdutoInput
): Produto[] {
  const proximaLista = listaAtual.map((produto) => {
    if (produto.id !== id) return produto;
    return {
      ...produto,
      nome: input.nome.trim().replace(/\s+/g, ' ').toLocaleUpperCase('pt-BR'),
      categoria: validarCategoria(input.categoria),
      quantidade: sanitizarQuantidade(input.quantidade),
      estoqueMinimo: sanitizarQuantidade(input.estoqueMinimo),
      precoCentavos: sanitizarPreco(input.precoCentavos),
      atualizadoEm: new Date().toISOString(),
    };
  });

  salvarProdutos(proximaLista);
  return proximaLista;
}

/**
 * Altera a quantidade em estoque somando `delta` (+1 ou -1).
 * REGRA DO MVP: Nunca permite estoque menor que 0.
 */
export function ajustarQuantidadeProduto(
  listaAtual: Produto[],
  id: string,
  delta: number
): Produto[] {
  const proximaLista = listaAtual.map((produto) => {
    if (produto.id !== id) return produto;
    const novaQuantidade = Math.max(0, produto.quantidade + Math.trunc(delta));
    if (novaQuantidade === produto.quantidade) return produto;

    return {
      ...produto,
      quantidade: novaQuantidade,
      atualizadoEm: new Date().toISOString(),
    };
  });

  salvarProdutos(proximaLista);
  return proximaLista;
}

export function removerProduto(listaAtual: Produto[], id: string): Produto[] {
  const proximaLista = listaAtual.filter((produto) => produto.id !== id);
  salvarProdutos(proximaLista);
  return proximaLista;
}

export function carregarTema(): TemaApp {
  try {
    const salvo = localStorage.getItem(CHAVE_TEMA);
    if (salvo === 'dark' || salvo === 'light') {
      return salvo;
    }
    if (
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-color-scheme: dark)').matches
    ) {
      return 'dark';
    }
  } catch {
    // fallback para claro
  }
  return 'light';
}

export function salvarTema(tema: TemaApp): void {
  try {
    localStorage.setItem(CHAVE_TEMA, tema);
  } catch {
    // ignora falha de armazenamento
  }
}

export interface BackupEstoque {
  versao: number;
  exportadoEm: string;
  categorias: CategoriaProduto[];
  produtos: Produto[];
}

export type ResultadoAnaliseBackup =
  | { ok: true; backup: BackupEstoque }
  | { ok: false; erro: string };

export function gerarBackupJson(
  produtos: Produto[],
  categorias: CategoriaProduto[]
): { conteudo: string; nomeArquivo: string } {
  const agora = new Date();
  const payload: BackupEstoque = {
    versao: 1,
    exportadoEm: agora.toISOString(),
    categorias: deduplicarCategorias([
      ...categorias,
      ...produtos.map((p) => p.categoria),
    ]),
    produtos,
  };

  const ano = agora.getFullYear();
  const mes = String(agora.getMonth() + 1).padStart(2, '0');
  const dia = String(agora.getDate()).padStart(2, '0');
  const nomeArquivo = `wepink-estoque-backup-${ano}-${mes}-${dia}.json`;

  return {
    conteudo: JSON.stringify(payload, null, 2),
    nomeArquivo,
  };
}

export function analisarBackupJson(
  textoBruto: string
): ResultadoAnaliseBackup {
  if (!textoBruto || !textoBruto.trim()) {
    return { ok: false, erro: 'O arquivo selecionado está vazio.' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(textoBruto);
  } catch {
    return {
      ok: false,
      erro: 'Arquivo inválido. Selecione um arquivo .json exportado por este aplicativo.',
    };
  }

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return {
      ok: false,
      erro: 'Estrutura de backup não reconhecida.',
    };
  }

  const dados = parsed as Record<string, unknown>;
  if (!Array.isArray(dados.produtos)) {
    return {
      ok: false,
      erro: 'O arquivo não contém uma lista válida de produtos.',
    };
  }

  const produtosValidos: Produto[] = [];
  for (const item of dados.produtos) {
    if (typeof item !== 'object' || item === null) continue;
    const reg = item as Record<string, unknown>;
    const nomeLimpo = typeof reg.nome === 'string' ? reg.nome.trim() : '';
    if (!nomeLimpo) continue;

    produtosValidos.push({
      id: typeof reg.id === 'string' && reg.id ? reg.id : gerarIdUnico(),
      nome: nomeLimpo,
      categoria: validarCategoria(reg.categoria),
      quantidade: sanitizarQuantidade(Number(reg.quantidade)),
      estoqueMinimo:
        reg.estoqueMinimo !== undefined && reg.estoqueMinimo !== null
          ? sanitizarQuantidade(Number(reg.estoqueMinimo))
          : ESTOQUE_MINIMO_PADRAO,
      precoCentavos:
        reg.precoCentavos === null || reg.precoCentavos === undefined
          ? null
          : sanitizarPreco(Number(reg.precoCentavos)),
      atualizadoEm:
        typeof reg.atualizadoEm === 'string'
          ? reg.atualizadoEm
          : new Date().toISOString(),
    });
  }

  if (dados.produtos.length > 0 && produtosValidos.length === 0) {
    return {
      ok: false,
      erro: 'Nenhum produto válido foi encontrado neste arquivo de backup.',
    };
  }

  const categoriasRaw = Array.isArray(dados.categorias)
    ? dados.categorias.filter((c): c is string => typeof c === 'string')
    : [];

  const categoriasCombinadas = deduplicarCategorias([
    ...categoriasRaw,
    ...produtosValidos.map((p) => p.categoria),
  ]);

  const categoriasFinais =
    categoriasCombinadas.length > 0
      ? categoriasCombinadas
      : [...CATEGORIAS_PADRAO];

  return {
    ok: true,
    backup: {
      versao: typeof dados.versao === 'number' ? dados.versao : 1,
      exportadoEm:
        typeof dados.exportadoEm === 'string'
          ? dados.exportadoEm
          : new Date().toISOString(),
      categorias: categoriasFinais,
      produtos: produtosValidos,
    },
  };
}

export function aplicarBackup(backup: BackupEstoque): {
  produtos: Produto[];
  categorias: CategoriaProduto[];
} {
  salvarCategorias(backup.categorias);
  salvarProdutos(backup.produtos);
  return {
    produtos: backup.produtos,
    categorias: backup.categorias,
  };
}

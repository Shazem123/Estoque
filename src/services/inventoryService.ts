import { criarCatalogoInicial } from '../data/seedProducts';
import {
  CategoriaProduto,
  ESTOQUE_MINIMO_PADRAO,
  Produto,
  ProdutoInput,
  TemaApp,
  TODAS_CATEGORIAS,
} from '../types/inventory';

/**
 * CAMADA DE SERVIÇO LOCAL ("BACKEND LOCAL" DO MVP)
 *
 * POR QUE SEPARAR ESTA CAMADA?
 * Em vez de chamar `localStorage` diretamente dentro dos botões do React,
 * concentramos todas as regras de negócio e gravação de dados aqui.
 *
 * Benefícios:
 * 1. Segurança de regras: a proibição de estoque negativo é garantida aqui,
 *    independentemente de qual componente visual chame a função.
 * 2. Evolução fácil (Passo 3 do projeto): quando você quiser portar o app
 *    para um banco de dados online, basta substituir o conteúdo destas funções
 *    por chamadas `fetch('/api/produtos')` sem precisar refazer a interface.
 */

const CHAVE_PRODUTOS = 'wepink_estoque_produtos_v1';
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

function validarCategoria(categoria: unknown): CategoriaProduto {
  if (
    typeof categoria === 'string' &&
    TODAS_CATEGORIAS.includes(categoria as CategoriaProduto)
  ) {
    return categoria as CategoriaProduto;
  }
  return CategoriaProduto.Perfumaria;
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

export function criarProduto(listaAtual: Produto[], input: ProdutoInput): Produto[] {
  const novo: Produto = {
    id: gerarIdUnico(),
    nome: input.nome.trim(),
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
      nome: input.nome.trim(),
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

export function restaurarCatalogoInicial(): Produto[] {
  const iniciais = criarCatalogoInicial();
  salvarProdutos(iniciais);
  return iniciais;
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

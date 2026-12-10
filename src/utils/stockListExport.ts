import { Produto } from '../types/inventory';

export type FormatoListaExportacao = 'simples' | 'json';

export interface ItemListaExportada {
  nome: string;
  disponivel: boolean;
  categoria: string;
}

export interface GrupoCategoriaExportada {
  categoria: string;
  itens: ItemListaExportada[];
}

/**
 * Agrupa somente os produtos disponíveis (quantidade > 0) por categoria exata,
 * preservando o nome exato do produto.
 */
export function agruparProdutosParaLista(
  produtos: Produto[]
): GrupoCategoriaExportada[] {
  const disponiveis = produtos.filter((p) => p.quantidade > 0);
  const mapa = new Map<string, ItemListaExportada[]>();

  for (const produto of disponiveis) {
    const listaCat = mapa.get(produto.categoria) ?? [];
    listaCat.push({
      nome: produto.nome,
      disponivel: true,
      categoria: produto.categoria,
    });
    mapa.set(produto.categoria, listaCat);
  }

  return Array.from(mapa.entries())
    .sort(([catA], [catB]) => catA.localeCompare(catB, 'pt-BR'))
    .map(([categoria, itens]) => ({
      categoria,
      itens: itens.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
    }));
}

/**
 * Formata os grupos de categorias disponíveis em texto pronto para copiar e colar.
 */
export function formatarListaEstoqueTexto(
  grupos: GrupoCategoriaExportada[],
  formato: FormatoListaExportacao
): string {
  if (grupos.length === 0) return '';

  if (formato === 'json') {
    const objetoPorCategoria: Record<string, ItemListaExportada[]> = {};
    for (const grupo of grupos) {
      objetoPorCategoria[grupo.categoria] = grupo.itens;
    }
    return JSON.stringify(objetoPorCategoria, null, 2);
  }

  return grupos
    .map((grupo) => {
      const linhas = grupo.itens.map((item) => `- ${item.nome}`);
      return `${grupo.categoria}\n${linhas.join('\n')}`;
    })
    .join('\n\n');
}

import { Produto } from '../types/inventory';

export type FormatoListaExportacao = 'padrao' | 'simples' | 'json';
export type EscopoListaExportacao = 'disponiveis' | 'todos';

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
 * Agrupa os produtos por categoria exata, preservando o nome exato e a disponibilidade booleana.
 */
export function agruparProdutosParaLista(
  produtos: Produto[],
  escopo: EscopoListaExportacao
): GrupoCategoriaExportada[] {
  const filtrados =
    escopo === 'disponiveis'
      ? produtos.filter((p) => p.quantidade > 0)
      : produtos;

  const mapa = new Map<string, ItemListaExportada[]>();

  for (const produto of filtrados) {
    const listaCat = mapa.get(produto.categoria) ?? [];
    listaCat.push({
      nome: produto.nome,
      disponivel: produto.quantidade > 0,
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
 * Formata os grupos de categorias em texto pronto para copiar e colar.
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

  if (formato === 'simples') {
    return grupos
      .map((grupo) => {
        const linhas = grupo.itens.map(
          (item) => `- ${item.nome} (${item.disponivel ? 'Sim' : 'Não'})`
        );
        return `${grupo.categoria}\n${linhas.join('\n')}`;
      })
      .join('\n\n');
  }

  // Formato padrão: separado por categoria, com nome exato e disponibilidade em Sim/Não
  return grupos
    .map((grupo) => {
      const linhas = grupo.itens.map(
        (item) =>
          `- ${item.nome} | Disponível: ${item.disponivel ? 'Sim' : 'Não'}`
      );
      return `${grupo.categoria}\n${linhas.join('\n')}`;
    })
    .join('\n\n');
}

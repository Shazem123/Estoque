import { CategoriaProduto, Produto } from '../types/inventory';

/**
 * Catálogo inicial de exemplo com linhas conhecidas da Wepink.
 * Inclui itens com estoque normal, estoque baixo (1 a 3 unidades),
 * itens em falta (0 unidades) e um item sem preço para demonstrar
 * o campo opcional logo no primeiro acesso.
 */
export function criarCatalogoInicial(): Produto[] {
  const agora = new Date().toISOString();

  return [
    {
      id: 'wp-001',
      nome: 'Desodorante Colônia Viki Dark 100ml',
      categoria: CategoriaProduto.Perfumaria,
      quantidade: 14,
      estoqueMinimo: 5,
      precoCentavos: 14990,
      atualizadoEm: agora,
    },
    {
      id: 'wp-002',
      nome: 'Desodorante Colônia King Blue Spicy 100ml',
      categoria: CategoriaProduto.Perfumaria,
      quantidade: 2,
      estoqueMinimo: 4,
      precoCentavos: 15990,
      atualizadoEm: agora,
    },
    {
      id: 'wp-003',
      nome: 'Body Splash Bomb One Impact 200ml',
      categoria: CategoriaProduto.BodySplash,
      quantidade: 22,
      estoqueMinimo: 6,
      precoCentavos: 6990,
      atualizadoEm: agora,
    },
    {
      id: 'wp-004',
      nome: 'Body Splash Heaven V 200ml',
      categoria: CategoriaProduto.BodySplash,
      quantidade: 0,
      estoqueMinimo: 5,
      precoCentavos: 6990,
      atualizadoEm: agora,
    },
    {
      id: 'wp-005',
      nome: 'Sérum Facial Vitamina C 30ml',
      categoria: CategoriaProduto.Skincare,
      quantidade: 9,
      estoqueMinimo: 3,
      precoCentavos: 8990,
      atualizadoEm: agora,
    },
    {
      id: 'wp-006',
      nome: 'Espuma de Limpeza Facial 150ml',
      categoria: CategoriaProduto.Skincare,
      quantidade: 0,
      estoqueMinimo: 3,
      precoCentavos: null,
      atualizadoEm: agora,
    },
    {
      id: 'wp-007',
      nome: 'Base Líquida Alta Cobertura',
      categoria: CategoriaProduto.Maquiagem,
      quantidade: 3,
      estoqueMinimo: 3,
      precoCentavos: 7990,
      atualizadoEm: agora,
    },
    {
      id: 'wp-008',
      nome: 'Gloss Labial Hidratante Pink',
      categoria: CategoriaProduto.Maquiagem,
      quantidade: 18,
      estoqueMinimo: 5,
      precoCentavos: 4490,
      atualizadoEm: agora,
    },
    {
      id: 'wp-009',
      nome: 'Shampoo Hidratante Reconstrutor 300ml',
      categoria: CategoriaProduto.Cabelos,
      quantidade: 7,
      estoqueMinimo: 3,
      precoCentavos: 5490,
      atualizadoEm: agora,
    },
    {
      id: 'wp-010',
      nome: 'Body Cream Hidratante Desodorante 200g',
      categoria: CategoriaProduto.BanhoECorpo,
      quantidade: 11,
      estoqueMinimo: 4,
      precoCentavos: 5990,
      atualizadoEm: agora,
    },
  ];
}

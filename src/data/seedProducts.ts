import { Produto } from '../types/inventory';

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
      nome: 'DESODORANTE COLÔNIA VIKI DARK 100ML',
      categoria: 'Perfumaria',
      quantidade: 14,
      estoqueMinimo: 5,
      precoCentavos: 14990,
      atualizadoEm: agora,
    },
    {
      id: 'wp-002',
      nome: 'DESODORANTE COLÔNIA KING BLUE SPICY 100ML',
      categoria: 'Perfumaria',
      quantidade: 2,
      estoqueMinimo: 4,
      precoCentavos: 15990,
      atualizadoEm: agora,
    },
    {
      id: 'wp-003',
      nome: 'BODY SPLASH BOMB ONE IMPACT 200ML',
      categoria: 'Body Splash',
      quantidade: 22,
      estoqueMinimo: 6,
      precoCentavos: 6990,
      atualizadoEm: agora,
    },
    {
      id: 'wp-004',
      nome: 'BODY SPLASH HEAVEN V 200ML',
      categoria: 'Body Splash',
      quantidade: 0,
      estoqueMinimo: 5,
      precoCentavos: 6990,
      atualizadoEm: agora,
    },
    {
      id: 'wp-005',
      nome: 'SÉRUM FACIAL VITAMINA C 30ML',
      categoria: 'Skincare',
      quantidade: 9,
      estoqueMinimo: 3,
      precoCentavos: 8990,
      atualizadoEm: agora,
    },
    {
      id: 'wp-006',
      nome: 'ESPUMA DE LIMPEZA FACIAL 150ML',
      categoria: 'Skincare',
      quantidade: 0,
      estoqueMinimo: 3,
      precoCentavos: null,
      atualizadoEm: agora,
    },
    {
      id: 'wp-007',
      nome: 'BASE LÍQUIDA ALTA COBERTURA',
      categoria: 'Maquiagem',
      quantidade: 3,
      estoqueMinimo: 3,
      precoCentavos: 7990,
      atualizadoEm: agora,
    },
    {
      id: 'wp-008',
      nome: 'GLOSS LABIAL HIDRATANTE PINK',
      categoria: 'Maquiagem',
      quantidade: 18,
      estoqueMinimo: 5,
      precoCentavos: 4490,
      atualizadoEm: agora,
    },
    {
      id: 'wp-009',
      nome: 'SHAMPOO HIDRATANTE RECONSTRUTOR 300ML',
      categoria: 'Cabelos',
      quantidade: 7,
      estoqueMinimo: 3,
      precoCentavos: 5490,
      atualizadoEm: agora,
    },
    {
      id: 'wp-010',
      nome: 'BODY CREAM HIDRATANTE DESODORANTE 200G',
      categoria: 'Banho & Corpo',
      quantidade: 11,
      estoqueMinimo: 4,
      precoCentavos: 5990,
      atualizadoEm: agora,
    },
  ];
}

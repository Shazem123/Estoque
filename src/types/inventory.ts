/**
 * Tipos e contratos principais do domínio de estoque da Wepink.
 * Separar os tipos em um arquivo próprio ajuda toda a aplicação (UI e serviço local)
 * a "falar a mesma língua", evitando erros de digitação e campos inválidos.
 */

export enum CategoriaProduto {
  Perfumaria = 'Perfumaria',
  BodySplash = 'Body Splash',
  Skincare = 'Skincare',
  Maquiagem = 'Maquiagem',
  Cabelos = 'Cabelos',
  BanhoECorpo = 'Banho & Corpo',
}

export const TODAS_CATEGORIAS: CategoriaProduto[] = [
  CategoriaProduto.Perfumaria,
  CategoriaProduto.BodySplash,
  CategoriaProduto.Skincare,
  CategoriaProduto.Maquiagem,
  CategoriaProduto.Cabelos,
  CategoriaProduto.BanhoECorpo,
];

export const ESTOQUE_MINIMO_PADRAO = 3;

export interface Produto {
  id: string;
  nome: string;
  categoria: CategoriaProduto;
  /** Sempre número inteiro >= 0 (regra do MVP proíbe estoque negativo). */
  quantidade: number;
  /** Limite definido pelo usuário para sinalizar "Estoque baixo" (inteiro >= 0). */
  estoqueMinimo: number;
  /**
   * Preço opcional em centavos inteiros de Real (R$).
   * Exemplo: R$ 69,90 é salvo como 6990. Null significa "sem preço informado".
   */
  precoCentavos: number | null;
  atualizadoEm: string;
}

export interface ProdutoInput {
  nome: string;
  categoria: CategoriaProduto;
  quantidade: number;
  estoqueMinimo: number;
  precoCentavos: number | null;
}

export type FiltroDisponibilidade = 'todos' | 'disponiveis' | 'baixo' | 'falta';

export type TemaApp = 'light' | 'dark';

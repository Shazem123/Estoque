/**
 * Tipos e contratos principais do domínio de estoque compartilhado da Wepink.
 */

export type CategoriaProduto = string;

export interface CategoriaItem {
  id: string;
  name: CategoriaProduto;
  /** Preço padrão opcional em centavos de Real (R$). Null significa sem preço padrão. */
  precoPadraoCentavos: number | null;
}

export const CATEGORIAS_PADRAO: CategoriaProduto[] = [
  'Perfumaria',
  'Body Splash',
  'Skincare',
  'Maquiagem',
  'Cabelos',
  'Banho & Corpo',
];

export const ESTOQUE_MINIMO_PADRAO = 3;

export interface Produto {
  id: string;
  nome: string;
  categoria: CategoriaProduto;
  /** Sempre número inteiro >= 0 (proíbe estoque negativo). */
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

export type PapelMembro = 'admin' | 'editor';

export interface MembroEquipe {
  userId: string;
  displayName: string;
  email: string;
  role: PapelMembro;
  criadoEm: string;
}

export interface ConviteEquipe {
  id: string;
  email: string;
  role: PapelMembro;
  criadoEm: string;
}

export type FiltroDisponibilidade = 'todos' | 'disponiveis' | 'baixo' | 'falta';

export type AbaApp = 'estoque' | 'categorias' | 'equipe';

export type TemaApp = 'light' | 'dark';

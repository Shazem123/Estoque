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

export type AbaApp = 'estoque' | 'historico' | 'categorias' | 'equipe' | 'lista';

export type SubAbaLista = 'pedido' | 'vendas' | 'lista';

export type TemaApp = 'light' | 'dark';

export type FormaPagamento =
  | 'pix'
  | 'dinheiro'
  | 'cartao_credito'
  | 'cartao_debito'
  | 'a_combinar';

export const FORMAS_PAGAMENTO_LABEL: Record<FormaPagamento, string> = {
  pix: 'Pix',
  cartao_credito: 'Cartão de crédito',
  cartao_debito: 'Cartão de débito',
  dinheiro: 'Dinheiro',
  a_combinar: 'A combinar',
};

export type ModoMensagemWhatsApp = 'orcamento' | 'pedido_confirmado';

export interface ItemPedidoRascunho {
  productId: string;
  quantidade: number;
  /** Preço unitário em centavos para este pedido (pode sobrescrever o preço do catálogo). */
  precoUnitarioCentavos: number | null;
}

export interface FecharVendaPedidoInput {
  itens: {
    productId: string;
    quantidade: number;
    precoUnitarioCentavos: number;
  }[];
  clienteNome: string;
  formaPagamento: FormaPagamento;
  descontoCentavos: number;
  observacoes: string;
}

export interface LancamentoFinanceiro {
  id: string;
  tipo: 'venda';
  origem: 'pedido_whatsapp';
  clienteNome: string;
  formaPagamento: FormaPagamento;
  subtotalCentavos: number;
  descontoCentavos: number;
  totalCentavos: number;
  totalUnidades: number;
  totalItensDistintos: number;
  resumoItens: string;
  observacoes: string;
  batchId: string;
  actorUid: string;
  actorName: string;
  criadoEm: string;
}

export interface ItemLancamentoFinanceiro {
  id: string;
  entryId: string;
  productId: string;
  productName: string;
  categoria: CategoriaProduto;
  quantidade: number;
  precoUnitarioCentavos: number;
  subtotalCentavos: number;
  criadoEm: string;
}

export type TipoMovimentacao =
  | 'entrada'
  | 'saida'
  | 'criacao'
  | 'edicao'
  | 'exclusao';

export interface MovimentacaoEstoque {
  id: string;
  productId: string;
  productName: string;
  categoria: CategoriaProduto;
  tipo: TipoMovimentacao;
  quantidadeAnterior: number;
  quantidadeNova: number;
  delta: number;
  resumoAlteracoes: string;
  actorUid: string;
  actorName: string;
  batchId: string;
  criadoEm: string;
}

export type PeriodoHistorico = 'hoje' | '7d' | '30d' | 'tudo' | 'custom';

export type FiltroTipoHistorico = 'todas' | 'saida' | 'entrada' | 'outros';

export type AlteracaoPendente =
  | {
      tipo: 'update';
      productId: string;
      /** Snapshot do produto na nuvem no momento em que o rascunho foi iniciado. */
      base: Produto;
      /** Novo estado desejado pelo usuário antes de confirmar. */
      novo: ProdutoInput;
    }
  | {
      tipo: 'delete';
      productId: string;
      base: Produto;
    };

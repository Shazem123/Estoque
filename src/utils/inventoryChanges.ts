import { AlteracaoPendente, Produto, ProdutoInput } from '../types/inventory';
import { formatarReal } from './currency';

const MAX_RESUMO_LEN = 240;

export function produtoParaInput(produto: Produto): ProdutoInput {
  return {
    nome: produto.nome,
    categoria: produto.categoria,
    quantidade: produto.quantidade,
    estoqueMinimo: produto.estoqueMinimo,
    precoCentavos: produto.precoCentavos,
  };
}

export interface CampoAlterado {
  rotulo: string;
  anterior: string;
  novo: string;
}

/**
 * Lista todas as alterações de campos cadastrais (exceto quantidade) entre o estado salvo e o desejado.
 */
export function listarCamposEditados(
  anterior: Produto,
  novo: ProdutoInput
): CampoAlterado[] {
  const campos: CampoAlterado[] = [];

  if (anterior.nome !== novo.nome) {
    campos.push({
      rotulo: 'Nome',
      anterior: anterior.nome,
      novo: novo.nome,
    });
  }

  if (anterior.categoria !== novo.categoria) {
    campos.push({
      rotulo: 'Categoria',
      anterior: anterior.categoria,
      novo: novo.categoria,
    });
  }

  if (anterior.precoCentavos !== novo.precoCentavos) {
    campos.push({
      rotulo: 'Preço',
      anterior: formatarReal(anterior.precoCentavos),
      novo: formatarReal(novo.precoCentavos),
    });
  }

  if (anterior.estoqueMinimo !== novo.estoqueMinimo) {
    campos.push({
      rotulo: 'Estoque mín.',
      anterior: String(anterior.estoqueMinimo),
      novo: String(novo.estoqueMinimo),
    });
  }

  return campos;
}

/**
 * Gera texto compacto (<= 240 chars) descrevendo mudanças cadastrais para persistir no histórico.
 */
export function construirResumoAlteracoes(
  anterior: Produto,
  novo: ProdutoInput
): string {
  const campos = listarCamposEditados(anterior, novo);
  if (campos.length === 0) return '';

  const texto = campos
    .map((c) => `${c.rotulo}: ${c.anterior} → ${c.novo}`)
    .join(' · ');

  if (texto.length <= MAX_RESUMO_LEN) return texto;
  return `${texto.slice(0, MAX_RESUMO_LEN - 1)}…`;
}

/**
 * Verifica se um rascunho de edição ainda difere do estado atual salvo na nuvem.
 */
export function temDiferencaProduto(
  atualCloud: Produto,
  novo: ProdutoInput
): boolean {
  return (
    atualCloud.nome !== novo.nome ||
    atualCloud.categoria !== novo.categoria ||
    atualCloud.quantidade !== novo.quantidade ||
    atualCloud.estoqueMinimo !== novo.estoqueMinimo ||
    atualCloud.precoCentavos !== novo.precoCentavos
  );
}

export interface ResumoPendencias {
  totalItens: number;
  totalEntradasUnidades: number;
  totalSaidasUnidades: number;
  totalEditados: number;
  totalExclusoes: number;
  itensComConflitoRemoto: number;
}

/**
 * Calcula totais consolidados das alterações pendentes em comparação com o estado atual na nuvem.
 */
export function calcularResumoPendencias(
  pendencias: Record<string, AlteracaoPendente>,
  mapaProdutosCloud: Map<string, Produto>
): ResumoPendencias {
  let totalItens = 0;
  let totalEntradasUnidades = 0;
  let totalSaidasUnidades = 0;
  let totalEditados = 0;
  let totalExclusoes = 0;
  let itensComConflitoRemoto = 0;

  for (const pendencia of Object.values(pendencias)) {
    const atualCloud = mapaProdutosCloud.get(pendencia.productId);
    if (!atualCloud) continue;

    if (pendencia.tipo === 'delete') {
      totalItens += 1;
      totalExclusoes += 1;
      if (atualCloud.quantidade !== pendencia.base.quantidade) {
        itensComConflitoRemoto += 1;
      }
      continue;
    }

    if (!temDiferencaProduto(atualCloud, pendencia.novo)) continue;

    totalItens += 1;
    const delta = pendencia.novo.quantidade - atualCloud.quantidade;
    if (delta > 0) totalEntradasUnidades += delta;
    if (delta < 0) totalSaidasUnidades += Math.abs(delta);

    const camposEditados = listarCamposEditados(atualCloud, pendencia.novo);
    if (camposEditados.length > 0) {
      totalEditados += 1;
    }

    if (
      atualCloud.quantidade !== pendencia.base.quantidade ||
      atualCloud.nome !== pendencia.base.nome ||
      atualCloud.categoria !== pendencia.base.categoria ||
      atualCloud.precoCentavos !== pendencia.base.precoCentavos ||
      atualCloud.estoqueMinimo !== pendencia.base.estoqueMinimo
    ) {
      itensComConflitoRemoto += 1;
    }
  }

  return {
    totalItens,
    totalEntradasUnidades,
    totalSaidasUnidades,
    totalEditados,
    totalExclusoes,
    itensComConflitoRemoto,
  };
}

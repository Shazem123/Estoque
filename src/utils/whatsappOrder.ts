import {
  FormaPagamento,
  FORMAS_PAGAMENTO_LABEL,
  ModoMensagemWhatsApp,
  Produto,
} from '../types/inventory';
import { formatarReal } from './currency';

export interface ItemPedidoResolvido {
  produto: Produto;
  quantidade: number;
  precoUnitarioCentavos: number | null;
  subtotalCentavos: number | null;
}

export interface TotaisPedido {
  totalItensDistintos: number;
  totalUnidades: number;
  subtotalCentavos: number;
  descontoAplicadoCentavos: number;
  totalCentavos: number;
  itensSemPreco: number;
}

export function calcularTotaisPedido(
  itens: ItemPedidoResolvido[],
  descontoBrutoCentavos: number
): TotaisPedido {
  let totalUnidades = 0;
  let subtotalCentavos = 0;
  let itensSemPreco = 0;

  for (const item of itens) {
    totalUnidades += item.quantidade;
    if (item.subtotalCentavos === null) {
      itensSemPreco += 1;
    } else {
      subtotalCentavos += item.subtotalCentavos;
    }
  }

  const descontoLimpo = Number.isFinite(descontoBrutoCentavos)
    ? Math.max(0, Math.round(descontoBrutoCentavos))
    : 0;
  const descontoAplicadoCentavos = Math.min(descontoLimpo, subtotalCentavos);
  const totalCentavos = Math.max(0, subtotalCentavos - descontoAplicadoCentavos);

  return {
    totalItensDistintos: itens.length,
    totalUnidades,
    subtotalCentavos,
    descontoAplicadoCentavos,
    totalCentavos,
    itensSemPreco,
  };
}

export function gerarResumoItensPedido(
  itens: { productName: string; quantidade: number }[]
): string {
  const partes = itens.map((item) => `${item.quantidade}x ${item.productName}`);
  const completo = partes.join(', ');
  if (completo.length <= 500) return completo;
  return `${completo.slice(0, 497)}...`;
}

export interface OpcoesMensagemWhatsApp {
  itens: ItemPedidoResolvido[];
  totais: TotaisPedido;
  clienteNome: string;
  formaPagamento: FormaPagamento;
  observacoes: string;
  modo: ModoMensagemWhatsApp;
}

/**
 * Monta mensagem pronta para WhatsApp (com negrito nativo *texto*)
 * contendo os produtos selecionados, quantidades, desconto e total.
 */
export function formatarMensagemWhatsApp({
  itens,
  totais,
  clienteNome,
  formaPagamento,
  observacoes,
  modo,
}: OpcoesMensagemWhatsApp): string {
  if (itens.length === 0) return '';

  const nomeLimpo = clienteNome.trim();
  const obsLimpa = observacoes.trim();
  const saudacao = nomeLimpo ? `Olá, ${nomeLimpo}!` : 'Olá!';
  const cabecalho =
    modo === 'orcamento'
      ? `${saudacao} Segue o orçamento do seu pedido Wepink:`
      : `${saudacao} Seu pedido Wepink foi confirmado:`;

  const linhasItens = itens.map((item) => {
    if (item.precoUnitarioCentavos === null || item.subtotalCentavos === null) {
      return `• ${item.quantidade}x ${item.produto.nome} — A confirmar`;
    }
    const subtotalTexto = formatarReal(item.subtotalCentavos);
    if (item.quantidade > 1) {
      const unitarioTexto = formatarReal(item.precoUnitarioCentavos);
      return `• ${item.quantidade}x ${item.produto.nome} — ${subtotalTexto} (${unitarioTexto} un.)`;
    }
    return `• ${item.quantidade}x ${item.produto.nome} — ${subtotalTexto}`;
  });

  const blocoValores: string[] = [];
  if (totais.descontoAplicadoCentavos > 0) {
    blocoValores.push(`*Subtotal:* ${formatarReal(totais.subtotalCentavos)}`);
    blocoValores.push(
      `*Desconto:* -${formatarReal(totais.descontoAplicadoCentavos)}`
    );
  }

  const sufixoPendente =
    totais.itensSemPreco > 0 ? ' (+ itens a confirmar)' : '';
  blocoValores.push(
    `*Total:* ${formatarReal(totais.totalCentavos)}${sufixoPendente}`
  );
  blocoValores.push(
    `*Pagamento:* ${FORMAS_PAGAMENTO_LABEL[formaPagamento]}`
  );

  if (obsLimpa) {
    blocoValores.push(`*Observação:* ${obsLimpa}`);
  }

  const encerramento =
    modo === 'orcamento'
      ? 'Fico no aguardo da sua confirmação para separar o pedido!'
      : 'Obrigado pela preferência! Assim que estiver pronto para entrega/retirada, te aviso por aqui.';

  return [
    cabecalho,
    '',
    '*Itens do pedido*',
    ...linhasItens,
    '',
    ...blocoValores,
    '',
    encerramento,
  ].join('\n');
}

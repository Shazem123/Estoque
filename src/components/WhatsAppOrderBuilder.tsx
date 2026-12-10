import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  MessageSquareText,
  Minus,
  PackageCheck,
  PackageOpen,
  Plus,
  Search,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import {
  FecharVendaPedidoInput,
  FormaPagamento,
  FORMAS_PAGAMENTO_LABEL,
  ModoMensagemWhatsApp,
  Produto,
} from '../types/inventory';
import {
  centavosParaInput,
  formatarReal,
  parseInputParaCentavos,
} from '../utils/currency';
import {
  calcularTotaisPedido,
  formatarMensagemWhatsApp,
  ItemPedidoResolvido,
} from '../utils/whatsappOrder';

interface ItemSelecionadoLocal {
  quantidade: number;
  precoInput: string;
  precoEditadoManualmente: boolean;
}

interface WhatsAppOrderBuilderProps {
  produtosCloud: Produto[];
  temAlteracoesPendentes: boolean;
  onAbrirRevisaoPendencias: () => void;
  onFecharVenda: (input: FecharVendaPedidoInput) => Promise<{
    totalCentavos: number;
    totalUnidades: number;
  }>;
  onCopiado?: () => void;
  onVerVendasLancadas: () => void;
  onVoltarEstoque: () => void;
}

const OPCOES_PAGAMENTO: FormaPagamento[] = [
  'pix',
  'cartao_credito',
  'cartao_debito',
  'dinheiro',
  'a_combinar',
];

export function WhatsAppOrderBuilder({
  produtosCloud,
  temAlteracoesPendentes,
  onAbrirRevisaoPendencias,
  onFecharVenda,
  onCopiado,
  onVerVendasLancadas,
  onVoltarEstoque,
}: WhatsAppOrderBuilderProps) {
  const [termoBusca, setTermoBusca] = useState('');
  const [categoriaFiltro, setCategoriaFiltro] = useState<string>('Todas');

  // Mapa productId -> estado do item no pedido
  const [itensSelecionados, setItensSelecionados] = useState<
    Record<string, ItemSelecionadoLocal>
  >({});

  // Detalhes do orçamento/venda
  const [clienteNome, setClienteNome] = useState('');
  const [formaPagamento, setFormaPagamento] = useState<FormaPagamento>('pix');
  const [descontoInput, setDescontoInput] = useState('');
  const [observacoes, setObservacoes] = useState('');
  const [modoMensagem, setModoMensagem] =
    useState<ModoMensagemWhatsApp>('orcamento');

  // Feedback de cópia e fechamento
  const [copiadoRecentemente, setCopiadoRecentemente] = useState(false);
  const [erroCopia, setErroCopia] = useState<string | null>(null);
  const [modalConfirmacaoAberto, setModalConfirmacaoAberto] = useState(false);
  const [fechandoVenda, setFechandoVenda] = useState(false);
  const [erroFechamento, setErroFechamento] = useState<string | null>(null);
  const [ultimaVendaFechada, setUltimaVendaFechada] = useState<{
    totalCentavos: number;
    totalUnidades: number;
  } | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (!copiadoRecentemente) return;
    const timer = window.setTimeout(() => setCopiadoRecentemente(false), 2400);
    return () => window.clearTimeout(timer);
  }, [copiadoRecentemente]);

  const produtosDisponiveis = useMemo(
    () =>
      produtosCloud
        .filter((p) => p.quantidade > 0)
        .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
    [produtosCloud]
  );

  const mapaProdutosDisponiveis = useMemo(
    () => new Map(produtosDisponiveis.map((p) => [p.id, p])),
    [produtosDisponiveis]
  );

  // Sincroniza itens selecionados caso o estoque em nuvem mude em tempo real
  useEffect(() => {
    setItensSelecionados((atual) => {
      const chaves = Object.keys(atual);
      if (chaves.length === 0) return atual;

      let mudou = false;
      const proximo: Record<string, ItemSelecionadoLocal> = {};

      for (const id of chaves) {
        const prod = mapaProdutosDisponiveis.get(id);
        if (!prod) {
          mudou = true;
          continue;
        }
        const item = atual[id];
        const qtdClamped = Math.min(item.quantidade, prod.quantidade);
        const precoSync = item.precoEditadoManualmente
          ? item.precoInput
          : centavosParaInput(prod.precoCentavos);

        if (qtdClamped !== item.quantidade || precoSync !== item.precoInput) {
          mudou = true;
          proximo[id] = {
            ...item,
            quantidade: qtdClamped,
            precoInput: precoSync,
          };
        } else {
          proximo[id] = item;
        }
      }

      return mudou ? proximo : atual;
    });
  }, [mapaProdutosDisponiveis]);

  const categoriasDisponiveis = useMemo(() => {
    const conjunto = new Set<string>();
    for (const p of produtosDisponiveis) {
      if (p.categoria) conjunto.add(p.categoria);
    }
    return Array.from(conjunto).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [produtosDisponiveis]);

  const produtosFiltrados = useMemo(() => {
    const busca = termoBusca.trim().toLowerCase();
    return produtosDisponiveis.filter((p) => {
      if (categoriaFiltro !== 'Todas' && p.categoria !== categoriaFiltro) {
        return false;
      }
      if (busca !== '') {
        const matchNome = p.nome.toLowerCase().includes(busca);
        const matchCat = p.categoria.toLowerCase().includes(busca);
        if (!matchNome && !matchCat) return false;
      }
      return true;
    });
  }, [produtosDisponiveis, categoriaFiltro, termoBusca]);

  // Validação do desconto digitado
  const validacaoDesconto = useMemo(
    () => parseInputParaCentavos(descontoInput),
    [descontoInput]
  );
  const descontoCentavos = validacaoDesconto.ok
    ? (validacaoDesconto.centavos ?? 0)
    : 0;

  // Resolve itens selecionados com preço validado e subtotal
  const { itensResolvidos, errosPrecoPorId } = useMemo(() => {
    const resolvidos: ItemPedidoResolvido[] = [];
    const erros: Record<string, string> = {};

    for (const [productId, item] of Object.entries(itensSelecionados)) {
      const produto = mapaProdutosDisponiveis.get(productId);
      if (!produto || item.quantidade <= 0) continue;

      const parsed = parseInputParaCentavos(item.precoInput);
      let precoUnitarioCentavos: number | null = null;
      if (!parsed.ok) {
        erros[productId] = parsed.erro;
      } else {
        precoUnitarioCentavos = parsed.centavos;
      }

      const subtotalCentavos =
        precoUnitarioCentavos !== null
          ? precoUnitarioCentavos * item.quantidade
          : null;

      resolvidos.push({
        produto,
        quantidade: item.quantidade,
        precoUnitarioCentavos,
        subtotalCentavos,
      });
    }

    resolvidos.sort((a, b) =>
      a.produto.nome.localeCompare(b.produto.nome, 'pt-BR')
    );

    return { itensResolvidos: resolvidos, errosPrecoPorId: erros };
  }, [itensSelecionados, mapaProdutosDisponiveis]);

  const totais = useMemo(
    () => calcularTotaisPedido(itensResolvidos, descontoCentavos),
    [itensResolvidos, descontoCentavos]
  );

  const mensagemWhatsApp = useMemo(
    () =>
      formatarMensagemWhatsApp({
        itens: itensResolvidos,
        totais,
        clienteNome,
        formaPagamento,
        observacoes,
        modo: modoMensagem,
      }),
    [itensResolvidos, totais, clienteNome, formaPagamento, observacoes, modoMensagem]
  );

  const temErroPrecoItem = Object.keys(errosPrecoPorId).length > 0;
  const descontoMaiorQueSubtotal =
    validacaoDesconto.ok &&
    (validacaoDesconto.centavos ?? 0) > totais.subtotalCentavos &&
    totais.subtotalCentavos > 0;

  const podeFecharVenda =
    itensResolvidos.length > 0 &&
    totais.itensSemPreco === 0 &&
    !temErroPrecoItem &&
    validacaoDesconto.ok &&
    !temAlteracoesPendentes &&
    !fechandoVenda;

  const ajustarQuantidadeItem = (produto: Produto, delta: number) => {
    setUltimaVendaFechada(null);
    setErroFechamento(null);

    setItensSelecionados((atual) => {
      const existente = atual[produto.id];
      const qtdAtual = existente?.quantidade ?? 0;
      const novaQtd = Math.max(0, Math.min(produto.quantidade, qtdAtual + delta));

      if (novaQtd === qtdAtual) return atual;

      const proximo = { ...atual };
      if (novaQtd === 0) {
        delete proximo[produto.id];
      } else {
        proximo[produto.id] = {
          quantidade: novaQtd,
          precoInput:
            existente?.precoInput ?? centavosParaInput(produto.precoCentavos),
          precoEditadoManualmente: existente?.precoEditadoManualmente ?? false,
        };
      }
      return proximo;
    });
  };

  const removerItem = (productId: string) => {
    setItensSelecionados((atual) => {
      if (!(productId in atual)) return atual;
      const proximo = { ...atual };
      delete proximo[productId];
      return proximo;
    });
  };

  const atualizarPrecoItem = (productId: string, valor: string) => {
    setItensSelecionados((atual) => {
      const existente = atual[productId];
      if (!existente) return atual;
      return {
        ...atual,
        [productId]: {
          ...existente,
          precoInput: valor,
          precoEditadoManualmente: true,
        },
      };
    });
  };

  const limparPedido = () => {
    setItensSelecionados({});
    setClienteNome('');
    setDescontoInput('');
    setObservacoes('');
    setFormaPagamento('pix');
    setModoMensagem('orcamento');
    setErroFechamento(null);
  };

  const copiarMensagem = async () => {
    if (!mensagemWhatsApp) return;
    setErroCopia(null);

    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(mensagemWhatsApp);
      } else {
        throw new Error('Clipboard API indisponível');
      }
      setCopiadoRecentemente(true);
      onCopiado?.();
    } catch {
      try {
        const el = textareaRef.current;
        if (!el) throw new Error('Área de texto indisponível');
        el.focus();
        el.select();
        const ok = document.execCommand('copy');
        if (!ok) throw new Error('Falha ao copiar');
        setCopiadoRecentemente(true);
        onCopiado?.();
      } catch {
        setErroCopia(
          'Não foi possível copiar automaticamente. Clique na mensagem e use Ctrl+C.'
        );
      }
    }
  };

  const confirmarFechamentoVenda = async () => {
    if (!podeFecharVenda) return;

    setFechandoVenda(true);
    setErroFechamento(null);

    try {
      const resultado = await onFecharVenda({
        itens: itensResolvidos.map((item) => ({
          productId: item.produto.id,
          quantidade: item.quantidade,
          precoUnitarioCentavos: item.precoUnitarioCentavos ?? 0,
        })),
        clienteNome,
        formaPagamento,
        descontoCentavos: totais.descontoAplicadoCentavos,
        observacoes,
      });

      setModalConfirmacaoAberto(false);
      limparPedido();
      setUltimaVendaFechada(resultado);
    } catch (error) {
      setErroFechamento(
        error instanceof Error
          ? error.message
          : 'Não foi possível concluir a venda. Tente novamente.'
      );
    } finally {
      setFechandoVenda(false);
    }
  };

  if (produtosDisponiveis.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-zinc-200 bg-white px-6 py-14 text-center dark:border-zinc-800 dark:bg-zinc-900">
        <PackageOpen
          className="h-9 w-9 text-zinc-400 dark:text-zinc-500"
          aria-hidden="true"
        />
        <h2 className="mt-4 text-base font-semibold text-zinc-900 dark:text-zinc-100">
          Nenhum produto disponível em estoque
        </h2>
        <p className="mt-1.5 max-w-md text-sm text-zinc-500 dark:text-zinc-400">
          Adicione unidades ao estoque para montar pedidos e orçamentos para o WhatsApp.
        </p>
        <div className="mt-5">
          <button
            type="button"
            onClick={onVoltarEstoque}
            className="rounded-lg bg-[#E11D74] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#BE185D] cursor-pointer dark:bg-[#F43F8E] dark:text-zinc-950 dark:hover:bg-[#E11D74] dark:hover:text-white"
          >
            Voltar ao Estoque
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {temAlteracoesPendentes && (
        <div
          role="status"
          className="flex flex-col gap-2.5 rounded-lg border border-amber-200 bg-amber-50/90 px-4 py-3 text-xs text-amber-900 sm:flex-row sm:items-center sm:justify-between dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200"
        >
          <span>
            Existem alterações pendentes no estoque. Você pode montar e copiar o orçamento agora, mas salve ou descarte as pendências antes de <strong>fechar a venda</strong>.
          </span>
          <button
            type="button"
            onClick={onAbrirRevisaoPendencias}
            className="self-start rounded-md border border-amber-300 bg-white px-3 py-1.5 text-xs font-medium text-amber-900 transition-colors hover:bg-amber-100 whitespace-nowrap shrink-0 cursor-pointer sm:self-auto dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100 dark:hover:bg-amber-900"
          >
            Revisar pendências
          </button>
        </div>
      )}

      {ultimaVendaFechada && (
        <div
          role="status"
          className="flex flex-col gap-3 rounded-lg border border-emerald-200 bg-emerald-50/90 px-4 py-3 text-xs text-emerald-900 sm:flex-row sm:items-center sm:justify-between dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200"
        >
          <div className="flex items-start gap-2.5">
            <CheckCircle2
              className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
              aria-hidden="true"
            />
            <span>
              Venda fechada com sucesso:{' '}
              <strong className="font-mono tabular-nums">
                {formatarReal(ultimaVendaFechada.totalCentavos)}
              </strong>{' '}
              ({ultimaVendaFechada.totalUnidades}{' '}
              {ultimaVendaFechada.totalUnidades === 1 ? 'unidade' : 'unidades'}). Baixa aplicada no estoque, registrada no histórico e lançada no financeiro.
            </span>
          </div>
          <button
            type="button"
            onClick={onVerVendasLancadas}
            className="self-start rounded-md border border-emerald-300 bg-white px-3 py-1.5 text-xs font-medium text-emerald-800 transition-colors hover:bg-emerald-100 whitespace-nowrap shrink-0 cursor-pointer sm:self-auto dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-200 dark:hover:bg-emerald-900"
          >
            Ver vendas lançadas
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Coluna Esquerda: Catálogo disponível para seleção */}
        <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white lg:col-span-7 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="space-y-3 border-b border-zinc-200 p-4 sm:p-5 dark:border-zinc-800">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-50">
                1. Selecione os produtos
              </h2>
              <span className="text-xs text-zinc-500 dark:text-zinc-400">
                <strong className="font-mono font-semibold text-zinc-800 tabular-nums dark:text-zinc-200">
                  {produtosFiltrados.length}
                </strong>{' '}
                {produtosFiltrados.length === 1 ? 'disponível' : 'disponíveis'}
              </span>
            </div>

            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-zinc-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={termoBusca}
                onChange={(e) => setTermoBusca(e.target.value)}
                placeholder="Buscar produto ou categoria..."
                aria-label="Buscar produto para adicionar ao pedido"
                className="w-full rounded-lg border border-zinc-200 bg-zinc-50 py-2 pr-3 pl-9 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-[#E11D74] focus:bg-white focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-[#F43F8E]"
              />
            </div>

            {categoriasDisponiveis.length > 1 && (
              <div
                role="tablist"
                aria-label="Filtrar catálogo por categoria"
                className="flex items-center gap-1.5 overflow-x-auto pb-0.5"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={categoriaFiltro === 'Todas'}
                  onClick={() => setCategoriaFiltro('Todas')}
                  className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    categoriaFiltro === 'Todas'
                      ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                      : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200 hover:text-zinc-900 dark:bg-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-700 dark:hover:text-zinc-100'
                  }`}
                >
                  Todas
                </button>
                {categoriasDisponiveis.map((cat) => {
                  const ativo = categoriaFiltro === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      role="tab"
                      aria-selected={ativo}
                      onClick={() => setCategoriaFiltro(cat)}
                      className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        ativo
                          ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                          : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200 hover:text-zinc-900 dark:bg-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-700 dark:hover:text-zinc-100'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {produtosFiltrados.length === 0 ? (
            <div className="px-5 py-12 text-center">
              <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                Nenhum produto encontrado com os filtros atuais.
              </p>
              <button
                type="button"
                onClick={() => {
                  setTermoBusca('');
                  setCategoriaFiltro('Todas');
                }}
                className="mt-2 text-xs font-medium text-[#E11D74] hover:underline cursor-pointer dark:text-[#F43F8E]"
              >
                Limpar filtros
              </button>
            </div>
          ) : (
            <ul className="max-h-[620px] divide-y divide-zinc-100 overflow-y-auto dark:divide-zinc-800/80">
              {produtosFiltrados.map((produto) => {
                const selecionado = itensSelecionados[produto.id];
                const qtdNoPedido = selecionado?.quantidade ?? 0;
                const noLimite = qtdNoPedido >= produto.quantidade;

                return (
                  <li
                    key={produto.id}
                    className={`flex items-center justify-between gap-3 px-4 py-3 transition-colors sm:px-5 ${
                      qtdNoPedido > 0
                        ? 'bg-[#E11D74]/[0.04] dark:bg-[#F43F8E]/[0.06]'
                        : 'hover:bg-zinc-50 dark:hover:bg-zinc-800/40'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
                        {produto.nome}
                      </p>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                        <span>{produto.categoria}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          Estoque: {produto.quantidade}
                        </span>
                        <span aria-hidden="true">·</span>
                        {produto.precoCentavos !== null ? (
                          <span className="font-mono font-medium text-zinc-800 tabular-nums dark:text-zinc-200">
                            {formatarReal(produto.precoCentavos)}
                          </span>
                        ) : (
                          <span className="font-medium text-amber-600 dark:text-amber-400">
                            Sem preço
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center shrink-0">
                      {qtdNoPedido === 0 ? (
                        <button
                          type="button"
                          onClick={() => ajustarQuantidadeItem(produto, 1)}
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:border-[#E11D74] hover:text-[#E11D74] whitespace-nowrap shrink-0 cursor-pointer dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:border-[#F43F8E] dark:hover:text-[#F43F8E]"
                        >
                          <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>Adicionar</span>
                        </button>
                      ) : (
                        <div className="inline-flex items-center rounded-lg border border-zinc-200 bg-white dark:border-zinc-700 dark:bg-zinc-900">
                          <button
                            type="button"
                            onClick={() => ajustarQuantidadeItem(produto, -1)}
                            aria-label={`Diminuir quantidade de ${produto.nome}`}
                            className="inline-flex h-9 w-9 items-center justify-center text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900 cursor-pointer dark:text-zinc-300 dark:hover:bg-zinc-800"
                          >
                            <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <span className="min-w-[2.25rem] text-center font-mono text-xs font-semibold text-zinc-900 tabular-nums dark:text-zinc-100">
                            {qtdNoPedido}
                          </span>
                          <button
                            type="button"
                            onClick={() => ajustarQuantidadeItem(produto, 1)}
                            disabled={noLimite}
                            aria-label={`Aumentar quantidade de ${produto.nome}`}
                            title={
                              noLimite
                                ? 'Limite máximo do estoque disponível atingido'
                                : 'Adicionar mais 1 unidade'
                            }
                            className="inline-flex h-9 w-9 items-center justify-center text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer dark:text-zinc-300 dark:hover:bg-zinc-800"
                          >
                            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Coluna Direita: Resumo do pedido, mensagem WhatsApp e fechamento */}
        <div className="divide-y divide-zinc-200 overflow-hidden rounded-xl border border-zinc-200 bg-white lg:col-span-5 dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900">
          {/* Seção 1: Itens do pedido */}
          <div className="p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShoppingBag
                  className="h-4 w-4 text-[#E11D74] shrink-0 dark:text-[#F43F8E]"
                  aria-hidden="true"
                />
                <h2 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-50">
                  2. Resumo do pedido
                </h2>
              </div>

              {itensResolvidos.length > 0 && (
                <button
                  type="button"
                  onClick={limparPedido}
                  className="text-xs font-medium text-zinc-500 transition-colors hover:text-red-600 cursor-pointer dark:text-zinc-400 dark:hover:text-red-400"
                >
                  Limpar
                </button>
              )}
            </div>

            {itensResolvidos.length === 0 ? (
              <p className="mt-4 py-6 text-center text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                Clique em <strong>Adicionar</strong> nos produtos ao lado para montar o orçamento e gerar a mensagem do WhatsApp automaticamente.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-zinc-100 dark:divide-zinc-800/80">
                {itensResolvidos.map((item) => {
                  const local = itensSelecionados[item.produto.id];
                  const erroPreco = errosPrecoPorId[item.produto.id];
                  const semPreco = item.precoUnitarioCentavos === null && !erroPreco;

                  return (
                    <li key={item.produto.id} className="space-y-2 py-3 first:pt-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                            {item.quantidade}x {item.produto.nome}
                          </p>
                          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                            {item.produto.categoria} · Estoque: {item.produto.quantidade}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono text-xs font-semibold text-zinc-900 tabular-nums dark:text-zinc-100">
                            {item.subtotalCentavos !== null
                              ? formatarReal(item.subtotalCentavos)
                              : 'Sem preço'}
                          </span>
                          <button
                            type="button"
                            onClick={() => removerItem(item.produto.id)}
                            aria-label={`Remover ${item.produto.nome} do pedido`}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-zinc-400 transition-colors hover:bg-red-50 hover:text-red-600 cursor-pointer dark:hover:bg-red-950/40 dark:hover:text-red-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-3">
                        <div className="inline-flex items-center rounded-md border border-zinc-200 bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-950">
                          <button
                            type="button"
                            onClick={() => ajustarQuantidadeItem(item.produto, -1)}
                            aria-label={`Diminuir ${item.produto.nome}`}
                            className="inline-flex h-7 w-7 items-center justify-center text-zinc-600 hover:text-zinc-900 cursor-pointer dark:text-zinc-400 dark:hover:text-zinc-100"
                          >
                            <Minus className="h-3 w-3" aria-hidden="true" />
                          </button>
                          <span className="min-w-[1.75rem] text-center font-mono text-xs font-semibold text-zinc-900 tabular-nums dark:text-zinc-100">
                            {item.quantidade}
                          </span>
                          <button
                            type="button"
                            onClick={() => ajustarQuantidadeItem(item.produto, 1)}
                            disabled={item.quantidade >= item.produto.quantidade}
                            aria-label={`Aumentar ${item.produto.nome}`}
                            className="inline-flex h-7 w-7 items-center justify-center text-zinc-600 hover:text-zinc-900 disabled:opacity-40 cursor-pointer dark:text-zinc-400 dark:hover:text-zinc-100"
                          >
                            <Plus className="h-3 w-3" aria-hidden="true" />
                          </button>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <label
                            htmlFor={`preco-item-${item.produto.id}`}
                            className="text-[11px] text-zinc-500 dark:text-zinc-400"
                          >
                            Unit. R$
                          </label>
                          <input
                            id={`preco-item-${item.produto.id}`}
                            type="text"
                            inputMode="decimal"
                            value={local?.precoInput ?? ''}
                            onChange={(e) =>
                              atualizarPrecoItem(item.produto.id, e.target.value)
                            }
                            placeholder="0,00"
                            className={`w-24 rounded-md border px-2 py-1 text-right font-mono text-xs tabular-nums focus:outline-none ${
                              erroPreco || semPreco
                                ? 'border-amber-400 bg-amber-50/50 text-zinc-900 focus:border-amber-500 dark:border-amber-700 dark:bg-amber-950/30 dark:text-zinc-100'
                                : 'border-zinc-200 bg-white text-zinc-900 focus:border-[#E11D74] dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-[#F43F8E]'
                            }`}
                          />
                        </div>
                      </div>

                      {erroPreco && (
                        <p className="text-[11px] text-red-600 dark:text-red-400">
                          {erroPreco}
                        </p>
                      )}
                      {semPreco && (
                        <p className="text-[11px] text-amber-700 dark:text-amber-400">
                          Informe o valor unitário para poder fechar esta venda no financeiro.
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Seção 2: Dados do cliente, pagamento e desconto */}
          <div className="space-y-3 p-4 sm:p-5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="pedido-cliente"
                  className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                >
                  Cliente (opcional)
                </label>
                <input
                  id="pedido-cliente"
                  type="text"
                  maxLength={100}
                  value={clienteNome}
                  onChange={(e) => setClienteNome(e.target.value)}
                  placeholder="Ex.: Ana Paula"
                  className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-[#E11D74] focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-[#F43F8E]"
                />
              </div>

              <div>
                <label
                  htmlFor="pedido-pagamento"
                  className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                >
                  Forma de pagamento
                </label>
                <select
                  id="pedido-pagamento"
                  value={formaPagamento}
                  onChange={(e) =>
                    setFormaPagamento(e.target.value as FormaPagamento)
                  }
                  className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-900 focus:border-[#E11D74] focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-[#F43F8E]"
                >
                  {OPCOES_PAGAMENTO.map((forma) => (
                    <option key={forma} value={forma}>
                      {FORMAS_PAGAMENTO_LABEL[forma]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="pedido-desconto"
                  className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                >
                  Desconto (R$)
                </label>
                <input
                  id="pedido-desconto"
                  type="text"
                  inputMode="decimal"
                  value={descontoInput}
                  onChange={(e) => setDescontoInput(e.target.value)}
                  placeholder="0,00"
                  className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 font-mono text-xs text-zinc-900 tabular-nums placeholder:text-zinc-400 focus:border-[#E11D74] focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-[#F43F8E]"
                />
                {!validacaoDesconto.ok && (
                  <p className="mt-1 text-[11px] text-red-600 dark:text-red-400">
                    {validacaoDesconto.erro}
                  </p>
                )}
                {descontoMaiorQueSubtotal && (
                  <p className="mt-1 text-[11px] text-amber-600 dark:text-amber-400">
                    Desconto limitado ao subtotal do pedido.
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="pedido-observacao"
                  className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                >
                  Observação (opcional)
                </label>
                <input
                  id="pedido-observacao"
                  type="text"
                  maxLength={240}
                  value={observacoes}
                  onChange={(e) => setObservacoes(e.target.value)}
                  placeholder="Ex.: Sacola para presente"
                  className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-[#E11D74] focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-[#F43F8E]"
                />
              </div>
            </div>

            {/* Resumo de valores */}
            <div className="space-y-1.5 border-t border-zinc-100 pt-3 text-xs dark:border-zinc-800">
              <div className="flex items-center justify-between text-zinc-600 dark:text-zinc-400">
                <span>
                  Subtotal ({totais.totalItensDistintos}{' '}
                  {totais.totalItensDistintos === 1 ? 'item' : 'itens'} ·{' '}
                  {totais.totalUnidades}{' '}
                  {totais.totalUnidades === 1 ? 'un.' : 'uns.'})
                </span>
                <span className="font-mono tabular-nums">
                  {formatarReal(totais.subtotalCentavos)}
                </span>
              </div>

              {totais.descontoAplicadoCentavos > 0 && (
                <div className="flex items-center justify-between text-emerald-700 dark:text-emerald-400">
                  <span>Desconto aplicado</span>
                  <span className="font-mono tabular-nums">
                    -{formatarReal(totais.descontoAplicadoCentavos)}
                  </span>
                </div>
              )}

              <div className="flex items-baseline justify-between pt-1">
                <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                  Total do pedido
                </span>
                <span className="font-mono text-lg font-bold text-zinc-900 tabular-nums dark:text-zinc-50">
                  {formatarReal(totais.totalCentavos)}
                </span>
              </div>
            </div>
          </div>

          {/* Seção 3: Mensagem WhatsApp + Ações */}
          <div className="space-y-3 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <MessageSquareText
                  className="h-4 w-4 text-emerald-600 shrink-0 dark:text-emerald-400"
                  aria-hidden="true"
                />
                <h3 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                  Mensagem para WhatsApp
                </h3>
              </div>

              <div
                role="tablist"
                aria-label="Tom da mensagem do WhatsApp"
                className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-zinc-100 p-0.5 dark:border-zinc-800 dark:bg-zinc-950"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={modoMensagem === 'orcamento'}
                  onClick={() => setModoMensagem('orcamento')}
                  className={`rounded px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    modoMensagem === 'orcamento'
                      ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-100'
                      : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                  }`}
                >
                  Orçamento
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={modoMensagem === 'pedido_confirmado'}
                  onClick={() => setModoMensagem('pedido_confirmado')}
                  className={`rounded px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    modoMensagem === 'pedido_confirmado'
                      ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-100'
                      : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                  }`}
                >
                  Confirmado
                </button>
              </div>
            </div>

            <label htmlFor="mensagem-whatsapp-preview" className="sr-only">
              Prévia da mensagem formatada para WhatsApp
            </label>
            <textarea
              id="mensagem-whatsapp-preview"
              ref={textareaRef}
              readOnly
              value={mensagemWhatsApp}
              placeholder="Selecione os produtos para visualizar a mensagem pronta para enviar ao cliente..."
              rows={Math.min(14, Math.max(6, mensagemWhatsApp.split('\n').length + 1))}
              spellCheck={false}
              onFocus={(e) => {
                if (e.currentTarget.value) e.currentTarget.select();
              }}
              className="w-full resize-y rounded-lg border border-zinc-200 bg-zinc-50 p-3 font-mono text-xs leading-relaxed text-zinc-900 placeholder:font-sans placeholder:text-zinc-400 focus:border-[#E11D74] focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-[#F43F8E]"
            />

            {erroCopia && (
              <p className="text-xs text-red-600 dark:text-red-400">
                {erroCopia}
              </p>
            )}

            <div className="flex flex-col gap-2 pt-1">
              <button
                type="button"
                disabled={!mensagemWhatsApp}
                onClick={() => void copiarMensagem()}
                className="inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg border border-zinc-200 bg-white px-4 py-2 text-xs sm:text-sm font-medium text-zinc-800 transition-colors hover:border-emerald-500 hover:text-emerald-700 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E11D74] dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:border-emerald-500 dark:hover:text-emerald-300"
              >
                {copiadoRecentemente ? (
                  <>
                    <Check className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                    <span>Mensagem copiada</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Copiar mensagem WhatsApp</span>
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={!podeFecharVenda}
                onClick={() => {
                  setErroFechamento(null);
                  setModalConfirmacaoAberto(true);
                }}
                className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg bg-[#E11D74] px-4 py-2.5 text-xs sm:text-sm font-medium text-white transition-colors hover:bg-[#BE185D] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E11D74] dark:bg-[#F43F8E] dark:text-zinc-950 dark:hover:bg-[#E11D74] dark:hover:text-white"
              >
                <PackageCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Fechar venda · Baixar estoque e lançar</span>
              </button>

              {itensResolvidos.length > 0 && totais.itensSemPreco > 0 && (
                <p className="flex items-center gap-1.5 text-[11px] text-amber-700 dark:text-amber-400">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    Preencha o preço unitário de todos os itens para fechar a venda.
                  </span>
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Modal de confirmação de fechamento da venda */}
      {modalConfirmacaoAberto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="titulo-confirmar-venda"
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 p-4 backdrop-blur-[2px]"
        >
          <div className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-xl dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-start justify-between gap-4 border-b border-zinc-200 px-5 py-4 dark:border-zinc-800">
              <div>
                <h2
                  id="titulo-confirmar-venda"
                  className="font-display text-base font-bold text-zinc-900 dark:text-zinc-50"
                >
                  Confirmar fechamento da venda
                </h2>
                <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                  A baixa será aplicada imediatamente no estoque e o valor será lançado no financeiro.
                </p>
              </div>
              <button
                type="button"
                disabled={fechandoVenda}
                onClick={() => setModalConfirmacaoAberto(false)}
                aria-label="Fechar janela de confirmação"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-700 disabled:opacity-50 cursor-pointer dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-4 overflow-y-auto px-5 py-4">
              {erroFechamento && (
                <div
                  role="alert"
                  className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300"
                >
                  {erroFechamento}
                </div>
              )}

              <div>
                <h3 className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Baixa no estoque ({totais.totalUnidades}{' '}
                  {totais.totalUnidades === 1 ? 'unidade' : 'unidades'})
                </h3>
                <ul className="mt-2 divide-y divide-zinc-100 rounded-lg border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
                  {itensResolvidos.map((item) => (
                    <li
                      key={item.produto.id}
                      className="flex items-center justify-between gap-3 px-3 py-2 text-xs"
                    >
                      <span className="truncate font-medium text-zinc-900 dark:text-zinc-100">
                        {item.produto.nome}
                      </span>
                      <span className="font-mono text-zinc-600 tabular-nums shrink-0 dark:text-zinc-400">
                        {item.produto.quantidade} →{' '}
                        <strong className="text-zinc-900 dark:text-zinc-100">
                          {item.produto.quantidade - item.quantidade}
                        </strong>{' '}
                        <span className="text-red-600 dark:text-red-400">
                          (-{item.quantidade})
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-3.5 py-3 text-xs dark:border-zinc-800 dark:bg-zinc-950">
                <div className="flex items-center justify-between text-zinc-600 dark:text-zinc-400">
                  <span>Lançamento financeiro</span>
                  <span className="font-medium text-zinc-900 dark:text-zinc-100">
                    Venda · {FORMAS_PAGAMENTO_LABEL[formaPagamento]}
                  </span>
                </div>
                {clienteNome.trim() && (
                  <div className="flex items-center justify-between text-zinc-600 dark:text-zinc-400">
                    <span>Cliente</span>
                    <span className="font-medium text-zinc-900 dark:text-zinc-100">
                      {clienteNome.trim()}
                    </span>
                  </div>
                )}
                {totais.descontoAplicadoCentavos > 0 && (
                  <div className="flex items-center justify-between text-zinc-600 dark:text-zinc-400">
                    <span>Desconto</span>
                    <span className="font-mono tabular-nums">
                      -{formatarReal(totais.descontoAplicadoCentavos)}
                    </span>
                  </div>
                )}
                <div className="flex items-baseline justify-between border-t border-zinc-200 pt-2 dark:border-zinc-800">
                  <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                    Valor total a lançar
                  </span>
                  <span className="font-mono text-base font-bold text-emerald-600 tabular-nums dark:text-emerald-400">
                    {formatarReal(totais.totalCentavos)}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-col-reverse gap-2 border-t border-zinc-200 px-5 py-3.5 sm:flex-row sm:justify-end dark:border-zinc-800">
              <button
                type="button"
                disabled={fechandoVenda}
                onClick={() => setModalConfirmacaoAberto(false)}
                className="inline-flex min-h-[38px] items-center justify-center rounded-lg border border-zinc-200 bg-white px-4 py-2 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-50 disabled:opacity-50 cursor-pointer dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={fechandoVenda}
                onClick={() => void confirmarFechamentoVenda()}
                className="inline-flex min-h-[38px] items-center justify-center gap-2 rounded-lg bg-[#E11D74] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#BE185D] disabled:opacity-60 cursor-pointer dark:bg-[#F43F8E] dark:text-zinc-950 dark:hover:bg-[#E11D74] dark:hover:text-white"
              >
                <PackageCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  {fechandoVenda
                    ? 'Registrando venda...'
                    : 'Confirmar baixa e lançar venda'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

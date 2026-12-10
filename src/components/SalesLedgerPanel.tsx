import { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  ReceiptText,
  ShoppingBag,
} from 'lucide-react';
import {
  FormaPagamento,
  FORMAS_PAGAMENTO_LABEL,
  ItemLancamentoFinanceiro,
  LancamentoFinanceiro,
} from '../types/inventory';
import { formatarReal } from '../utils/currency';

type PeriodoVendas = 'hoje' | '7d' | '30d' | 'tudo';

interface SalesLedgerPanelProps {
  lancamentos: LancamentoFinanceiro[];
  carregando: boolean;
  temMais: boolean;
  onCarregarMais: () => void;
  onCarregarItens: (entryId: string) => Promise<ItemLancamentoFinanceiro[]>;
  onIrParaPedido: () => void;
}

const OPCOES_PERIODO: { id: PeriodoVendas; rotulo: string }[] = [
  { id: 'hoje', rotulo: 'Hoje' },
  { id: '7d', rotulo: '7 dias' },
  { id: '30d', rotulo: '30 dias' },
  { id: 'tudo', rotulo: 'Tudo' },
];

const OPCOES_PAGAMENTO: ('todas' | FormaPagamento)[] = [
  'todas',
  'pix',
  'cartao_credito',
  'cartao_debito',
  'dinheiro',
  'a_combinar',
];

const formatadorDataHora = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

function formatarDataHora(iso: string): string {
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return '—';
  return formatadorDataHora.format(data);
}

export function SalesLedgerPanel({
  lancamentos,
  carregando,
  temMais,
  onCarregarMais,
  onCarregarItens,
  onIrParaPedido,
}: SalesLedgerPanelProps) {
  const [periodo, setPeriodo] = useState<PeriodoVendas>('30d');
  const [filtroPagamento, setFiltroPagamento] = useState<
    'todas' | FormaPagamento
  >('todas');
  const [expandidos, setExpandidos] = useState<Record<string, boolean>>({});
  const [itensPorVenda, setItensPorVenda] = useState<
    Record<string, ItemLancamentoFinanceiro[]>
  >({});
  const [carregandoItensId, setCarregandoItensId] = useState<
    Record<string, boolean>
  >({});
  const [erroItensId, setErroItensId] = useState<Record<string, string>>({});

  const lancamentosFiltrados = useMemo(() => {
    const agora = new Date();
    let limiteMs: number | null = null;

    if (periodo === 'hoje') {
      const inicioHoje = new Date(
        agora.getFullYear(),
        agora.getMonth(),
        agora.getDate()
      );
      limiteMs = inicioHoje.getTime();
    } else if (periodo === '7d') {
      limiteMs = agora.getTime() - 7 * 24 * 60 * 60 * 1000;
    } else if (periodo === '30d') {
      limiteMs = agora.getTime() - 30 * 24 * 60 * 60 * 1000;
    }

    return lancamentos.filter((item) => {
      if (
        filtroPagamento !== 'todas' &&
        item.formaPagamento !== filtroPagamento
      ) {
        return false;
      }
      if (limiteMs !== null) {
        const ms = new Date(item.criadoEm).getTime();
        if (!Number.isFinite(ms) || ms < limiteMs) return false;
      }
      return true;
    });
  }, [lancamentos, periodo, filtroPagamento]);

  const metricas = useMemo(() => {
    let faturamentoCentavos = 0;
    let descontoTotalCentavos = 0;
    let totalUnidades = 0;

    for (const item of lancamentosFiltrados) {
      faturamentoCentavos += item.totalCentavos;
      descontoTotalCentavos += item.descontoCentavos;
      totalUnidades += item.totalUnidades;
    }

    const totalVendas = lancamentosFiltrados.length;
    const ticketMedioCentavos =
      totalVendas > 0 ? Math.round(faturamentoCentavos / totalVendas) : 0;

    return {
      faturamentoCentavos,
      descontoTotalCentavos,
      totalVendas,
      totalUnidades,
      ticketMedioCentavos,
    };
  }, [lancamentosFiltrados]);

  const alternarDetalhes = async (entryId: string) => {
    const proximoAberto = !expandidos[entryId];
    setExpandidos((atual) => ({ ...atual, [entryId]: proximoAberto }));

    if (!proximoAberto || itensPorVenda[entryId] || carregandoItensId[entryId]) {
      return;
    }

    setCarregandoItensId((atual) => ({ ...atual, [entryId]: true }));
    setErroItensId((atual) => {
      const copia = { ...atual };
      delete copia[entryId];
      return copia;
    });

    try {
      const itens = await onCarregarItens(entryId);
      setItensPorVenda((atual) => ({ ...atual, [entryId]: itens }));
    } catch {
      setErroItensId((atual) => ({
        ...atual,
        [entryId]: 'Não foi possível carregar os itens detalhados desta venda.',
      }));
    } finally {
      setCarregandoItensId((atual) => ({ ...atual, [entryId]: false }));
    }
  };

  return (
    <div className="space-y-5">
      {/* KPIs do período */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
            Faturamento no período
          </p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-zinc-900 tabular-nums dark:text-zinc-50">
            {formatarReal(metricas.faturamentoCentavos)}
          </p>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            Ticket médio:{' '}
            <span className="font-mono font-medium text-zinc-700 tabular-nums dark:text-zinc-300">
              {formatarReal(metricas.ticketMedioCentavos)}
            </span>
          </p>
        </div>

        <div className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
            Vendas fechadas
          </p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-zinc-900 tabular-nums dark:text-zinc-50">
            {metricas.totalVendas}
          </p>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            {metricas.descontoTotalCentavos > 0
              ? `Descontos: ${formatarReal(metricas.descontoTotalCentavos)}`
              : 'Sem descontos no período'}
          </p>
        </div>

        <div className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
            Unidades vendidas
          </p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-zinc-900 tabular-nums dark:text-zinc-50">
            {metricas.totalUnidades}
          </p>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            Baixadas automaticamente do estoque
          </p>
        </div>
      </div>

      {/* Filtros de período e pagamento */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="tablist"
          aria-label="Filtrar vendas por período"
          className="inline-flex items-center gap-1 self-start rounded-lg border border-zinc-200 bg-zinc-100 p-1 dark:border-zinc-800 dark:bg-zinc-900"
        >
          {OPCOES_PERIODO.map((op) => {
            const ativo = periodo === op.id;
            return (
              <button
                key={op.id}
                type="button"
                role="tab"
                aria-selected={ativo}
                onClick={() => setPeriodo(op.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  ativo
                    ? 'bg-white text-[#E11D74] shadow-xs dark:bg-zinc-800 dark:text-[#F43F8E]'
                    : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                }`}
              >
                {op.rotulo}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <label
            htmlFor="filtro-pagamento-vendas"
            className="text-xs text-zinc-500 whitespace-nowrap dark:text-zinc-400"
          >
            Pagamento:
          </label>
          <select
            id="filtro-pagamento-vendas"
            value={filtroPagamento}
            onChange={(e) =>
              setFiltroPagamento(e.target.value as 'todas' | FormaPagamento)
            }
            className="rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 focus:border-[#E11D74] focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:focus:border-[#F43F8E]"
          >
            {OPCOES_PAGAMENTO.map((forma) => (
              <option key={forma} value={forma}>
                {forma === 'todas'
                  ? 'Todas as formas'
                  : FORMAS_PAGAMENTO_LABEL[forma]}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Lista de lançamentos */}
      {carregando ? (
        <div className="space-y-3 rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="h-14 w-full animate-pulse rounded-lg bg-zinc-100 dark:bg-zinc-800" />
          <div className="h-14 w-full animate-pulse rounded-lg bg-zinc-100 dark:bg-zinc-800" />
          <div className="h-14 w-full animate-pulse rounded-lg bg-zinc-100 dark:bg-zinc-800" />
        </div>
      ) : lancamentosFiltrados.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-zinc-200 bg-white px-6 py-14 text-center dark:border-zinc-800 dark:bg-zinc-900">
          <ReceiptText
            className="h-9 w-9 text-zinc-400 dark:text-zinc-500"
            aria-hidden="true"
          />
          <h2 className="mt-4 text-base font-semibold text-zinc-900 dark:text-zinc-100">
            Nenhuma venda lançada neste período
          </h2>
          <p className="mt-1.5 max-w-md text-sm text-zinc-500 dark:text-zinc-400">
            Quando você fechar um pedido pelo gerador de WhatsApp, a baixa no estoque e o lançamento financeiro aparecerão aqui automaticamente.
          </p>
          <div className="mt-5">
            <button
              type="button"
              onClick={onIrParaPedido}
              className="inline-flex items-center gap-2 rounded-lg bg-[#E11D74] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#BE185D] cursor-pointer dark:bg-[#F43F8E] dark:text-zinc-950 dark:hover:bg-[#E11D74] dark:hover:text-white"
            >
              <ShoppingBag className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Montar novo pedido</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
          <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
            {lancamentosFiltrados.map((venda) => {
              const aberto = Boolean(expandidos[venda.id]);
              const itensDetalhados = itensPorVenda[venda.id];
              const carregandoItens = Boolean(carregandoItensId[venda.id]);
              const erroItens = erroItensId[venda.id];

              return (
                <li key={venda.id} className="p-4 sm:px-5">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                        <span className="font-mono tabular-nums text-zinc-700 dark:text-zinc-300">
                          {formatarDataHora(venda.criadoEm)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{FORMAS_PAGAMENTO_LABEL[venda.formaPagamento]}</span>
                        {venda.clienteNome && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-medium text-zinc-800 dark:text-zinc-200">
                              {venda.clienteNome}
                            </span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span>Por {venda.actorName}</span>
                      </div>

                      <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                        {venda.resumoItens}
                      </p>

                      {venda.observacoes && (
                        <p className="text-xs text-zinc-500 dark:text-zinc-400">
                          Obs.: {venda.observacoes}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end sm:gap-1 shrink-0">
                      <div className="text-left sm:text-right">
                        <p className="font-mono text-base font-bold text-emerald-600 tabular-nums dark:text-emerald-400">
                          {formatarReal(venda.totalCentavos)}
                        </p>
                        <p className="text-[11px] text-zinc-500 tabular-nums dark:text-zinc-400">
                          {venda.totalUnidades}{' '}
                          {venda.totalUnidades === 1 ? 'un.' : 'uns.'}
                          {venda.descontoCentavos > 0
                            ? ` · Desc. ${formatarReal(venda.descontoCentavos)}`
                            : ''}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => void alternarDetalhes(venda.id)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-zinc-600 transition-colors hover:text-[#E11D74] cursor-pointer dark:text-zinc-400 dark:hover:text-[#F43F8E]"
                      >
                        <span>{aberto ? 'Ocultar itens' : 'Ver itens'}</span>
                        {aberto ? (
                          <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>

                  {aberto && (
                    <div className="mt-3 border-t border-zinc-100 pt-3 dark:border-zinc-800/80">
                      {carregandoItens ? (
                        <p className="text-xs text-zinc-500 dark:text-zinc-400">
                          Carregando itens da venda...
                        </p>
                      ) : erroItens ? (
                        <p className="text-xs text-red-600 dark:text-red-400">
                          {erroItens}
                        </p>
                      ) : itensDetalhados && itensDetalhados.length > 0 ? (
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-xs">
                            <thead>
                              <tr className="border-b border-zinc-100 text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                                <th className="py-1.5 pr-3 font-medium">Produto</th>
                                <th className="py-1.5 px-3 font-medium">Categoria</th>
                                <th className="py-1.5 px-3 text-right font-medium">Qtd</th>
                                <th className="py-1.5 px-3 text-right font-medium">Unitário</th>
                                <th className="py-1.5 pl-3 text-right font-medium">Subtotal</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/60">
                              {itensDetalhados.map((item) => (
                                <tr key={item.id}>
                                  <td className="py-1.5 pr-3 font-medium text-zinc-900 dark:text-zinc-100">
                                    {item.productName}
                                  </td>
                                  <td className="py-1.5 px-3 text-zinc-500 dark:text-zinc-400">
                                    {item.categoria}
                                  </td>
                                  <td className="py-1.5 px-3 text-right font-mono tabular-nums text-zinc-800 dark:text-zinc-200">
                                    {item.quantidade}
                                  </td>
                                  <td className="py-1.5 px-3 text-right font-mono tabular-nums text-zinc-600 dark:text-zinc-400">
                                    {formatarReal(item.precoUnitarioCentavos)}
                                  </td>
                                  <td className="py-1.5 pl-3 text-right font-mono font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                                    {formatarReal(item.subtotalCentavos)}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      ) : (
                        <p className="text-xs text-zinc-500 dark:text-zinc-400">
                          Nenhum item detalhado disponível para este registro.
                        </p>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>

          {temMais && (
            <div className="border-t border-zinc-200 p-4 text-center dark:border-zinc-800">
              <button
                type="button"
                onClick={onCarregarMais}
                className="rounded-lg border border-zinc-200 bg-white px-4 py-2 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-50 cursor-pointer dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
              >
                Carregar mais vendas
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

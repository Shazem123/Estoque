import { useMemo, useState } from 'react';
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  Calendar,
  Clock,
  Pencil,
  PlusCircle,
  Scale,
  Search,
  Trash2,
  TrendingDown,
  X,
} from 'lucide-react';
import {
  FiltroTipoHistorico,
  MovimentacaoEstoque,
  PeriodoHistorico,
  TipoMovimentacao,
} from '../types/inventory';

interface HistoryPanelProps {
  movimentacoes: MovimentacaoEstoque[];
  carregando: boolean;
  temMais: boolean;
  onCarregarMais: () => void;
  onIrParaEstoque: () => void;
}

const OPCOES_PERIODO: { id: PeriodoHistorico; rotulo: string }[] = [
  { id: 'hoje', rotulo: 'Hoje' },
  { id: '7d', rotulo: '7 dias' },
  { id: '30d', rotulo: '30 dias' },
  { id: 'tudo', rotulo: 'Tudo' },
  { id: 'custom', rotulo: 'Personalizado' },
];

const OPCOES_TIPO: { id: FiltroTipoHistorico; rotulo: string }[] = [
  { id: 'todas', rotulo: 'Todas' },
  { id: 'saida', rotulo: 'Saídas' },
  { id: 'entrada', rotulo: 'Entradas' },
  { id: 'outros', rotulo: 'Cadastros & Edições' },
];

const formatadorData = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});

const formatadorHora = new Intl.DateTimeFormat('pt-BR', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
});

function formatarDataHoraExata(iso: string): { data: string; hora: string } {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    return { data: '—', hora: '—' };
  }
  return {
    data: formatadorData.format(d),
    hora: formatadorHora.format(d),
  };
}

function dataLocalParaInput(data: Date): string {
  const ano = data.getFullYear();
  const mes = String(data.getMonth() + 1).padStart(2, '0');
  const dia = String(data.getDate()).padStart(2, '0');
  return `${ano}-${mes}-${dia}`;
}

function parseDataInputLocal(
  valor: string,
  fimDoDia: boolean
): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) return null;
  const [ano, mes, dia] = valor.split('-').map(Number);
  const d = fimDoDia
    ? new Date(ano, mes - 1, dia, 23, 59, 59, 999)
    : new Date(ano, mes - 1, dia, 0, 0, 0, 0);
  const ms = d.getTime();
  return Number.isNaN(ms) ? null : ms;
}

function formatarDataInputBr(valor: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) return valor;
  const [ano, mes, dia] = valor.split('-');
  return `${dia}/${mes}/${ano}`;
}

function inicioPeriodoMs(periodo: PeriodoHistorico): number | null {
  if (periodo === 'tudo' || periodo === 'custom') return null;
  const agora = new Date();
  if (periodo === 'hoje') {
    const inicioHoje = new Date(
      agora.getFullYear(),
      agora.getMonth(),
      agora.getDate(),
      0,
      0,
      0,
      0
    );
    return inicioHoje.getTime();
  }
  const dias = periodo === '7d' ? 7 : 30;
  return agora.getTime() - dias * 24 * 60 * 60 * 1000;
}

function TipoMovimentoTexto({ tipo }: { tipo: TipoMovimentacao }) {
  switch (tipo) {
    case 'entrada':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
          <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Entrada</span>
        </span>
      );
    case 'saida':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-600 dark:text-red-400 whitespace-nowrap">
          <ArrowDownRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Saída</span>
        </span>
      );
    case 'criacao':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-600 dark:text-sky-400 whitespace-nowrap">
          <PlusCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Criação</span>
        </span>
      );
    case 'edicao':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-600 dark:text-amber-400 whitespace-nowrap">
          <Pencil className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Edição</span>
        </span>
      );
    case 'exclusao':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-600 dark:text-red-400 whitespace-nowrap">
          <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Exclusão</span>
        </span>
      );
  }
}

interface ItemRankingSaida {
  productId: string;
  productName: string;
  categoria: string;
  totalSaidasUnidades: number;
  ocorrencias: number;
  percentual: number;
}

export function HistoryPanel({
  movimentacoes,
  carregando,
  temMais,
  onCarregarMais,
  onIrParaEstoque,
}: HistoryPanelProps) {
  const [periodo, setPeriodo] = useState<PeriodoHistorico>('30d');
  const [dataInicio, setDataInicio] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() - 7);
    return dataLocalParaInput(d);
  });
  const [dataFim, setDataFim] = useState<string>(() =>
    dataLocalParaInput(new Date())
  );
  const [filtroTipo, setFiltroTipo] = useState<FiltroTipoHistorico>('todas');
  const [termoBusca, setTermoBusca] = useState('');
  const [expandirRanking, setExpandirRanking] = useState(false);

  const intervaloInvalido =
    periodo === 'custom' &&
    dataInicio !== '' &&
    dataFim !== '' &&
    dataInicio > dataFim;

  // Filtra pelo período selecionado (incluindo intervalo customizado)
  const movimentacoesNoPeriodo = useMemo(() => {
    if (periodo === 'custom') {
      if (intervaloInvalido) return [];
      const inicioMs = dataInicio ? parseDataInputLocal(dataInicio, false) : null;
      const fimMs = dataFim ? parseDataInputLocal(dataFim, true) : null;

      return movimentacoes.filter((mov) => {
        const ts = new Date(mov.criadoEm).getTime();
        if (Number.isNaN(ts)) return false;
        if (inicioMs !== null && ts < inicioMs) return false;
        if (fimMs !== null && ts > fimMs) return false;
        return true;
      });
    }

    const limiteMs = inicioPeriodoMs(periodo);
    if (limiteMs === null) return movimentacoes;
    return movimentacoes.filter((mov) => {
      const ts = new Date(mov.criadoEm).getTime();
      return !Number.isNaN(ts) && ts >= limiteMs;
    });
  }, [movimentacoes, periodo, dataInicio, dataFim, intervaloInvalido]);

  // KPIs gerais e ranking de produtos que mais saem no período
  const analytics = useMemo(() => {
    let unidadesEntrada = 0;
    let qtdEventosEntrada = 0;
    let unidadesSaida = 0;
    let qtdEventosSaida = 0;

    const mapaSaidas = new Map<
      string,
      {
        productId: string;
        productName: string;
        categoria: string;
        totalSaidasUnidades: number;
        ocorrencias: number;
      }
    >();

    for (const mov of movimentacoesNoPeriodo) {
      if (mov.tipo === 'entrada') {
        unidadesEntrada += Math.max(0, mov.delta);
        qtdEventosEntrada += 1;
      } else if (mov.tipo === 'saida') {
        const saidaAbs = Math.abs(mov.delta);
        unidadesSaida += saidaAbs;
        qtdEventosSaida += 1;

        const chave = mov.productId || mov.productName.toLowerCase();
        const existente = mapaSaidas.get(chave);
        if (existente) {
          existente.totalSaidasUnidades += saidaAbs;
          existente.ocorrencias += 1;
        } else {
          mapaSaidas.set(chave, {
            productId: mov.productId,
            productName: mov.productName,
            categoria: mov.categoria,
            totalSaidasUnidades: saidaAbs,
            ocorrencias: 1,
          });
        }
      }
    }

    const ranking: ItemRankingSaida[] = Array.from(mapaSaidas.values())
      .sort((a, b) => {
        if (b.totalSaidasUnidades !== a.totalSaidasUnidades) {
          return b.totalSaidasUnidades - a.totalSaidasUnidades;
        }
        if (b.ocorrencias !== a.ocorrencias) {
          return b.ocorrencias - a.ocorrencias;
        }
        return a.productName.localeCompare(b.productName, 'pt-BR');
      })
      .map((item) => ({
        ...item,
        percentual:
          unidadesSaida > 0
            ? Math.round((item.totalSaidasUnidades / unidadesSaida) * 100)
            : 0,
      }));

    return {
      totalMovimentacoes: movimentacoesNoPeriodo.length,
      unidadesEntrada,
      qtdEventosEntrada,
      unidadesSaida,
      qtdEventosSaida,
      saldoLiquido: unidadesEntrada - unidadesSaida,
      ranking,
      maiorVolumeSaida: ranking[0]?.totalSaidasUnidades ?? 0,
    };
  }, [movimentacoesNoPeriodo]);

  // Filtro da tabela por tipo e busca textual
  const movimentacoesFiltradas = useMemo(() => {
    const busca = termoBusca.trim().toLowerCase();

    return movimentacoesNoPeriodo.filter((mov) => {
      if (filtroTipo === 'saida' && mov.tipo !== 'saida') return false;
      if (filtroTipo === 'entrada' && mov.tipo !== 'entrada') return false;
      if (
        filtroTipo === 'outros' &&
        mov.tipo !== 'criacao' &&
        mov.tipo !== 'edicao' &&
        mov.tipo !== 'exclusao'
      ) {
        return false;
      }

      if (busca !== '') {
        const matchNome = mov.productName.toLowerCase().includes(busca);
        const matchCat = mov.categoria.toLowerCase().includes(busca);
        const matchAtor = mov.actorName.toLowerCase().includes(busca);
        const matchResumo = mov.resumoAlteracoes.toLowerCase().includes(busca);
        if (!matchNome && !matchCat && !matchAtor && !matchResumo) {
          return false;
        }
      }

      return true;
    });
  }, [movimentacoesNoPeriodo, filtroTipo, termoBusca]);

  const rankingVisivel = expandirRanking
    ? analytics.ranking
    : analytics.ranking.slice(0, 5);

  const rotuloPeriodoAtivo = useMemo(() => {
    if (periodo === 'custom') {
      if (dataInicio && dataFim) {
        return `${formatarDataInputBr(dataInicio)} até ${formatarDataInputBr(dataFim)}`;
      }
      if (dataInicio) {
        return `a partir de ${formatarDataInputBr(dataInicio)}`;
      }
      if (dataFim) {
        return `até ${formatarDataInputBr(dataFim)}`;
      }
      return 'Personalizado';
    }
    return OPCOES_PERIODO.find((p) => p.id === periodo)?.rotulo ?? 'Período';
  }, [periodo, dataInicio, dataFim]);

  if (carregando) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="h-24 animate-pulse rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"
            />
          ))}
        </div>
        <div className="space-y-3 rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="h-5 w-48 animate-pulse rounded bg-zinc-100 dark:bg-zinc-800" />
          <div className="h-10 w-full animate-pulse rounded-lg bg-zinc-100 dark:bg-zinc-800" />
          <div className="h-10 w-full animate-pulse rounded-lg bg-zinc-100 dark:bg-zinc-800" />
          <div className="h-10 w-full animate-pulse rounded-lg bg-zinc-100 dark:bg-zinc-800" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Seletor de período e intervalo customizado */}
      <div className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
            <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              Período dos indicadores e movimentações:{' '}
              <strong className="font-mono font-medium text-zinc-800 tabular-nums dark:text-zinc-200">
                {rotuloPeriodoAtivo}
              </strong>
            </span>
          </div>

          <div
            role="tablist"
            aria-label="Filtrar período do histórico"
            className="inline-flex max-w-full items-center gap-1 self-start overflow-x-auto rounded-lg border border-zinc-200 bg-zinc-100 p-1 sm:self-auto dark:border-zinc-800 dark:bg-zinc-900"
          >
            {OPCOES_PERIODO.map((opcao) => {
              const ativo = periodo === opcao.id;
              return (
                <button
                  key={opcao.id}
                  type="button"
                  role="tab"
                  aria-selected={ativo}
                  onClick={() => setPeriodo(opcao.id)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                    ativo
                      ? 'bg-white text-[#E11D74] shadow-xs dark:bg-zinc-800 dark:text-[#F43F8E]'
                      : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                  }`}
                >
                  {opcao.rotulo}
                </button>
              );
            })}
          </div>
        </div>

        {periodo === 'custom' && (
          <div className="flex flex-col gap-3 rounded-xl border border-zinc-200 bg-white px-4 py-3 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex flex-wrap items-end gap-3">
              <div className="flex items-center gap-1.5 self-center text-xs font-medium text-zinc-600 dark:text-zinc-400">
                <Calendar
                  className="h-3.5 w-3.5 text-[#E11D74] shrink-0 dark:text-[#F43F8E]"
                  aria-hidden="true"
                />
                <span>Intervalo customizado</span>
              </div>

              <div>
                <label
                  htmlFor="historico-data-inicio"
                  className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400"
                >
                  Data inicial
                </label>
                <input
                  id="historico-data-inicio"
                  type="date"
                  value={dataInicio}
                  max={dataFim || undefined}
                  onChange={(e) => setDataInicio(e.target.value)}
                  className="mt-1 h-9 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 font-mono text-xs text-zinc-900 tabular-nums focus:border-[#E11D74] focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-[#F43F8E]"
                />
              </div>

              <div>
                <label
                  htmlFor="historico-data-fim"
                  className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400"
                >
                  Data final
                </label>
                <input
                  id="historico-data-fim"
                  type="date"
                  value={dataFim}
                  min={dataInicio || undefined}
                  onChange={(e) => setDataFim(e.target.value)}
                  className="mt-1 h-9 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 font-mono text-xs text-zinc-900 tabular-nums focus:border-[#E11D74] focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-[#F43F8E]"
                />
              </div>
            </div>

            {intervaloInvalido ? (
              <span
                role="alert"
                className="text-xs font-medium text-red-600 dark:text-red-400"
              >
                A data inicial não pode ser posterior à data final.
              </span>
            ) : (
              <button
                type="button"
                onClick={() => {
                  const hoje = dataLocalParaInput(new Date());
                  setDataInicio(hoje);
                  setDataFim(hoje);
                }}
                className="self-start text-xs font-medium text-[#E11D74] hover:underline sm:self-center cursor-pointer dark:text-[#F43F8E]"
              >
                Definir para hoje
              </button>
            )}
          </div>
        )}
      </div>

      {/* KPIs de Movimentação Geral */}
      <section
        aria-label="Indicadores gerais de movimentação"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <div className="flex flex-col justify-between rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm font-medium text-zinc-600 dark:text-zinc-400">
              Movimentações
            </span>
            <Activity
              className="h-4 w-4 text-zinc-400 dark:text-zinc-500"
              aria-hidden="true"
            />
          </div>
          <div className="mt-3 flex items-baseline gap-2.5">
            <span className="font-mono text-3xl font-semibold tracking-tight text-zinc-900 tabular-nums dark:text-zinc-50">
              {analytics.totalMovimentacoes}
            </span>
            <span className="text-xs text-zinc-500 dark:text-zinc-400">
              {analytics.totalMovimentacoes === 1 ? 'registro' : 'registros'}
            </span>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm font-medium text-zinc-600 dark:text-zinc-400">
              Entradas
            </span>
            <ArrowUpRight
              className="h-4 w-4 text-emerald-600 dark:text-emerald-400"
              aria-hidden="true"
            />
          </div>
          <div className="mt-3 flex items-baseline gap-2.5">
            <span className="font-mono text-3xl font-semibold tracking-tight text-emerald-600 tabular-nums dark:text-emerald-400">
              +{analytics.unidadesEntrada}
            </span>
            <span className="text-xs text-zinc-500 dark:text-zinc-400">
              un. ·{' '}
              <span className="font-mono tabular-nums">
                {analytics.qtdEventosEntrada}
              </span>{' '}
              {analytics.qtdEventosEntrada === 1 ? 'entrada' : 'entradas'}
            </span>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm font-medium text-zinc-600 dark:text-zinc-400">
              Saídas
            </span>
            <ArrowDownRight
              className="h-4 w-4 text-red-600 dark:text-red-400"
              aria-hidden="true"
            />
          </div>
          <div className="mt-3 flex items-baseline gap-2.5">
            <span className="font-mono text-3xl font-semibold tracking-tight text-red-600 tabular-nums dark:text-red-400">
              -{analytics.unidadesSaida}
            </span>
            <span className="text-xs text-zinc-500 dark:text-zinc-400">
              un. ·{' '}
              <span className="font-mono tabular-nums">
                {analytics.qtdEventosSaida}
              </span>{' '}
              {analytics.qtdEventosSaida === 1 ? 'saída' : 'saídas'}
            </span>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm font-medium text-zinc-600 dark:text-zinc-400">
              Saldo líquido
            </span>
            <Scale
              className="h-4 w-4 text-zinc-400 dark:text-zinc-500"
              aria-hidden="true"
            />
          </div>
          <div className="mt-3 flex items-baseline gap-2.5">
            <span
              className={`font-mono text-3xl font-semibold tracking-tight tabular-nums ${
                analytics.saldoLiquido > 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : analytics.saldoLiquido < 0
                    ? 'text-red-600 dark:text-red-400'
                    : 'text-zinc-900 dark:text-zinc-50'
              }`}
            >
              {analytics.saldoLiquido > 0
                ? `+${analytics.saldoLiquido}`
                : analytics.saldoLiquido}
            </span>
            <span className="text-xs text-zinc-500 dark:text-zinc-400">
              un. (entradas − saídas)
            </span>
          </div>
        </div>
      </section>

      {/* Ranking: Produtos que mais saem */}
      <section
        aria-label="Produtos que mais saem"
        className="rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900"
      >
        <div className="flex flex-col gap-1 border-b border-zinc-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800">
          <div>
            <h2 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-50">
              Produtos que mais saem
            </h2>
            <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
              Volume total de unidades retiradas do estoque em{' '}
              {rotuloPeriodoAtivo.toLowerCase()}.
            </p>
          </div>

          {analytics.ranking.length > 0 && (
            <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
              <TrendingDown
                className="h-3.5 w-3.5 text-[#E11D74] dark:text-[#F43F8E]"
                aria-hidden="true"
              />
              <span>
                <strong className="font-mono font-semibold text-zinc-800 tabular-nums dark:text-zinc-200">
                  {analytics.ranking.length}
                </strong>{' '}
                {analytics.ranking.length === 1
                  ? 'produto com saída'
                  : 'produtos com saída'}
              </span>
            </div>
          )}
        </div>

        {analytics.ranking.length === 0 ? (
          <div className="px-5 py-8 text-center text-sm text-zinc-500 dark:text-zinc-400">
            Nenhuma saída de produto registrada neste período.
          </div>
        ) : (
          <>
            <div className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
              {rankingVisivel.map((item, idx) => {
                const larguraBarra =
                  analytics.maiorVolumeSaida > 0
                    ? Math.max(
                        6,
                        Math.round(
                          (item.totalSaidasUnidades /
                            analytics.maiorVolumeSaida) *
                            100
                        )
                      )
                    : 0;
                const ehLider = idx === 0;

                return (
                  <div
                    key={item.productId || `${item.productName}-${idx}`}
                    className="flex flex-col gap-2 px-5 py-3.5 sm:flex-row sm:items-center sm:gap-4"
                  >
                    <div className="flex min-w-0 flex-1 items-baseline gap-3">
                      <span
                        className={`w-6 shrink-0 font-mono text-xs font-semibold tabular-nums ${
                          ehLider
                            ? 'text-[#E11D74] dark:text-[#F43F8E]'
                            : 'text-zinc-400 dark:text-zinc-500'
                        }`}
                      >
                        {String(idx + 1).padStart(2, '0')}
                      </span>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                          <span className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
                            {item.productName}
                          </span>
                          <span
                            aria-hidden="true"
                            className="text-xs text-zinc-300 dark:text-zinc-700"
                          >
                            ·
                          </span>
                          <span className="text-xs text-zinc-500 dark:text-zinc-400">
                            {item.categoria}
                          </span>
                        </div>

                        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                          <div
                            className={`h-full rounded-full transition-all duration-200 ${
                              ehLider
                                ? 'bg-[#E11D74] dark:bg-[#F43F8E]'
                                : 'bg-zinc-400 dark:bg-zinc-600'
                            }`}
                            style={{ width: `${larguraBarra}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="flex items-baseline justify-between gap-3 pl-9 sm:w-44 sm:flex-col sm:items-end sm:justify-center sm:gap-0.5 sm:pl-0 shrink-0">
                      <span className="font-mono text-sm font-semibold text-red-600 tabular-nums dark:text-red-400">
                        -{item.totalSaidasUnidades} un.
                      </span>
                      <span className="font-mono text-xs text-zinc-500 tabular-nums dark:text-zinc-400">
                        {item.ocorrencias}{' '}
                        {item.ocorrencias === 1 ? 'saída' : 'saídas'} ·{' '}
                        {item.percentual}%
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {analytics.ranking.length > 5 && (
              <div className="border-t border-zinc-100 px-5 py-2.5 text-center dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => setExpandirRanking((prev) => !prev)}
                  className="text-xs font-medium text-[#E11D74] hover:underline cursor-pointer dark:text-[#F43F8E]"
                >
                  {expandirRanking
                    ? 'Mostrar apenas top 5'
                    : `Ver todos os ${analytics.ranking.length} produtos com saída`}
                </button>
              </div>
            )}
          </>
        )}
      </section>

      {/* Filtros e Linha do Tempo de Movimentações */}
      <section aria-label="Registro de movimentações" className="space-y-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          {/* Busca no histórico */}
          <div className="relative w-full lg:max-w-sm">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-zinc-400 dark:text-zinc-500"
              aria-hidden="true"
            />
            <input
              type="search"
              value={termoBusca}
              onChange={(e) => setTermoBusca(e.target.value)}
              placeholder="Buscar produto, categoria ou membro..."
              aria-label="Buscar no histórico por produto, categoria ou responsável"
              className="w-full rounded-lg border border-zinc-200 bg-white py-2 pr-9 pl-9 text-sm text-zinc-900 placeholder:text-zinc-400 transition-colors focus:border-[#E11D74] focus:outline-none [&::-webkit-search-cancel-button]:appearance-none [&::-webkit-search-cancel-button]:hidden [&::-webkit-search-decoration]:appearance-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-[#F43F8E]"
            />
            {termoBusca.length > 0 && (
              <button
                type="button"
                onClick={() => setTermoBusca('')}
                aria-label="Limpar busca do histórico"
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-zinc-400 hover:text-zinc-700 cursor-pointer dark:text-zinc-500 dark:hover:text-zinc-200"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          {/* Filtro por tipo de movimentação */}
          <div
            role="tablist"
            aria-label="Filtrar por tipo de movimentação"
            className="flex items-center gap-1 overflow-x-auto rounded-lg border border-zinc-200 bg-zinc-100 p-1 dark:border-zinc-800 dark:bg-zinc-900"
          >
            {OPCOES_TIPO.map((opcao) => {
              const ativo = filtroTipo === opcao.id;
              return (
                <button
                  key={opcao.id}
                  type="button"
                  role="tab"
                  aria-selected={ativo}
                  onClick={() => setFiltroTipo(opcao.id)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                    ativo
                      ? 'bg-white text-[#E11D74] shadow-xs dark:bg-zinc-800 dark:text-[#F43F8E]'
                      : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                  }`}
                >
                  {opcao.rotulo}
                </button>
              );
            })}
          </div>
        </div>

        {/* Contagem exibida */}
        <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
          <span>
            Exibindo{' '}
            <strong className="font-mono font-semibold text-zinc-800 tabular-nums dark:text-zinc-200">
              {movimentacoesFiltradas.length}
            </strong>{' '}
            {movimentacoesFiltradas.length === 1
              ? 'movimentação'
              : 'movimentações'}
          </span>

          {(termoBusca !== '' || filtroTipo !== 'todas' || periodo !== 'tudo') && (
            <button
              type="button"
              onClick={() => {
                setTermoBusca('');
                setFiltroTipo('todas');
                setPeriodo('tudo');
              }}
              className="font-medium text-[#E11D74] hover:underline cursor-pointer dark:text-[#F43F8E]"
            >
              Ver todo o histórico
            </button>
          )}
        </div>

        {/* Tabela / Lista ou Estado Vazio */}
        {movimentacoesFiltradas.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-zinc-200 bg-white px-6 py-14 text-center dark:border-zinc-800 dark:bg-zinc-900">
            <Clock
              className="h-9 w-9 text-zinc-400 dark:text-zinc-500"
              aria-hidden="true"
            />
            <h3 className="mt-4 text-base font-semibold text-zinc-900 dark:text-zinc-100">
              {movimentacoes.length === 0
                ? 'Nenhuma movimentação registrada ainda'
                : 'Nenhuma movimentação encontrada com esses filtros'}
            </h3>
            <p className="mt-1.5 max-w-md text-sm text-zinc-500 dark:text-zinc-400">
              {movimentacoes.length === 0
                ? 'Assim que você confirmar ajustes de estoque, cadastros, edições ou exclusões, cada alteração aparecerá aqui com data e hora exatas.'
                : 'Tente ampliar o período selecionado ou limpar os filtros de busca e tipo.'}
            </p>
            <div className="mt-5">
              {movimentacoes.length === 0 ? (
                <button
                  type="button"
                  onClick={onIrParaEstoque}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#E11D74] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#BE185D] cursor-pointer dark:bg-[#F43F8E] dark:text-zinc-950 dark:hover:bg-[#E11D74] dark:hover:text-white"
                >
                  Ir para o Estoque
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setTermoBusca('');
                    setFiltroTipo('todas');
                    setPeriodo('tudo');
                  }}
                  className="rounded-lg border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-50 cursor-pointer dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                >
                  Mostrar todo o histórico
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
            {/* Tabela desktop */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-zinc-200 bg-zinc-50/70 text-xs font-medium text-zinc-500 dark:border-zinc-800 dark:bg-zinc-950/50 dark:text-zinc-400">
                    <th scope="col" className="px-5 py-3">
                      Data e hora
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Produto
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Tipo
                    </th>
                    <th scope="col" className="px-4 py-3 text-right">
                      Movimentação
                    </th>
                    <th scope="col" className="px-5 py-3 text-right">
                      Responsável
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
                  {movimentacoesFiltradas.map((mov) => {
                    const { data, hora } = formatarDataHoraExata(mov.criadoEm);
                    const deltaPositivo = mov.delta > 0;
                    const deltaNegativo = mov.delta < 0;

                    return (
                      <tr
                        key={mov.id}
                        className="transition-colors duration-150 hover:bg-zinc-50/80 dark:hover:bg-zinc-800/40"
                      >
                        <td className="px-5 py-3 whitespace-nowrap">
                          <div className="font-mono text-xs font-medium text-zinc-900 tabular-nums dark:text-zinc-100">
                            {data}
                          </div>
                          <div className="mt-0.5 font-mono text-[11px] text-zinc-500 tabular-nums dark:text-zinc-400">
                            {hora}
                          </div>
                        </td>

                        <td className="px-4 py-3">
                          <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                            {mov.productName}
                          </div>
                          <div className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                            <span>{mov.categoria}</span>
                            {mov.resumoAlteracoes && (
                              <>
                                <span aria-hidden="true"> · </span>
                                <span>{mov.resumoAlteracoes}</span>
                              </>
                            )}
                          </div>
                        </td>

                        <td className="px-4 py-3">
                          <TipoMovimentoTexto tipo={mov.tipo} />
                        </td>

                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div
                            className={`font-mono text-sm font-semibold tabular-nums ${
                              deltaPositivo
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : deltaNegativo
                                  ? 'text-red-600 dark:text-red-400'
                                  : 'text-zinc-600 dark:text-zinc-400'
                            }`}
                          >
                            {deltaPositivo
                              ? `+${mov.delta} un.`
                              : deltaNegativo
                                ? `${mov.delta} un.`
                                : '0 un.'}
                          </div>
                          <div className="mt-0.5 font-mono text-[11px] text-zinc-500 tabular-nums dark:text-zinc-400">
                            {mov.quantidadeAnterior} → {mov.quantidadeNova} un.
                          </div>
                        </td>

                        <td className="px-5 py-3 text-right text-xs text-zinc-600 dark:text-zinc-400 whitespace-nowrap">
                          {mov.actorName}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Lista responsiva mobile */}
            <div className="divide-y divide-zinc-200 md:hidden dark:divide-zinc-800">
              {movimentacoesFiltradas.map((mov) => {
                const { data, hora } = formatarDataHoraExata(mov.criadoEm);
                const deltaPositivo = mov.delta > 0;
                const deltaNegativo = mov.delta < 0;

                return (
                  <div key={mov.id} className="space-y-2 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                          {mov.productName}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                          <span>{mov.categoria}</span>
                          <span aria-hidden="true">·</span>
                          <span>{mov.actorName}</span>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div
                          className={`font-mono text-sm font-semibold tabular-nums ${
                            deltaPositivo
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : deltaNegativo
                                ? 'text-red-600 dark:text-red-400'
                                : 'text-zinc-600 dark:text-zinc-400'
                          }`}
                        >
                          {deltaPositivo
                            ? `+${mov.delta} un.`
                            : deltaNegativo
                              ? `${mov.delta} un.`
                              : '0 un.'}
                        </div>
                        <div className="font-mono text-[11px] text-zinc-500 tabular-nums dark:text-zinc-400">
                          {mov.quantidadeAnterior} → {mov.quantidadeNova}
                        </div>
                      </div>
                    </div>

                    {mov.resumoAlteracoes && (
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        {mov.resumoAlteracoes}
                      </p>
                    )}

                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <TipoMovimentoTexto tipo={mov.tipo} />
                      <span className="font-mono text-[11px] text-zinc-500 tabular-nums dark:text-zinc-400">
                        {data} · {hora}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {temMais && (
              <div className="border-t border-zinc-100 px-5 py-3 text-center dark:border-zinc-800">
                <button
                  type="button"
                  onClick={onCarregarMais}
                  className="text-xs font-medium text-[#E11D74] hover:underline cursor-pointer dark:text-[#F43F8E]"
                >
                  Carregar movimentações mais antigas
                </button>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

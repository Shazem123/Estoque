import { AlertTriangle, Boxes, Package } from 'lucide-react';
import { FiltroDisponibilidade } from '../types/inventory';

interface KpiStripProps {
  totalProdutos: number;
  unidadesTotais: number;
  produtosEmFalta: number;
  filtroAtual: FiltroDisponibilidade;
  onSelecionarFiltro: (filtro: FiltroDisponibilidade) => void;
}

export function KpiStrip({
  totalProdutos,
  unidadesTotais,
  produtosEmFalta,
  filtroAtual,
  onSelecionarFiltro,
}: KpiStripProps) {
  const temFalta = produtosEmFalta > 0;

  return (
    <section
      aria-label="Indicadores do estoque"
      className="grid grid-cols-1 gap-4 sm:grid-cols-3"
    >
      {/* KPI 1: Total de Produtos */}
      <button
        type="button"
        onClick={() => onSelecionarFiltro('todos')}
        className={`group flex flex-col justify-between rounded-xl border bg-white p-5 text-left transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E11D74] dark:bg-zinc-900 ${
          filtroAtual === 'todos'
            ? 'border-zinc-300 dark:border-zinc-700'
            : 'border-zinc-200 hover:border-zinc-300 dark:border-zinc-800 dark:hover:border-zinc-700'
        }`}
      >
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm font-medium text-zinc-600 dark:text-zinc-400">
            Total de produtos
          </span>
          <Package
            className="h-4 w-4 text-zinc-400 transition-colors group-hover:text-[#E11D74] dark:text-zinc-500 dark:group-hover:text-[#F43F8E]"
            aria-hidden="true"
          />
        </div>
        <div className="mt-3 flex items-baseline gap-2.5">
          <span className="font-mono text-3xl font-semibold tracking-tight text-zinc-900 tabular-nums dark:text-zinc-50">
            {totalProdutos}
          </span>
          <span className="text-xs text-zinc-500 dark:text-zinc-400">
            {totalProdutos === 1 ? 'item cadastrado' : 'itens cadastrados'}
          </span>
        </div>
      </button>

      {/* KPI 2: Unidades Totais em Estoque */}
      <button
        type="button"
        onClick={() => onSelecionarFiltro('disponiveis')}
        className={`group flex flex-col justify-between rounded-xl border bg-white p-5 text-left transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E11D74] dark:bg-zinc-900 ${
          filtroAtual === 'disponiveis'
            ? 'border-zinc-300 dark:border-zinc-700'
            : 'border-zinc-200 hover:border-zinc-300 dark:border-zinc-800 dark:hover:border-zinc-700'
        }`}
      >
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm font-medium text-zinc-600 dark:text-zinc-400">
            Unidades em estoque
          </span>
          <Boxes
            className="h-4 w-4 text-zinc-400 transition-colors group-hover:text-[#E11D74] dark:text-zinc-500 dark:group-hover:text-[#F43F8E]"
            aria-hidden="true"
          />
        </div>
        <div className="mt-3 flex items-baseline gap-2.5">
          <span className="font-mono text-3xl font-semibold tracking-tight text-zinc-900 tabular-nums dark:text-zinc-50">
            {unidadesTotais}
          </span>
          <span className="text-xs text-zinc-500 dark:text-zinc-400">
            {unidadesTotais === 1 ? 'unidade disponível' : 'unidades disponíveis'}
          </span>
        </div>
      </button>

      {/* KPI 3: Produtos em Falta */}
      <button
        type="button"
        onClick={() => onSelecionarFiltro(filtroAtual === 'falta' ? 'todos' : 'falta')}
        className={`group flex flex-col justify-between rounded-xl border bg-white p-5 text-left transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E11D74] dark:bg-zinc-900 ${
          filtroAtual === 'falta'
            ? 'border-red-300 dark:border-red-800'
            : 'border-zinc-200 hover:border-zinc-300 dark:border-zinc-800 dark:hover:border-zinc-700'
        }`}
      >
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm font-medium text-zinc-600 dark:text-zinc-400">
            Produtos em falta
          </span>
          <AlertTriangle
            className={`h-4 w-4 ${
              temFalta
                ? 'text-red-600 dark:text-red-400'
                : 'text-zinc-400 dark:text-zinc-500'
            }`}
            aria-hidden="true"
          />
        </div>
        <div className="mt-3 flex items-baseline gap-2.5">
          <span
            className={`font-mono text-3xl font-semibold tracking-tight tabular-nums ${
              temFalta
                ? 'text-red-600 dark:text-red-400'
                : 'text-zinc-900 dark:text-zinc-50'
            }`}
          >
            {produtosEmFalta}
          </span>
          <span className="text-xs text-zinc-500 dark:text-zinc-400">
            {temFalta ? 'requer reposição' : 'nenhum item zerado'}
          </span>
        </div>
      </button>
    </section>
  );
}

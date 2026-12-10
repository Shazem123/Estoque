import { Check, RotateCcw } from 'lucide-react';
import { ResumoPendencias } from '../utils/inventoryChanges';

interface PendingChangesBarProps {
  resumo: ResumoPendencias;
  salvando: boolean;
  onDescartarTudo: () => void;
  onAbrirRevisao: () => void;
}

export function PendingChangesBar({
  resumo,
  salvando,
  onDescartarTudo,
  onAbrirRevisao,
}: PendingChangesBarProps) {
  if (resumo.totalItens === 0) return null;

  return (
    <div
      role="region"
      aria-label="Alterações pendentes no estoque"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-zinc-200 bg-white/95 backdrop-blur-md shadow-[0_-4px_20px_rgba(0,0,0,0.06)] dark:border-zinc-800 dark:bg-zinc-900/95 dark:shadow-[0_-4px_20px_rgba(0,0,0,0.35)]"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6 sm:py-3">
        {/* Resumo compacto em texto limpo (sem pílulas) */}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-xs sm:text-sm">
            <span className="font-semibold text-zinc-900 dark:text-zinc-50 whitespace-nowrap">
              <span className="font-mono tabular-nums">{resumo.totalItens}</span>{' '}
              {resumo.totalItens === 1
                ? 'produto com alteração'
                : 'produtos com alterações'}
            </span>

            {resumo.totalEntradasUnidades > 0 && (
              <>
                <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-700">
                  ·
                </span>
                <span className="font-mono font-medium text-emerald-600 tabular-nums dark:text-emerald-400 whitespace-nowrap">
                  +{resumo.totalEntradasUnidades} entrada
                  {resumo.totalEntradasUnidades === 1 ? '' : 's'}
                </span>
              </>
            )}

            {resumo.totalSaidasUnidades > 0 && (
              <>
                <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-700">
                  ·
                </span>
                <span className="font-mono font-medium text-red-600 tabular-nums dark:text-red-400 whitespace-nowrap">
                  -{resumo.totalSaidasUnidades} saída
                  {resumo.totalSaidasUnidades === 1 ? '' : 's'}
                </span>
              </>
            )}

            {resumo.totalEditados > 0 && (
              <>
                <span
                  aria-hidden="true"
                  className="hidden sm:inline text-zinc-300 dark:text-zinc-700"
                >
                  ·
                </span>
                <span className="hidden sm:inline font-medium text-amber-600 dark:text-amber-400 whitespace-nowrap">
                  <span className="font-mono tabular-nums">
                    {resumo.totalEditados}
                  </span>{' '}
                  {resumo.totalEditados === 1 ? 'edição' : 'edições'}
                </span>
              </>
            )}

            {resumo.totalExclusoes > 0 && (
              <>
                <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-700">
                  ·
                </span>
                <span className="font-medium text-red-600 dark:text-red-400 whitespace-nowrap">
                  <span className="font-mono tabular-nums">
                    {resumo.totalExclusoes}
                  </span>{' '}
                  {resumo.totalExclusoes === 1 ? 'exclusão' : 'exclusões'}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Ações: Descartar e Revisar e salvar */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={salvando}
            onClick={onDescartarTudo}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs font-medium text-zinc-700 transition-colors duration-150 hover:bg-zinc-50 hover:text-zinc-900 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E11D74] dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
          >
            <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Descartar tudo</span>
            <span className="sm:hidden">Descartar</span>
          </button>

          <button
            type="button"
            disabled={salvando}
            onClick={onAbrirRevisao}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#E11D74] px-4 py-2 text-xs sm:text-sm font-medium text-white transition-colors duration-150 hover:bg-[#BE185D] active:scale-[0.98] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E11D74] dark:bg-[#F43F8E] dark:text-zinc-950 dark:hover:bg-[#E11D74] dark:hover:text-white"
          >
            <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Revisar e salvar</span>
          </button>
        </div>
      </div>
    </div>
  );
}

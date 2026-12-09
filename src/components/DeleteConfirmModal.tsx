import { useEffect } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Produto } from '../types/inventory';

interface DeleteConfirmModalProps {
  produto: Produto | null;
  onCancelar: () => void;
  onConfirmar: () => void;
}

export function DeleteConfirmModal({
  produto,
  onCancelar,
  onConfirmar,
}: DeleteConfirmModalProps) {
  useEffect(() => {
    if (!produto) return;
    const aoPressionarTecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCancelar();
      }
    };
    window.addEventListener('keydown', aoPressionarTecla);
    return () => window.removeEventListener('keydown', aoPressionarTecla);
  }, [produto, onCancelar]);

  if (!produto) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="titulo-confirmar-exclusao"
      className="fixed inset-0 z-40 flex items-center justify-center bg-zinc-950/60 p-4 backdrop-blur-xs"
      onClick={onCancelar}
    >
      <div
        className="w-full max-w-sm rounded-xl border border-zinc-200 bg-white p-6 shadow-xl dark:border-zinc-800 dark:bg-zinc-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-red-50 text-red-600 dark:bg-red-950/60 dark:text-red-400">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2
              id="titulo-confirmar-exclusao"
              className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-50"
            >
              Excluir produto?
            </h2>
            <p className="mt-1.5 text-sm text-zinc-600 dark:text-zinc-400">
              Tem certeza que deseja remover{' '}
              <span className="font-medium text-zinc-900 dark:text-zinc-100">
                {produto.nome}
              </span>{' '}
              do catálogo local? Esta ação não pode ser desfeita.
            </p>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancelar}
            className="rounded-lg border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-50 cursor-pointer dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onConfirmar}
            className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-red-700 cursor-pointer dark:bg-red-600 dark:hover:bg-red-500"
          >
            Excluir
          </button>
        </div>
      </div>
    </div>
  );
}

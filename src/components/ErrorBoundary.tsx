import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  mensagem: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, mensagem: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let mensagem =
      'Ocorreu um erro inesperado ao comunicar com o estoque na nuvem.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string };
      if (parsed?.error) {
        if (parsed.error.toLowerCase().includes('permission')) {
          mensagem =
            'Você não tem permissão para realizar esta operação no estoque compartilhado.';
        } else if (parsed.error.toLowerCase().includes('quota')) {
          mensagem =
            'O limite diário gratuito do banco de dados foi atingido. Tente novamente amanhã.';
        } else {
          mensagem = parsed.error;
        }
      }
    } catch {
      if (error.message) {
        mensagem = error.message;
      }
    }
    return { hasError: true, mensagem };
  }

  componentDidCatch(error: Error) {
    console.error('Erro capturado pelo ErrorBoundary:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-zinc-50 px-4 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
          <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 text-center shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
            <div className="mx-auto inline-flex h-11 w-11 items-center justify-center rounded-xl bg-red-50 text-red-600 dark:bg-red-950/60 dark:text-red-400">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </div>
            <h1 className="mt-4 font-display text-lg font-semibold text-zinc-900 dark:text-zinc-50">
              Algo interrompeu a sincronização
            </h1>
            <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
              {this.state.mensagem}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#E11D74] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#BE185D] cursor-pointer dark:bg-[#F43F8E] dark:text-zinc-950 dark:hover:bg-[#E11D74] dark:hover:text-white"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>Recarregar aplicativo</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

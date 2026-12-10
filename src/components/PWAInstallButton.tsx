import { useEffect, useState } from 'react';
import { Download, PlusSquare, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  onInstalado?: () => void;
}

export function PWAInstallButton({ onInstalado }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, isElectron, install } =
    usePWAInstall();
  const [mostrarGuiaIOS, setMostrarGuiaIOS] = useState(false);

  useEffect(() => {
    if (!mostrarGuiaIOS) return;
    const aoPressionarTecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMostrarGuiaIOS(false);
      }
    };
    window.addEventListener('keydown', aoPressionarTecla);
    return () => window.removeEventListener('keydown', aoPressionarTecla);
  }, [mostrarGuiaIOS]);

  if (isInstalled || isElectron) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={async () => {
          const aceito = await install();
          if (aceito && onInstalado) {
            onInstalado();
          }
        }}
        className="inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-[#E11D74]/30 bg-[#E11D74]/10 px-3.5 py-2 text-xs font-medium text-[#E11D74] transition-colors duration-150 hover:bg-[#E11D74]/15 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E11D74] dark:border-[#F43F8E]/30 dark:bg-[#F43F8E]/15 dark:text-[#F43F8E] dark:hover:bg-[#F43F8E]/20"
      >
        <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Instalar app</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setMostrarGuiaIOS(true)}
          className="inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-[#E11D74]/30 bg-[#E11D74]/10 px-3.5 py-2 text-xs font-medium text-[#E11D74] transition-colors duration-150 hover:bg-[#E11D74]/15 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E11D74] dark:border-[#F43F8E]/30 dark:bg-[#F43F8E]/15 dark:text-[#F43F8E] dark:hover:bg-[#F43F8E]/20"
        >
          <Smartphone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Instalar no iPhone</span>
        </button>

        {mostrarGuiaIOS && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="titulo-guia-ios"
            className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 p-4 backdrop-blur-xs"
            onClick={() => setMostrarGuiaIOS(false)}
          >
            <div
              className="w-full max-w-sm rounded-2xl border border-zinc-200 bg-white p-6 shadow-xl dark:border-zinc-800 dark:bg-zinc-900"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2
                    id="titulo-guia-ios"
                    className="font-display text-lg font-semibold text-zinc-900 dark:text-zinc-50"
                  >
                    Instalar no iPhone / iPad
                  </h2>
                  <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                    Adicione à Tela de Início pelo Safari para abrir em tela cheia como aplicativo.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setMostrarGuiaIOS(false)}
                  aria-label="Fechar guia de instalação"
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900 cursor-pointer dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <ol className="mt-5 space-y-3 text-sm text-zinc-700 dark:text-zinc-300">
                <li className="flex items-start gap-3">
                  <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-zinc-100 font-mono text-xs font-semibold text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100">
                    1
                  </span>
                  <span>
                    Toque no botão{' '}
                    <strong className="inline-flex items-center gap-1 font-semibold text-zinc-900 dark:text-zinc-100">
                      Compartilhar
                      <Share className="h-3.5 w-3.5" aria-hidden="true" />
                    </strong>{' '}
                    na barra inferior do Safari.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-zinc-100 font-mono text-xs font-semibold text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100">
                    2
                  </span>
                  <span>
                    Role a lista e toque em{' '}
                    <strong className="inline-flex items-center gap-1 font-semibold text-zinc-900 dark:text-zinc-100">
                      Adicionar à Tela de Início
                      <PlusSquare className="h-3.5 w-3.5" aria-hidden="true" />
                    </strong>
                    .
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-zinc-100 font-mono text-xs font-semibold text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100">
                    3
                  </span>
                  <span>
                    Confirme tocando em{' '}
                    <strong className="font-semibold text-zinc-900 dark:text-zinc-100">
                      Adicionar
                    </strong>{' '}
                    no canto superior direito.
                  </span>
                </li>
              </ol>

              <button
                type="button"
                onClick={() => setMostrarGuiaIOS(false)}
                className="mt-6 inline-flex min-h-[44px] w-full items-center justify-center rounded-lg bg-[#E11D74] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#BE185D] cursor-pointer dark:bg-[#F43F8E] dark:text-zinc-950 dark:hover:bg-[#E11D74] dark:hover:text-white"
              >
                Entendi
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}

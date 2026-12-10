import { LogOut, Moon, RefreshCw, ShieldCheck, Sun, UserCheck } from 'lucide-react';
import { ConviteEquipe, TemaApp } from '../types/inventory';

interface AuthGateScreenProps {
  modo: 'loading' | 'login' | 'invited' | 'pending';
  emailUsuario?: string | null;
  convite?: ConviteEquipe | null;
  ocupado?: boolean;
  erro?: string | null;
  tema: TemaApp;
  onAlternarTema: () => void;
  onEntrarGoogle: () => void;
  onAceitarConvite: () => void;
  onRecarregarAcesso: () => void;
  onSair: () => void;
}

export function AuthGateScreen({
  modo,
  emailUsuario,
  convite,
  ocupado = false,
  erro,
  tema,
  onAlternarTema,
  onEntrarGoogle,
  onAceitarConvite,
  onRecarregarAcesso,
  onSair,
}: AuthGateScreenProps) {
  return (
    <div className="flex min-h-screen flex-col bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <header className="border-b border-zinc-200 bg-white/95 backdrop-blur-sm dark:border-zinc-800 dark:bg-zinc-950/95">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6">
          <span className="font-display text-lg font-bold tracking-tight text-zinc-900 whitespace-nowrap shrink-0 dark:text-zinc-50">
            Wepink Estoque
          </span>

          <button
            type="button"
            onClick={onAlternarTema}
            aria-label={
              tema === 'light' ? 'Ativar modo escuro' : 'Ativar modo claro'
            }
            className="inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 whitespace-nowrap shrink-0 cursor-pointer dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            {tema === 'light' ? (
              <>
                <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Modo escuro</span>
              </>
            ) : (
              <>
                <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Modo claro</span>
              </>
            )}
          </button>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-7 shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
          {modo === 'loading' && (
            <div className="space-y-4 py-4 text-center">
              <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-zinc-200 border-t-[#E11D74] dark:border-zinc-700 dark:border-t-[#F43F8E]" />
              <p className="text-sm font-medium text-zinc-600 dark:text-zinc-400">
                Conectando ao estoque na nuvem...
              </p>
            </div>
          )}

          {modo === 'login' && (
            <div>
              <h1 className="font-display text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
                Acesse o estoque compartilhado
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                Entre com sua conta Google autorizada para sincronizar produtos, quantidades e categorias em tempo real entre computador e celular.
              </p>

              {erro && (
                <div
                  role="alert"
                  className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300"
                >
                  {erro}
                </div>
              )}

              <button
                type="button"
                disabled={ocupado}
                onClick={onEntrarGoogle}
                className="mt-6 inline-flex min-h-[46px] w-full items-center justify-center gap-2.5 rounded-lg bg-[#E11D74] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#BE185D] disabled:opacity-60 active:scale-[0.98] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E11D74] dark:bg-[#F43F8E] dark:text-zinc-950 dark:hover:bg-[#E11D74] dark:hover:text-white"
              >
                <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{ocupado ? 'Entrando...' : 'Entrar com Google'}</span>
              </button>
            </div>
          )}

          {modo === 'invited' && convite && (
            <div>
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#E11D74]/10 text-[#E11D74] dark:bg-[#F43F8E]/15 dark:text-[#F43F8E]">
                <UserCheck className="h-5 w-5" aria-hidden="true" />
              </div>
              <h1 className="mt-4 font-display text-xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
                Convite encontrado para sua conta
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                A conta{' '}
                <strong className="font-mono text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                  {convite.email}
                </strong>{' '}
                foi autorizada como{' '}
                <strong className="font-semibold text-zinc-900 dark:text-zinc-100">
                  {convite.role === 'admin' ? 'Administrador' : 'Membro'}
                </strong>{' '}
                no estoque compartilhado.
              </p>

              {erro && (
                <div
                  role="alert"
                  className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300"
                >
                  {erro}
                </div>
              )}

              <div className="mt-6 flex flex-col gap-2.5">
                <button
                  type="button"
                  disabled={ocupado}
                  onClick={onAceitarConvite}
                  className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-[#E11D74] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#BE185D] disabled:opacity-60 cursor-pointer dark:bg-[#F43F8E] dark:text-zinc-950 dark:hover:bg-[#E11D74] dark:hover:text-white"
                >
                  <span>
                    {ocupado ? 'Ativando acesso...' : 'Aceitar convite e entrar'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={onSair}
                  className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg border border-zinc-200 bg-white px-4 py-2 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-50 cursor-pointer dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Trocar de conta</span>
                </button>
              </div>
            </div>
          )}

          {modo === 'pending' && (
            <div>
              <h1 className="font-display text-xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
                Acesso pendente de liberação
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                Sua conta{' '}
                <strong className="font-mono text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                  {emailUsuario ?? 'Google'}
                </strong>{' '}
                ainda não foi adicionada à equipe deste estoque. Peça ao administrador para convidar esse e-mail na aba{' '}
                <strong className="font-semibold text-zinc-900 dark:text-zinc-100">
                  Equipe
                </strong>{' '}
                e clique em verificar novamente.
              </p>

              {erro && (
                <div
                  role="alert"
                  className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300"
                >
                  {erro}
                </div>
              )}

              <div className="mt-6 flex flex-col gap-2.5">
                <button
                  type="button"
                  disabled={ocupado}
                  onClick={onRecarregarAcesso}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#E11D74] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#BE185D] disabled:opacity-60 cursor-pointer dark:bg-[#F43F8E] dark:text-zinc-950 dark:hover:bg-[#E11D74] dark:hover:text-white"
                >
                  <RefreshCw className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{ocupado ? 'Verificando...' : 'Verificar novamente'}</span>
                </button>
                <button
                  type="button"
                  onClick={onSair}
                  className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg border border-zinc-200 bg-white px-4 py-2 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-50 cursor-pointer dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Sair / usar outra conta Google</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

import React, { useState } from 'react';
import { Mail, Trash2, UserPlus, Users, X } from 'lucide-react';
import { BOOTSTRAP_ADMIN_EMAIL } from '../services/cloudInventoryService';
import { ConviteEquipe, MembroEquipe, PapelMembro } from '../types/inventory';

interface TeamPanelProps {
  uidAtual: string;
  membros: MembroEquipe[];
  convites: ConviteEquipe[];
  onConvidar: (email: string, role: PapelMembro) => Promise<string | null>;
  onAlterarPapel: (userId: string, role: PapelMembro) => Promise<void>;
  onRemoverMembro: (userId: string, nome: string) => Promise<void>;
  onCancelarConvite: (inviteId: string, email: string) => Promise<void>;
}

export function TeamPanel({
  uidAtual,
  membros,
  convites,
  onConvidar,
  onAlterarPapel,
  onRemoverMembro,
  onCancelarConvite,
}: TeamPanelProps) {
  const [emailConvite, setEmailConvite] = useState('');
  const [papelConvite, setPapelConvite] = useState<PapelMembro>('editor');
  const [enviando, setEnviando] = useState(false);
  const [erroConvite, setErroConvite] = useState<string | null>(null);
  const [confirmandoRemocaoId, setConfirmandoRemocaoId] = useState<
    string | null
  >(null);

  const aoEnviarConvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setErroConvite(null);
    setEnviando(true);
    try {
      const erro = await onConvidar(emailConvite, papelConvite);
      if (erro) {
        setErroConvite(erro);
      } else {
        setEmailConvite('');
        setPapelConvite('editor');
      }
    } finally {
      setEnviando(false);
    }
  };

  return (
    <section aria-label="Gestão de equipe" className="space-y-6">
      {/* Formulário de convite */}
      <div className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
        <h2 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-50">
          Convidar novo membro
        </h2>
        <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
          Informe o e-mail Google da pessoa. Assim que ela fizer login no aplicativo com esse e-mail, terá acesso imediato ao estoque compartilhado.
        </p>

        <form
          onSubmit={aoEnviarConvite}
          className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-start"
        >
          <div className="flex-1">
            <label htmlFor="email-convite-input" className="sr-only">
              E-mail Google do membro
            </label>
            <input
              id="email-convite-input"
              type="email"
              required
              value={emailConvite}
              onChange={(e) => {
                setEmailConvite(e.target.value);
                if (erroConvite) setErroConvite(null);
              }}
              placeholder="nome@gmail.com"
              className="min-h-[40px] w-full rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 transition-colors focus:border-[#E11D74] focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-[#F43F8E]"
            />
            {erroConvite && (
              <p
                role="alert"
                className="mt-2 text-xs font-medium text-red-600 dark:text-red-400"
              >
                {erroConvite}
              </p>
            )}
          </div>

          <div className="sm:w-44">
            <label htmlFor="papel-convite-select" className="sr-only">
              Nível de permissão
            </label>
            <select
              id="papel-convite-select"
              value={papelConvite}
              onChange={(e) => setPapelConvite(e.target.value as PapelMembro)}
              className="min-h-[40px] w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-[#E11D74] focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-[#F43F8E]"
            >
              <option value="editor">Membro (estoque)</option>
              <option value="admin">Administrador</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={enviando}
            className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg bg-[#E11D74] px-4 py-2 text-sm font-medium text-white transition-colors duration-150 hover:bg-[#BE185D] disabled:opacity-60 active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E11D74] dark:bg-[#F43F8E] dark:text-zinc-950 dark:hover:bg-[#E11D74] dark:hover:text-white"
          >
            <UserPlus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{enviando ? 'Enviando...' : 'Convidar'}</span>
          </button>
        </form>
      </div>

      {/* Lista de membros ativos */}
      <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-center justify-between border-b border-zinc-200 bg-zinc-50/70 px-5 py-3 dark:border-zinc-800 dark:bg-zinc-950/50">
          <div className="flex items-center gap-2 text-xs font-medium text-zinc-600 dark:text-zinc-400">
            <Users className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              Membros ativos (
              <span className="font-mono font-semibold text-zinc-800 tabular-nums dark:text-zinc-200">
                {membros.length}
              </span>
              )
            </span>
          </div>
          <span className="hidden text-xs text-zinc-500 sm:inline dark:text-zinc-400">
            Remover um membro revoga o acesso imediatamente
          </span>
        </div>

        <ul className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
          {membros.map((membro) => {
            const ehVoce = membro.userId === uidAtual;
            const ehDonoInicial =
              membro.email.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL;
            const protegido = ehVoce || ehDonoInicial;
            const confirmando = confirmandoRemocaoId === membro.userId;

            return (
              <li
                key={membro.userId}
                className="flex flex-col gap-3 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-sm font-medium text-zinc-900 dark:text-zinc-100">
                    <span className="truncate">{membro.displayName}</span>
                    {ehVoce && (
                      <span className="text-xs font-normal text-zinc-500 dark:text-zinc-400">
                        · Você
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                    {membro.email && (
                      <span className="font-mono">{membro.email}</span>
                    )}
                    {membro.email && <span aria-hidden="true">·</span>}
                    <span>
                      {membro.role === 'admin'
                        ? 'Administrador'
                        : 'Membro (estoque)'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 shrink-0">
                  {confirmando ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={async () => {
                          setConfirmandoRemocaoId(null);
                          await onRemoverMembro(
                            membro.userId,
                            membro.displayName
                          );
                        }}
                        className="min-h-[36px] rounded-md bg-red-600 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-red-700 cursor-pointer"
                      >
                        Confirmar remoção
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmandoRemocaoId(null)}
                        className="min-h-[36px] rounded-md border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 cursor-pointer dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                      >
                        Cancelar
                      </button>
                    </div>
                  ) : (
                    <>
                      <select
                        aria-label={`Papel de ${membro.displayName}`}
                        disabled={protegido}
                        value={membro.role}
                        onChange={(e) =>
                          void onAlterarPapel(
                            membro.userId,
                            e.target.value as PapelMembro
                          )
                        }
                        className="min-h-[36px] rounded-md border border-zinc-200 bg-white px-2.5 py-1 text-xs font-medium text-zinc-700 disabled:cursor-not-allowed disabled:opacity-55 focus:border-[#E11D74] focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200 dark:focus:border-[#F43F8E]"
                      >
                        <option value="editor">Membro</option>
                        <option value="admin">Administrador</option>
                      </select>

                      <button
                        type="button"
                        disabled={protegido}
                        onClick={() => setConfirmandoRemocaoId(membro.userId)}
                        aria-label={`Remover acesso de ${membro.displayName}`}
                        title={
                          protegido
                            ? 'A conta administradora principal não pode ser removida aqui'
                            : 'Revogar acesso'
                        }
                        className="inline-flex h-9 w-9 items-center justify-center rounded-md text-zinc-500 transition-colors hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-35 cursor-pointer dark:text-zinc-400 dark:hover:bg-red-950/50 dark:hover:text-red-400"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      {/* Convites pendentes */}
      <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-center justify-between border-b border-zinc-200 bg-zinc-50/70 px-5 py-3 dark:border-zinc-800 dark:bg-zinc-950/50">
          <div className="flex items-center gap-2 text-xs font-medium text-zinc-600 dark:text-zinc-400">
            <Mail className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              Convites pendentes (
              <span className="font-mono font-semibold text-zinc-800 tabular-nums dark:text-zinc-200">
                {convites.length}
              </span>
              )
            </span>
          </div>
        </div>

        {convites.length === 0 ? (
          <div className="px-5 py-6 text-center text-xs text-zinc-500 dark:text-zinc-400">
            Nenhum convite pendente no momento.
          </div>
        ) : (
          <ul className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
            {convites.map((convite) => (
              <li
                key={convite.id}
                className="flex items-center justify-between gap-3 px-5 py-3"
              >
                <div className="min-w-0">
                  <div className="truncate font-mono text-sm text-zinc-900 dark:text-zinc-100">
                    {convite.email}
                  </div>
                  <div className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                    {convite.role === 'admin'
                      ? 'Administrador'
                      : 'Membro (estoque)'}{' '}
                    · Aguardando primeiro login
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    void onCancelarConvite(convite.id, convite.email)
                  }
                  aria-label={`Cancelar convite de ${convite.email}`}
                  title="Cancelar convite"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-zinc-500 transition-colors hover:bg-red-50 hover:text-red-600 cursor-pointer dark:text-zinc-400 dark:hover:bg-red-950/50 dark:hover:text-red-400"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

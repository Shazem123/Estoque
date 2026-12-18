import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ListChecks,
  RefreshCw,
  X,
} from 'lucide-react';
import { CategoriaItem, Produto } from '../types/inventory';
import {
  encontrarCategoriaParaPreset,
  formatarListaContagemTexto,
  IdPresetLista,
  parseListaContagemTexto,
  planejarSincronizacaoCatalogo,
  PlanoSincronizacaoCatalogo,
  PresetListaEstoque,
  PRESETS_LISTAS_ESTOQUE,
} from '../utils/bulkCatalogSync';
import { formatarReal } from '../utils/currency';

interface BulkCatalogSyncModalProps {
  aberto: boolean;
  produtosCloud: Produto[];
  categoriasItens: CategoriaItem[];
  nomesCategorias: string[];
  temAlteracoesPendentes: boolean;
  onFechar: () => void;
  onAplicarPlano: (
    plano: PlanoSincronizacaoCatalogo,
    categoriaAlvo: string
  ) => Promise<{
    totalCriados: number;
    totalAtualizados: number;
    totalZerados: number;
    totalMaiusculas: number;
  }>;
}

export function BulkCatalogSyncModal({
  aberto,
  produtosCloud,
  categoriasItens,
  nomesCategorias,
  temAlteracoesPendentes,
  onFechar,
  onAplicarPlano,
}: BulkCatalogSyncModalProps) {
  const presetInicial = PRESETS_LISTAS_ESTOQUE[0];

  const [presetAtivoId, setPresetAtivoId] = useState<IdPresetLista>(
    presetInicial.id
  );
  const [categoriaAlvo, setCategoriaAlvo] = useState(() =>
    encontrarCategoriaParaPreset(presetInicial, nomesCategorias)
  );
  const [textoLista, setTextoLista] = useState(() =>
    formatarListaContagemTexto(presetInicial.itens)
  );
  const [zerarAusentes, setZerarAusentes] = useState(true);
  const [padronizarMaiusculas, setPadronizarMaiusculas] = useState(true);
  const [aplicando, setAplicando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [mensagemSucessoPreset, setMensagemSucessoPreset] = useState<
    string | null
  >(null);

  const presetAtivo = useMemo<PresetListaEstoque>(
    () =>
      PRESETS_LISTAS_ESTOQUE.find((p) => p.id === presetAtivoId) ??
      presetInicial,
    [presetAtivoId, presetInicial]
  );

  useEffect(() => {
    if (!aberto) return;
    setCategoriaAlvo(encontrarCategoriaParaPreset(presetAtivo, nomesCategorias));
    setErro(null);
    setMensagemSucessoPreset(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberto]);

  useEffect(() => {
    if (!aberto) return;
    const aoTecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !aplicando) onFechar();
    };
    window.addEventListener('keydown', aoTecla);
    return () => window.removeEventListener('keydown', aoTecla);
  }, [aberto, aplicando, onFechar]);

  const selecionarPreset = (preset: PresetListaEstoque) => {
    setPresetAtivoId(preset.id);
    setCategoriaAlvo(encontrarCategoriaParaPreset(preset, nomesCategorias));
    setTextoLista(formatarListaContagemTexto(preset.itens));
    setErro(null);
    setMensagemSucessoPreset(null);
  };

  const opcoesCategoria = useMemo(() => {
    const conjunto = new Set(nomesCategorias);
    for (const preset of PRESETS_LISTAS_ESTOQUE) {
      conjunto.add(encontrarCategoriaParaPreset(preset, nomesCategorias));
    }
    if (categoriaAlvo.trim()) conjunto.add(categoriaAlvo.trim());
    return Array.from(conjunto).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [nomesCategorias, categoriaAlvo]);

  const categoriaExisteNoBanco = useMemo(
    () =>
      categoriasItens.some(
        (c) =>
          c.name.trim().toLowerCase() === categoriaAlvo.trim().toLowerCase()
      ),
    [categoriasItens, categoriaAlvo]
  );

  const precoPadraoCategoria = useMemo(() => {
    const encontrada = categoriasItens.find(
      (c) => c.name.trim().toLowerCase() === categoriaAlvo.trim().toLowerCase()
    );
    return encontrada?.precoPadraoCentavos ?? null;
  }, [categoriasItens, categoriaAlvo]);

  const itensParseados = useMemo(
    () => parseListaContagemTexto(textoLista),
    [textoLista]
  );

  const plano = useMemo(
    () =>
      planejarSincronizacaoCatalogo({
        produtosAtuais: produtosCloud,
        categoriaAlvo,
        precoPadraoCategoria,
        itensLista: itensParseados,
        zerarAusentes,
        padronizarMaiusculasTodos: padronizarMaiusculas,
      }),
    [
      produtosCloud,
      categoriaAlvo,
      precoPadraoCategoria,
      itensParseados,
      zerarAusentes,
      padronizarMaiusculas,
    ]
  );

  if (!aberto) return null;

  const podeAplicar =
    plano.totalAlteracoes > 0 &&
    !temAlteracoesPendentes &&
    !aplicando &&
    categoriaAlvo.trim().length >= 2;

  const aoConfirmar = async () => {
    if (!podeAplicar) return;
    setAplicando(true);
    setErro(null);
    setMensagemSucessoPreset(null);
    try {
      const res = await onAplicarPlano(plano, categoriaAlvo.trim());
      const partes: string[] = [];
      if (res.totalCriados > 0) partes.push(`${res.totalCriados} novos`);
      if (res.totalAtualizados > 0)
        partes.push(`${res.totalAtualizados} atualizados`);
      if (res.totalZerados > 0) partes.push(`${res.totalZerados} zerados`);
      if (res.totalMaiusculas > 0)
        partes.push(`${res.totalMaiusculas} em maiúsculo`);

      setMensagemSucessoPreset(
        `Lista "${presetAtivo.rotulo}" aplicada em "${categoriaAlvo.trim()}": ${partes.join(' · ')}. Selecione outra lista acima se quiser continuar.`
      );
    } catch (error) {
      setErro(
        error instanceof Error
          ? error.message
          : 'Não foi possível aplicar as alterações no banco de dados.'
      );
    } finally {
      setAplicando(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="titulo-modal-lote"
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 p-4 backdrop-blur-[2px]"
      onClick={() => {
        if (!aplicando) onFechar();
      }}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-xl dark:border-zinc-800 dark:bg-zinc-900"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabeçalho */}
        <div className="flex items-start justify-between gap-4 border-b border-zinc-200 px-5 py-4 dark:border-zinc-800">
          <div className="flex items-start gap-2.5">
            <ListChecks
              className="mt-0.5 h-5 w-5 shrink-0 text-[#E11D74] dark:text-[#F43F8E]"
              aria-hidden="true"
            />
            <div>
              <h2
                id="titulo-modal-lote"
                className="font-display text-base font-bold text-zinc-900 dark:text-zinc-50"
              >
                Atualizar listas de estoque e padronizar MAIÚSCULO
              </h2>
              <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                Escolha uma lista pronta abaixo, confira a categoria e o comparativo, e aplique com 1 clique.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={aplicando}
            onClick={onFechar}
            aria-label="Fechar janela"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-700 disabled:opacity-50 cursor-pointer dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Corpo rolável */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {/* Seletor das listas prontas */}
          <div>
            <span className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
              Listas prontas para aplicar
            </span>
            <div
              role="tablist"
              aria-label="Selecionar lista pronta de contagem"
              className="mt-1.5 flex flex-wrap items-center gap-1.5"
            >
              {PRESETS_LISTAS_ESTOQUE.map((preset) => {
                const ativo = preset.id === presetAtivoId;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    role="tab"
                    aria-selected={ativo}
                    disabled={aplicando}
                    onClick={() => selecionarPreset(preset)}
                    className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
                      ativo
                        ? 'border-[#E11D74] bg-[#E11D74] text-white dark:border-[#F43F8E] dark:bg-[#F43F8E] dark:text-zinc-950'
                        : 'border-zinc-200 bg-zinc-50 text-zinc-700 hover:border-zinc-300 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700'
                    }`}
                  >
                    {preset.rotulo} · {preset.itens.length}
                  </button>
                );
              })}
            </div>
          </div>

          {temAlteracoesPendentes && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-200"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
              <span>
                Você possui alterações pendentes em rascunho. Salve ou descarte suas pendências antes de aplicar a atualização em lote.
              </span>
            </div>
          )}

          {mensagemSucessoPreset && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-200"
            >
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                aria-hidden="true"
              />
              <span>{mensagemSucessoPreset}</span>
            </div>
          )}

          {erro && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300"
            >
              {erro}
            </div>
          )}

          {/* Configuração da categoria e opções */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="lote-categoria"
                className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                Categoria da lista
              </label>
              <select
                id="lote-categoria"
                value={categoriaAlvo}
                onChange={(e) => {
                  setCategoriaAlvo(e.target.value);
                  setMensagemSucessoPreset(null);
                }}
                disabled={aplicando}
                className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-900 focus:border-[#E11D74] focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-[#F43F8E]"
              >
                {opcoesCategoria.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                {!categoriaExisteNoBanco ? (
                  <span className="text-amber-700 dark:text-amber-400">
                    Será criada automaticamente ao aplicar.{' '}
                  </span>
                ) : null}
                Preço padrão:{' '}
                <strong className="font-mono font-medium text-zinc-700 tabular-nums dark:text-zinc-300">
                  {precoPadraoCategoria !== null
                    ? formatarReal(precoPadraoCategoria)
                    : 'Sem preço padrão'}
                </strong>
              </p>
            </div>

            <div className="flex flex-col justify-center gap-2 pt-1 sm:pt-4">
              <label className="inline-flex items-start gap-2 text-xs text-zinc-700 cursor-pointer select-none dark:text-zinc-300">
                <input
                  type="checkbox"
                  checked={zerarAusentes}
                  onChange={(e) => setZerarAusentes(e.target.checked)}
                  disabled={aplicando}
                  className="mt-0.5 h-4 w-4 rounded border-zinc-300 accent-[#E11D74] dark:border-zinc-600"
                />
                <span>
                  Zerar demais itens de <strong>{categoriaAlvo}</strong> que não estão na lista
                </span>
              </label>

              <label className="inline-flex items-start gap-2 text-xs text-zinc-700 cursor-pointer select-none dark:text-zinc-300">
                <input
                  type="checkbox"
                  checked={padronizarMaiusculas}
                  onChange={(e) => setPadronizarMaiusculas(e.target.checked)}
                  disabled={aplicando}
                  className="mt-0.5 h-4 w-4 rounded border-zinc-300 accent-[#E11D74] dark:border-zinc-600"
                />
                <span>
                  Converter nomes de <strong>todos</strong> os produtos para MAIÚSCULO
                </span>
              </label>
            </div>
          </div>

          {/* Lista editável */}
          <div>
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="lote-texto"
                className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                Lista de contagem (formato: QTD - NOME)
              </label>
              <button
                type="button"
                onClick={() =>
                  setTextoLista(formatarListaContagemTexto(presetAtivo.itens))
                }
                disabled={aplicando}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[#E11D74] hover:underline cursor-pointer dark:text-[#F43F8E]"
              >
                <RefreshCw className="h-3 w-3" aria-hidden="true" />
                <span>
                  Restaurar {presetAtivo.rotulo} ({presetAtivo.itens.length}{' '}
                  {presetAtivo.itens.length === 1 ? 'item' : 'itens'})
                </span>
              </button>
            </div>
            <textarea
              id="lote-texto"
              value={textoLista}
              onChange={(e) => {
                setTextoLista(e.target.value);
                setMensagemSucessoPreset(null);
              }}
              disabled={aplicando}
              rows={6}
              spellCheck={false}
              className="mt-1 w-full resize-y rounded-lg border border-zinc-200 bg-zinc-50 p-3 font-mono text-xs leading-relaxed text-zinc-900 focus:border-[#E11D74] focus:bg-white focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-[#F43F8E]"
            />
          </div>

          {/* Resumo do comparativo */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-lg border border-zinc-200 bg-zinc-50/70 px-3 py-2 dark:border-zinc-800 dark:bg-zinc-950/60">
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Novos cadastros
              </p>
              <p className="font-mono text-lg font-bold text-emerald-600 tabular-nums dark:text-emerald-400">
                {plano.criacoes.length}
              </p>
            </div>

            <div className="rounded-lg border border-zinc-200 bg-zinc-50/70 px-3 py-2 dark:border-zinc-800 dark:bg-zinc-950/60">
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Atualizados (lista)
              </p>
              <p className="font-mono text-lg font-bold text-zinc-900 tabular-nums dark:text-zinc-50">
                {plano.atualizacoesLista.length}
              </p>
            </div>

            <div className="rounded-lg border border-zinc-200 bg-zinc-50/70 px-3 py-2 dark:border-zinc-800 dark:bg-zinc-950/60">
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Zerados (ausentes)
              </p>
              <p className="font-mono text-lg font-bold text-amber-600 tabular-nums dark:text-amber-400">
                {plano.zerados.length}
              </p>
            </div>

            <div className="rounded-lg border border-zinc-200 bg-zinc-50/70 px-3 py-2 dark:border-zinc-800 dark:bg-zinc-950/60">
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Outros → MAIÚSCULO
              </p>
              <p className="font-mono text-lg font-bold text-zinc-900 tabular-nums dark:text-zinc-50">
                {plano.maiusculasOutros.length}
              </p>
            </div>
          </div>

          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Lista lida:{' '}
            <strong className="font-mono font-semibold text-zinc-800 tabular-nums dark:text-zinc-200">
              {plano.totalItensLista}
            </strong>{' '}
            produtos distintos ·{' '}
            <strong className="font-mono font-semibold text-zinc-800 tabular-nums dark:text-zinc-200">
              {plano.totalUnidadesLista}
            </strong>{' '}
            unidades no total
            {plano.semAlteracao > 0
              ? ` · ${plano.semAlteracao} já estavam iguais`
              : ''}
            .
          </p>

          {/* Prévia detalhada */}
          {plano.totalAlteracoes === 0 ? (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                Esta categoria já está 100% sincronizada com a lista e com os nomes em maiúsculo.
              </span>
            </div>
          ) : (
            <div className="space-y-3">
              {plano.criacoes.length > 0 && (
                <div>
                  <h3 className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                    Produtos que serão adicionados ({plano.criacoes.length})
                  </h3>
                  <ul className="mt-1.5 divide-y divide-zinc-100 rounded-lg border border-zinc-200 text-xs dark:divide-zinc-800 dark:border-zinc-800">
                    {plano.criacoes.map((c) => (
                      <li
                        key={c.nome}
                        className="flex items-center justify-between gap-3 px-3 py-1.5"
                      >
                        <span className="truncate font-medium text-zinc-900 dark:text-zinc-100">
                          {c.nome}
                        </span>
                        <span className="font-mono font-semibold text-emerald-600 tabular-nums shrink-0 dark:text-emerald-400">
                          +{c.quantidade} un.
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {plano.atualizacoesLista.length > 0 && (
                <div>
                  <h3 className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Produtos da lista que serão atualizados (
                    {plano.atualizacoesLista.length})
                  </h3>
                  <ul className="mt-1.5 divide-y divide-zinc-100 rounded-lg border border-zinc-200 text-xs dark:divide-zinc-800 dark:border-zinc-800">
                    {plano.atualizacoesLista.map((u) => (
                      <li
                        key={u.produto.id}
                        className="flex flex-col gap-0.5 px-3 py-1.5 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0">
                          <span className="font-medium text-zinc-900 dark:text-zinc-100">
                            {u.nomeNovo}
                          </span>
                          {u.produto.nome !== u.nomeNovo && (
                            <span className="ml-2 text-[11px] text-zinc-400 line-through">
                              {u.produto.nome}
                            </span>
                          )}
                        </div>
                        <span className="font-mono text-zinc-600 tabular-nums shrink-0 dark:text-zinc-400">
                          {u.produto.quantidade} →{' '}
                          <strong className="text-zinc-900 dark:text-zinc-100">
                            {u.quantidadeNova}
                          </strong>
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {plano.zerados.length > 0 && (
                <div>
                  <h3 className="text-xs font-semibold text-amber-700 dark:text-amber-400">
                    Demais itens de {categoriaAlvo} que serão zerados (
                    {plano.zerados.length})
                  </h3>
                  <ul className="mt-1.5 divide-y divide-zinc-100 rounded-lg border border-zinc-200 text-xs dark:divide-zinc-800 dark:border-zinc-800">
                    {plano.zerados.map((z) => (
                      <li
                        key={z.produto.id}
                        className="flex items-center justify-between gap-3 px-3 py-1.5"
                      >
                        <span className="truncate font-medium text-zinc-900 dark:text-zinc-100">
                          {z.nomeNovo}
                        </span>
                        <span className="font-mono text-amber-700 tabular-nums shrink-0 dark:text-amber-400">
                          {z.produto.quantidade} → 0
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {plano.maiusculasOutros.length > 0 && (
                <div>
                  <h3 className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Outros produtos convertidos para MAIÚSCULO (
                    {plano.maiusculasOutros.length})
                  </h3>
                  <ul className="mt-1.5 max-h-40 divide-y divide-zinc-100 overflow-y-auto rounded-lg border border-zinc-200 text-xs dark:divide-zinc-800 dark:border-zinc-800">
                    {plano.maiusculasOutros.map((m) => (
                      <li
                        key={m.produto.id}
                        className="flex items-center justify-between gap-3 px-3 py-1.5"
                      >
                        <span className="truncate text-zinc-500 line-through dark:text-zinc-400">
                          {m.produto.nome}
                        </span>
                        <span className="truncate font-medium text-zinc-900 dark:text-zinc-100">
                          {m.nomeNovo}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Rodapé */}
        <div className="flex flex-col-reverse gap-2 border-t border-zinc-200 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800">
          <span className="text-xs text-zinc-500 dark:text-zinc-400">
            <strong className="font-mono font-semibold text-zinc-800 tabular-nums dark:text-zinc-200">
              {plano.totalAlteracoes}
            </strong>{' '}
            {plano.totalAlteracoes === 1
              ? 'alteração preparada'
              : 'alterações preparadas'}
          </span>

          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <button
              type="button"
              disabled={aplicando}
              onClick={onFechar}
              className="inline-flex min-h-[38px] items-center justify-center rounded-lg border border-zinc-200 bg-white px-4 py-2 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-50 disabled:opacity-50 cursor-pointer dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
            >
              Fechar
            </button>
            <button
              type="button"
              disabled={!podeAplicar}
              onClick={() => void aoConfirmar()}
              className="inline-flex min-h-[38px] items-center justify-center gap-2 rounded-lg bg-[#E11D74] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#BE185D] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer dark:bg-[#F43F8E] dark:text-zinc-950 dark:hover:bg-[#E11D74] dark:hover:text-white"
            >
              <ListChecks className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {aplicando
                  ? 'Aplicando no banco...'
                  : `Aplicar ${presetAtivo.rotulo} na nuvem`}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

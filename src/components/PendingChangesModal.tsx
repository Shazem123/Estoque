import { useEffect, useMemo } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Check,
  Loader2,
  Pencil,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { AlteracaoPendente, Produto } from '../types/inventory';
import {
  CampoAlterado,
  listarCamposEditados,
  ResumoPendencias,
  temDiferencaProduto,
} from '../utils/inventoryChanges';

interface PendingChangesModalProps {
  aberto: boolean;
  pendencias: Record<string, AlteracaoPendente>;
  mapaProdutosCloud: Map<string, Produto>;
  resumo: ResumoPendencias;
  salvando: boolean;
  erro: string | null;
  onFechar: () => void;
  onRemoverPendencia: (productId: string) => void;
  onDescartarTudo: () => void;
  onConfirmarSalvar: () => void;
}

interface ItemRevisao {
  productId: string;
  tipo: 'delete' | 'entrada' | 'saida' | 'edicao';
  atualCloud: Produto;
  base: Produto;
  quantidadeAnterior: number;
  quantidadeNova: number;
  delta: number;
  camposEditados: CampoAlterado[];
  conflitoRemoto: boolean;
}

export function PendingChangesModal({
  aberto,
  pendencias,
  mapaProdutosCloud,
  resumo,
  salvando,
  erro,
  onFechar,
  onRemoverPendencia,
  onDescartarTudo,
  onConfirmarSalvar,
}: PendingChangesModalProps) {
  useEffect(() => {
    if (!aberto) return;
    const aoPressionarTecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !salvando) {
        onFechar();
      }
    };
    window.addEventListener('keydown', aoPressionarTecla);
    return () => window.removeEventListener('keydown', aoPressionarTecla);
  }, [aberto, salvando, onFechar]);

  const itensRevisao = useMemo<ItemRevisao[]>(() => {
    const lista: ItemRevisao[] = [];

    for (const pend of Object.values(pendencias)) {
      const atualCloud = mapaProdutosCloud.get(pend.productId);
      if (!atualCloud) continue;

      if (pend.tipo === 'delete') {
        lista.push({
          productId: pend.productId,
          tipo: 'delete',
          atualCloud,
          base: pend.base,
          quantidadeAnterior: atualCloud.quantidade,
          quantidadeNova: 0,
          delta: -atualCloud.quantidade,
          camposEditados: [],
          conflitoRemoto: atualCloud.quantidade !== pend.base.quantidade,
        });
        continue;
      }

      if (!temDiferencaProduto(atualCloud, pend.novo)) continue;

      const delta = pend.novo.quantidade - atualCloud.quantidade;
      const camposEditados = listarCamposEditados(atualCloud, pend.novo);
      const tipo: ItemRevisao['tipo'] =
        delta > 0 ? 'entrada' : delta < 0 ? 'saida' : 'edicao';

      const conflitoRemoto =
        atualCloud.quantidade !== pend.base.quantidade ||
        atualCloud.nome !== pend.base.nome ||
        atualCloud.categoria !== pend.base.categoria ||
        atualCloud.precoCentavos !== pend.base.precoCentavos ||
        atualCloud.estoqueMinimo !== pend.base.estoqueMinimo;

      lista.push({
        productId: pend.productId,
        tipo,
        atualCloud,
        base: pend.base,
        quantidadeAnterior: atualCloud.quantidade,
        quantidadeNova: pend.novo.quantidade,
        delta,
        camposEditados,
        conflitoRemoto,
      });
    }

    const ordemTipo: Record<ItemRevisao['tipo'], number> = {
      saida: 0,
      entrada: 1,
      edicao: 2,
      delete: 3,
    };

    return lista.sort((a, b) => {
      if (ordemTipo[a.tipo] !== ordemTipo[b.tipo]) {
        return ordemTipo[a.tipo] - ordemTipo[b.tipo];
      }
      return a.atualCloud.nome.localeCompare(b.atualCloud.nome, 'pt-BR');
    });
  }, [pendencias, mapaProdutosCloud]);

  useEffect(() => {
    if (aberto && !salvando && itensRevisao.length === 0) {
      onFechar();
    }
  }, [aberto, salvando, itensRevisao.length, onFechar]);

  if (!aberto) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="titulo-modal-revisao-alteracoes"
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 p-4 backdrop-blur-xs"
      onClick={() => {
        if (!salvando) onFechar();
      }}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-2xl flex-col rounded-xl border border-zinc-200 bg-white shadow-xl dark:border-zinc-800 dark:bg-zinc-900"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabeçalho */}
        <div className="flex items-start justify-between gap-4 border-b border-zinc-200 px-5 py-4 sm:px-6 dark:border-zinc-800">
          <div>
            <h2
              id="titulo-modal-revisao-alteracoes"
              className="font-display text-lg font-semibold text-zinc-900 dark:text-zinc-50"
            >
              Confirmar alterações no estoque
            </h2>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              Confira exatamente quais produtos serão atualizados na nuvem e registrados no histórico.
            </p>
          </div>
          <button
            type="button"
            disabled={salvando}
            onClick={onFechar}
            aria-label="Fechar revisão"
            className="rounded-md p-1.5 text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900 disabled:opacity-40 cursor-pointer dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Faixa de resumo */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-zinc-100 bg-zinc-50/70 px-5 py-2.5 text-xs sm:px-6 dark:border-zinc-800/80 dark:bg-zinc-950/40">
          <span className="font-medium text-zinc-700 dark:text-zinc-300">
            <strong className="font-mono tabular-nums text-zinc-900 dark:text-zinc-100">
              {itensRevisao.length}
            </strong>{' '}
            {itensRevisao.length === 1 ? 'item afetado' : 'itens afetados'}
          </span>

          {resumo.totalEntradasUnidades > 0 && (
            <>
              <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-700">
                ·
              </span>
              <span className="font-mono font-medium text-emerald-600 tabular-nums dark:text-emerald-400">
                +{resumo.totalEntradasUnidades} un. entrada
              </span>
            </>
          )}

          {resumo.totalSaidasUnidades > 0 && (
            <>
              <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-700">
                ·
              </span>
              <span className="font-mono font-medium text-red-600 tabular-nums dark:text-red-400">
                -{resumo.totalSaidasUnidades} un. saída
              </span>
            </>
          )}

          {resumo.totalEditados > 0 && (
            <>
              <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-700">
                ·
              </span>
              <span className="font-medium text-amber-600 dark:text-amber-400">
                <span className="font-mono tabular-nums">
                  {resumo.totalEditados}
                </span>{' '}
                {resumo.totalEditados === 1
                  ? 'cadastro editado'
                  : 'cadastros editados'}
              </span>
            </>
          )}

          {resumo.totalExclusoes > 0 && (
            <>
              <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-700">
                ·
              </span>
              <span className="font-medium text-red-600 dark:text-red-400">
                <span className="font-mono tabular-nums">
                  {resumo.totalExclusoes}
                </span>{' '}
                {resumo.totalExclusoes === 1 ? 'exclusão' : 'exclusões'}
              </span>
            </>
          )}
        </div>

        {/* Alerta se outro membro alterou algum item durante a edição */}
        {resumo.itensComConflitoRemoto > 0 && (
          <div
            role="status"
            className="mx-5 mt-4 flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-xs text-amber-800 sm:mx-6 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200"
          >
            <AlertTriangle
              className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400"
              aria-hidden="true"
            />
            <span>
              {resumo.itensComConflitoRemoto === 1
                ? '1 item desta lista foi atualizado na nuvem por outro membro enquanto você editava.'
                : `${resumo.itensComConflitoRemoto} itens desta lista foram atualizados na nuvem por outro membro enquanto você editava.`}{' '}
              Os valores abaixo comparam sua alteração com o estoque atual da nuvem.
            </span>
          </div>
        )}

        {/* Lista detalhada de alterações */}
        <div className="flex-1 overflow-y-auto divide-y divide-zinc-100 px-5 py-2 sm:px-6 dark:divide-zinc-800/80">
          {itensRevisao.map((item) => {
            const pendenciaBruta = pendencias[item.productId];
            const nomeExibicao =
              pendenciaBruta?.tipo === 'update'
                ? pendenciaBruta.novo.nome
                : item.atualCloud.nome;
            const categoriaExibicao =
              pendenciaBruta?.tipo === 'update'
                ? pendenciaBruta.novo.categoria
                : item.atualCloud.categoria;

            return (
              <div
                key={item.productId}
                className="flex flex-col gap-2 py-3.5 sm:flex-row sm:items-start sm:justify-between sm:gap-4"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span
                      className={`text-sm font-medium ${
                        item.tipo === 'delete'
                          ? 'text-red-700 line-through dark:text-red-400'
                          : 'text-zinc-900 dark:text-zinc-100'
                      }`}
                    >
                      {nomeExibicao}
                    </span>
                    <span aria-hidden="true" className="text-xs text-zinc-400">
                      ·
                    </span>
                    <span className="text-xs text-zinc-500 dark:text-zinc-400">
                      {categoriaExibicao}
                    </span>
                  </div>

                  {/* Tipo de operação e variação exata de quantidade */}
                  {item.tipo === 'delete' ? (
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-red-600 dark:text-red-400">
                      <span className="inline-flex items-center gap-1">
                        <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>Será excluído permanentemente</span>
                      </span>
                      <span aria-hidden="true" className="text-red-300 dark:text-red-800">
                        ·
                      </span>
                      <span className="font-mono tabular-nums">
                        {item.quantidadeAnterior} un. → 0 un.
                      </span>
                    </div>
                  ) : (
                    <div className="space-y-1">
                      {item.delta !== 0 && (
                        <div
                          className={`flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-medium ${
                            item.delta > 0
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-red-600 dark:text-red-400'
                          }`}
                        >
                          <span className="inline-flex items-center gap-1">
                            {item.delta > 0 ? (
                              <ArrowUpRight
                                className="h-3.5 w-3.5 shrink-0"
                                aria-hidden="true"
                              />
                            ) : (
                              <ArrowDownRight
                                className="h-3.5 w-3.5 shrink-0"
                                aria-hidden="true"
                              />
                            )}
                            <span>{item.delta > 0 ? 'Entrada' : 'Saída'}</span>
                          </span>
                          <span className="font-mono tabular-nums">
                            {item.quantidadeAnterior} → {item.quantidadeNova} un. (
                            {item.delta > 0 ? `+${item.delta}` : item.delta} un.)
                          </span>
                        </div>
                      )}

                      {item.camposEditados.length > 0 && (
                        <div className="space-y-0.5">
                          <div className="inline-flex items-center gap-1 text-xs font-medium text-amber-600 dark:text-amber-400">
                            <Pencil className="h-3 w-3 shrink-0" aria-hidden="true" />
                            <span>Dados atualizados</span>
                          </div>
                          <ul className="space-y-0.5 text-xs text-zinc-600 dark:text-zinc-400">
                            {item.camposEditados.map((campo) => (
                              <li
                                key={campo.rotulo}
                                className="flex flex-wrap items-baseline gap-1.5"
                              >
                                <span className="font-medium text-zinc-700 dark:text-zinc-300">
                                  {campo.rotulo}:
                                </span>
                                <span className="font-mono text-zinc-500 line-through tabular-nums dark:text-zinc-500">
                                  {campo.anterior}
                                </span>
                                <span aria-hidden="true">→</span>
                                <span className="font-mono font-medium text-zinc-900 tabular-nums dark:text-zinc-100">
                                  {campo.novo}
                                </span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}

                  {item.conflitoRemoto && (
                    <p className="text-[11px] font-medium text-amber-700 dark:text-amber-400">
                      Atualizado na nuvem recentemente (estoque atual:{' '}
                      <span className="font-mono tabular-nums">
                        {item.atualCloud.quantidade} un.
                      </span>
                      ).
                    </p>
                  )}
                </div>

                {/* Desfazer individual */}
                <button
                  type="button"
                  disabled={salvando}
                  onClick={() => onRemoverPendencia(item.productId)}
                  title="Remover esta alteração da lista"
                  className="inline-flex min-h-[34px] items-center gap-1 self-start rounded-md border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-600 transition-colors hover:bg-zinc-50 hover:text-zinc-900 disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700 dark:hover:text-zinc-100"
                >
                  <RotateCcw className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>Desfazer</span>
                </button>
              </div>
            );
          })}
        </div>

        {/* Erro ao salvar */}
        {erro && (
          <div
            role="alert"
            className="mx-5 mb-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700 sm:mx-6 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300"
          >
            {erro}
          </div>
        )}

        {/* Rodapé */}
        <div className="flex flex-col-reverse gap-2 border-t border-zinc-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 dark:border-zinc-800">
          <button
            type="button"
            disabled={salvando}
            onClick={onDescartarTudo}
            className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900 disabled:opacity-40 whitespace-nowrap cursor-pointer dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          >
            <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Descartar todas</span>
          </button>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              disabled={salvando}
              onClick={onFechar}
              className="inline-flex min-h-[38px] items-center justify-center rounded-lg border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-50 disabled:opacity-40 whitespace-nowrap cursor-pointer dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
            >
              Voltar
            </button>
            <button
              type="button"
              disabled={salvando || itensRevisao.length === 0}
              onClick={onConfirmarSalvar}
              className="inline-flex min-h-[38px] items-center justify-center gap-2 rounded-lg bg-[#E11D74] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#BE185D] disabled:opacity-60 whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E11D74] dark:bg-[#F43F8E] dark:text-zinc-950 dark:hover:bg-[#E11D74] dark:hover:text-white"
            >
              {salvando ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
                  <span>Salvando...</span>
                </>
              ) : (
                <>
                  <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Confirmar e salvar</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Minus,
  PackageOpen,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { AlteracaoPendente, Produto } from '../types/inventory';
import { formatarReal } from '../utils/currency';
import { listarCamposEditados } from '../utils/inventoryChanges';

interface InventoryTableProps {
  produtos: Produto[];
  totalSemFiltro: number;
  pendencias: Record<string, AlteracaoPendente>;
  mapaProdutosCloud: Map<string, Produto>;
  onAjustarEstoque: (id: string, delta: number) => void;
  onEditarProduto: (produto: Produto) => void;
  onSolicitarExclusao: (produto: Produto) => void;
  onDesfazerPendencia: (id: string) => void;
  onLimparFiltros: () => void;
  onAbrirNovoProduto: () => void;
}

function StatusTexto({
  quantidade,
  estoqueMinimo,
  marcadoExclusao,
}: {
  quantidade: number;
  estoqueMinimo: number;
  marcadoExclusao: boolean;
}) {
  if (marcadoExclusao) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-600 dark:text-red-400 whitespace-nowrap">
        <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Para excluir</span>
      </span>
    );
  }

  if (quantidade === 0) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-600 dark:text-red-400 whitespace-nowrap">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Em falta</span>
      </span>
    );
  }

  if (quantidade <= estoqueMinimo) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-600 dark:text-amber-400 whitespace-nowrap">
        <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Estoque baixo</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>Disponível</span>
    </span>
  );
}

export function InventoryTable({
  produtos,
  totalSemFiltro,
  pendencias,
  mapaProdutosCloud,
  onAjustarEstoque,
  onEditarProduto,
  onSolicitarExclusao,
  onDesfazerPendencia,
  onLimparFiltros,
  onAbrirNovoProduto,
}: InventoryTableProps) {
  if (produtos.length === 0) {
    const catalogoVazio = totalSemFiltro === 0;

    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-zinc-200 bg-white px-6 py-14 text-center dark:border-zinc-800 dark:bg-zinc-900">
        <PackageOpen
          className="h-9 w-9 text-zinc-400 dark:text-zinc-500"
          aria-hidden="true"
        />
        <h3 className="mt-4 text-base font-semibold text-zinc-900 dark:text-zinc-100">
          {catalogoVazio
            ? 'Nenhum produto cadastrado no estoque'
            : 'Nenhum produto encontrado com esses filtros'}
        </h3>
        <p className="mt-1.5 max-w-md text-sm text-zinc-500 dark:text-zinc-400">
          {catalogoVazio
            ? 'Cadastre seu primeiro item Wepink para começar a controlar quantidades e preços.'
            : 'Tente buscar outro nome ou limpe os filtros de categoria e disponibilidade.'}
        </p>
        <div className="mt-5">
          {catalogoVazio ? (
            <button
              type="button"
              onClick={onAbrirNovoProduto}
              className="inline-flex items-center gap-2 rounded-lg bg-[#E11D74] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#BE185D] cursor-pointer dark:bg-[#F43F8E] dark:text-zinc-950 dark:hover:bg-[#E11D74] dark:hover:text-white"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Cadastrar Primeiro Produto</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onLimparFiltros}
              className="rounded-lg border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-50 cursor-pointer dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
            >
              Limpar filtros
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
      {/* Tabela para desktop e tablet */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-zinc-200 bg-zinc-50/70 text-xs font-medium text-zinc-500 dark:border-zinc-800 dark:bg-zinc-950/50 dark:text-zinc-400">
              <th scope="col" className="px-5 py-3">
                Produto
              </th>
              <th scope="col" className="px-4 py-3 text-right">
                Preço (R$)
              </th>
              <th scope="col" className="px-4 py-3">
                Situação
              </th>
              <th scope="col" className="px-4 py-3 text-center">
                Ajuste de estoque
              </th>
              <th scope="col" className="px-5 py-3 text-right">
                Ações
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
            {produtos.map((produto) => {
              const pendencia = pendencias[produto.id];
              const originalCloud = mapaProdutosCloud.get(produto.id);
              const marcadoExclusao = pendencia?.tipo === 'delete';
              const deltaPendente =
                pendencia?.tipo === 'update' && originalCloud
                  ? produto.quantidade - originalCloud.quantidade
                  : 0;
              const camposEditados =
                pendencia?.tipo === 'update' && originalCloud
                  ? listarCamposEditados(originalCloud, pendencia.novo)
                  : [];
              const temPendencia =
                marcadoExclusao ||
                deltaPendente !== 0 ||
                camposEditados.length > 0;
              const zerado = produto.quantidade === 0;

              const classeLinha = marcadoExclusao
                ? 'bg-red-50/60 dark:bg-red-950/20'
                : temPendencia
                  ? 'bg-[#E11D74]/[0.03] dark:bg-[#F43F8E]/[0.05]'
                  : 'hover:bg-zinc-50/80 dark:hover:bg-zinc-800/40';

              return (
                <tr
                  key={produto.id}
                  className={`transition-colors duration-150 ${classeLinha}`}
                >
                  {/* Nome, categoria e estoque mínimo sem pílulas */}
                  <td className="px-5 py-3">
                    <div
                      className={`font-medium text-sm ${
                        marcadoExclusao
                          ? 'text-zinc-500 line-through dark:text-zinc-500'
                          : 'text-zinc-900 dark:text-zinc-100'
                      }`}
                    >
                      {produto.nome}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                      <span>{produto.categoria}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        Mín. {produto.estoqueMinimo}
                      </span>
                      {camposEditados.length > 0 && !marcadoExclusao && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-medium text-amber-600 dark:text-amber-400">
                            Cadastro alterado
                          </span>
                        </>
                      )}
                    </div>
                  </td>

                  {/* Preço em BRL com centavos */}
                  <td className="px-4 py-3 text-right">
                    <span
                      className={`font-mono text-sm tabular-nums ${
                        marcadoExclusao
                          ? 'text-zinc-400 line-through dark:text-zinc-600'
                          : produto.precoCentavos === null
                            ? 'text-zinc-400 dark:text-zinc-500'
                            : 'font-medium text-zinc-800 dark:text-zinc-200'
                      }`}
                    >
                      {formatarReal(produto.precoCentavos)}
                    </span>
                  </td>

                  {/* Situação com texto + ícone */}
                  <td className="px-4 py-3">
                    <StatusTexto
                      quantidade={produto.quantidade}
                      estoqueMinimo={produto.estoqueMinimo}
                      marcadoExclusao={marcadoExclusao}
                    />
                  </td>

                  {/* Botões simples de subtração e adição com prévia do delta pendente */}
                  <td className="px-4 py-3">
                    <div className="flex flex-col items-center gap-1">
                      <div className="flex items-center justify-center gap-2">
                        <button
                          type="button"
                          onClick={() => onAjustarEstoque(produto.id, -1)}
                          disabled={zerado || marcadoExclusao}
                          aria-label={`Remover 1 unidade de ${produto.nome}`}
                          title={
                            marcadoExclusao
                              ? 'Produto marcado para exclusão'
                              : zerado
                                ? 'Quantidade mínima atingida (0)'
                                : 'Remover 1 unidade (pendente)'
                          }
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-zinc-200 bg-white text-zinc-700 transition-colors hover:border-zinc-300 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-35 cursor-pointer dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                        >
                          <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>

                        <span
                          className={`min-w-[3rem] text-center font-mono text-sm font-semibold tabular-nums ${
                            marcadoExclusao
                              ? 'text-zinc-400 line-through dark:text-zinc-600'
                              : zerado
                                ? 'text-red-600 dark:text-red-400'
                                : deltaPendente > 0
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : deltaPendente < 0
                                    ? 'text-red-600 dark:text-red-400'
                                    : 'text-zinc-900 dark:text-zinc-100'
                          }`}
                        >
                          {produto.quantidade}
                        </span>

                        <button
                          type="button"
                          onClick={() => onAjustarEstoque(produto.id, 1)}
                          disabled={marcadoExclusao}
                          aria-label={`Adicionar 1 unidade de ${produto.nome}`}
                          title={
                            marcadoExclusao
                              ? 'Produto marcado para exclusão'
                              : 'Adicionar 1 unidade (pendente)'
                          }
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-zinc-200 bg-white text-zinc-700 transition-colors hover:border-[#E11D74] hover:text-[#E11D74] disabled:cursor-not-allowed disabled:opacity-35 cursor-pointer dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:border-[#F43F8E] dark:hover:text-[#F43F8E]"
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>

                      {deltaPendente !== 0 && originalCloud && !marcadoExclusao && (
                        <span
                          className={`font-mono text-[11px] font-medium tabular-nums ${
                            deltaPendente > 0
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-red-600 dark:text-red-400'
                          }`}
                        >
                          era {originalCloud.quantidade} ·{' '}
                          {deltaPendente > 0
                            ? `+${deltaPendente}`
                            : deltaPendente}
                        </span>
                      )}
                    </div>
                  </td>

                  {/* Editar, Excluir e Desfazer */}
                  <td className="px-5 py-3 text-right">
                    <div className="inline-flex items-center justify-end gap-1">
                      {temPendencia && (
                        <button
                          type="button"
                          onClick={() => onDesfazerPendencia(produto.id)}
                          aria-label={`Desfazer alterações pendentes de ${produto.nome}`}
                          title="Desfazer alteração pendente"
                          className="inline-flex h-8 items-center gap-1 rounded-md px-2 text-xs font-medium text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900 whitespace-nowrap cursor-pointer dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                        >
                          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Desfazer</span>
                        </button>
                      )}

                      {!marcadoExclusao && (
                        <>
                          <button
                            type="button"
                            onClick={() => onEditarProduto(produto)}
                            aria-label={`Editar ${produto.nome}`}
                            title="Editar produto"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900 cursor-pointer dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                          >
                            <Pencil className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onSolicitarExclusao(produto)}
                            aria-label={`Marcar ${produto.nome} para exclusão`}
                            title="Marcar para excluir"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-zinc-500 transition-colors hover:bg-red-50 hover:text-red-600 cursor-pointer dark:text-zinc-400 dark:hover:bg-red-950/50 dark:hover:text-red-400"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Lista responsiva para celular */}
      <div className="divide-y divide-zinc-200 md:hidden dark:divide-zinc-800">
        {produtos.map((produto) => {
          const pendencia = pendencias[produto.id];
          const originalCloud = mapaProdutosCloud.get(produto.id);
          const marcadoExclusao = pendencia?.tipo === 'delete';
          const deltaPendente =
            pendencia?.tipo === 'update' && originalCloud
              ? produto.quantidade - originalCloud.quantidade
              : 0;
          const camposEditados =
            pendencia?.tipo === 'update' && originalCloud
              ? listarCamposEditados(originalCloud, pendencia.novo)
              : [];
          const temPendencia =
            marcadoExclusao || deltaPendente !== 0 || camposEditados.length > 0;
          const zerado = produto.quantidade === 0;

          const classeCard = marcadoExclusao
            ? 'bg-red-50/60 dark:bg-red-950/20'
            : temPendencia
              ? 'bg-[#E11D74]/[0.03] dark:bg-[#F43F8E]/[0.05]'
              : '';

          return (
            <div key={produto.id} className={`p-4 ${classeCard}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div
                    className={`font-medium text-sm ${
                      marcadoExclusao
                        ? 'text-zinc-500 line-through dark:text-zinc-500'
                        : 'text-zinc-900 dark:text-zinc-100'
                    }`}
                  >
                    {produto.nome}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-zinc-500 dark:text-zinc-400">
                    <span>{produto.categoria}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      Mín. {produto.estoqueMinimo}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {formatarReal(produto.precoCentavos)}
                    </span>
                    {camposEditados.length > 0 && !marcadoExclusao && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-medium text-amber-600 dark:text-amber-400">
                          Alterado
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {temPendencia && (
                    <button
                      type="button"
                      onClick={() => onDesfazerPendencia(produto.id)}
                      aria-label={`Desfazer alterações de ${produto.nome}`}
                      className="inline-flex h-10 items-center gap-1 rounded-lg px-2.5 text-xs font-medium text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Desfazer</span>
                    </button>
                  )}

                  {!marcadoExclusao && (
                    <>
                      <button
                        type="button"
                        onClick={() => onEditarProduto(produto)}
                        aria-label={`Editar ${produto.nome}`}
                        className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
                      >
                        <Pencil className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onSolicitarExclusao(produto)}
                        aria-label={`Marcar ${produto.nome} para exclusão`}
                        className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-zinc-500 hover:bg-red-50 hover:text-red-600 dark:text-zinc-400 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </>
                  )}
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between gap-4">
                <div>
                  <StatusTexto
                    quantidade={produto.quantidade}
                    estoqueMinimo={produto.estoqueMinimo}
                    marcadoExclusao={marcadoExclusao}
                  />
                  {deltaPendente !== 0 && originalCloud && !marcadoExclusao && (
                    <div
                      className={`mt-0.5 font-mono text-[11px] font-medium tabular-nums ${
                        deltaPendente > 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-red-600 dark:text-red-400'
                      }`}
                    >
                      era {originalCloud.quantidade} ·{' '}
                      {deltaPendente > 0 ? `+${deltaPendente}` : deltaPendente}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onAjustarEstoque(produto.id, -1)}
                    disabled={zerado || marcadoExclusao}
                    aria-label={`Remover 1 unidade de ${produto.nome}`}
                    className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700 disabled:cursor-not-allowed disabled:opacity-35 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                  >
                    <Minus className="h-4 w-4" aria-hidden="true" />
                  </button>

                  <span
                    className={`min-w-[2.5rem] text-center font-mono text-base font-semibold tabular-nums ${
                      marcadoExclusao
                        ? 'text-zinc-400 line-through dark:text-zinc-600'
                        : zerado
                          ? 'text-red-600 dark:text-red-400'
                          : deltaPendente > 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : deltaPendente < 0
                              ? 'text-red-600 dark:text-red-400'
                              : 'text-zinc-900 dark:text-zinc-100'
                    }`}
                  >
                    {produto.quantidade}
                  </span>

                  <button
                    type="button"
                    onClick={() => onAjustarEstoque(produto.id, 1)}
                    disabled={marcadoExclusao}
                    aria-label={`Adicionar 1 unidade de ${produto.nome}`}
                    className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700 disabled:cursor-not-allowed disabled:opacity-35 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

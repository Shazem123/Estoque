import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Minus,
  PackageOpen,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { Produto } from '../types/inventory';
import { formatarReal } from '../utils/currency';

interface InventoryTableProps {
  produtos: Produto[];
  totalSemFiltro: number;
  onAjustarEstoque: (id: string, delta: number) => void;
  onEditarProduto: (produto: Produto) => void;
  onSolicitarExclusao: (produto: Produto) => void;
  onLimparFiltros: () => void;
  onAbrirNovoProduto: () => void;
}

function StatusTexto({
  quantidade,
  estoqueMinimo,
}: {
  quantidade: number;
  estoqueMinimo: number;
}) {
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
  onAjustarEstoque,
  onEditarProduto,
  onSolicitarExclusao,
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
              const zerado = produto.quantidade === 0;

              return (
                <tr
                  key={produto.id}
                  className="transition-colors duration-150 hover:bg-zinc-50/80 dark:hover:bg-zinc-800/40"
                >
                  {/* Nome, categoria e estoque mínimo sem pílulas */}
                  <td className="px-5 py-3">
                    <div className="font-medium text-sm text-zinc-900 dark:text-zinc-100">
                      {produto.nome}
                    </div>
                    <div className="mt-0.5 flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                      <span>{produto.categoria}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        Mín. {produto.estoqueMinimo}
                      </span>
                    </div>
                  </td>

                  {/* Preço em BRL com centavos */}
                  <td className="px-4 py-3 text-right">
                    <span
                      className={`font-mono text-sm tabular-nums ${
                        produto.precoCentavos === null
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
                    />
                  </td>

                  {/* Botões simples de subtração e adição */}
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => onAjustarEstoque(produto.id, -1)}
                        disabled={zerado}
                        aria-label={`Remover 1 unidade de ${produto.nome}`}
                        title={
                          zerado
                            ? 'Quantidade mínima atingida (0)'
                            : 'Remover 1 unidade'
                        }
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-zinc-200 bg-white text-zinc-700 transition-colors hover:border-zinc-300 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-35 cursor-pointer dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                      >
                        <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>

                      <span
                        className={`min-w-[3rem] text-center font-mono text-sm font-semibold tabular-nums ${
                          zerado
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-zinc-900 dark:text-zinc-100'
                        }`}
                      >
                        {produto.quantidade}
                      </span>

                      <button
                        type="button"
                        onClick={() => onAjustarEstoque(produto.id, 1)}
                        aria-label={`Adicionar 1 unidade de ${produto.nome}`}
                        title="Adicionar 1 unidade"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-zinc-200 bg-white text-zinc-700 transition-colors hover:border-[#E11D74] hover:text-[#E11D74] cursor-pointer dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:border-[#F43F8E] dark:hover:text-[#F43F8E]"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </td>

                  {/* Editar e Excluir */}
                  <td className="px-5 py-3 text-right">
                    <div className="inline-flex items-center justify-end gap-1">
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
                        aria-label={`Excluir ${produto.nome}`}
                        title="Excluir produto"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md text-zinc-500 transition-colors hover:bg-red-50 hover:text-red-600 cursor-pointer dark:text-zinc-400 dark:hover:bg-red-950/50 dark:hover:text-red-400"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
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
          const zerado = produto.quantidade === 0;

          return (
            <div key={produto.id} className="p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-medium text-sm text-zinc-900 dark:text-zinc-100">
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
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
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
                    aria-label={`Excluir ${produto.nome}`}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-zinc-500 hover:bg-red-50 hover:text-red-600 dark:text-zinc-400 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between gap-4">
                <StatusTexto
                  quantidade={produto.quantidade}
                  estoqueMinimo={produto.estoqueMinimo}
                />

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onAjustarEstoque(produto.id, -1)}
                    disabled={zerado}
                    aria-label={`Remover 1 unidade de ${produto.nome}`}
                    className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700 disabled:cursor-not-allowed disabled:opacity-35 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                  >
                    <Minus className="h-4 w-4" aria-hidden="true" />
                  </button>

                  <span
                    className={`min-w-[2.5rem] text-center font-mono text-base font-semibold tabular-nums ${
                      zerado
                        ? 'text-red-600 dark:text-red-400'
                        : 'text-zinc-900 dark:text-zinc-100'
                    }`}
                  >
                    {produto.quantidade}
                  </span>

                  <button
                    type="button"
                    onClick={() => onAjustarEstoque(produto.id, 1)}
                    aria-label={`Adicionar 1 unidade de ${produto.nome}`}
                    className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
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

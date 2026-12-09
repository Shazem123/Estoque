import React, { useState } from 'react';
import { ArrowRight, Check, Pencil, Plus, Tag, Trash2, X } from 'lucide-react';
import { CategoriaProduto } from '../types/inventory';

interface CategoriesPanelProps {
  categorias: CategoriaProduto[];
  contagemPorCategoria: Record<string, number>;
  unidadesPorCategoria: Record<string, number>;
  onAdicionarCategoria: (nome: string) => string | null;
  onRenomearCategoria: (nomeAntigo: string, nomeNovo: string) => string | null;
  onRemoverCategoria: (nome: string) => string | null;
  onVerProdutosCategoria: (categoria: CategoriaProduto) => void;
}

export function CategoriesPanel({
  categorias,
  contagemPorCategoria,
  unidadesPorCategoria,
  onAdicionarCategoria,
  onRenomearCategoria,
  onRemoverCategoria,
  onVerProdutosCategoria,
}: CategoriesPanelProps) {
  const [novaCategoria, setNovaCategoria] = useState('');
  const [erroAdicao, setErroAdicao] = useState<string | null>(null);

  const [categoriaEditando, setCategoriaEditando] = useState<string | null>(null);
  const [nomeEdicao, setNomeEdicao] = useState('');
  const [erroEdicao, setErroEdicao] = useState<string | null>(null);

  const [erroGeral, setErroGeral] = useState<string | null>(null);

  const aoEnviarNova = (e: React.FormEvent) => {
    e.preventDefault();
    setErroAdicao(null);
    setErroGeral(null);

    const erro = onAdicionarCategoria(novaCategoria);
    if (erro) {
      setErroAdicao(erro);
      return;
    }

    setNovaCategoria('');
  };

  const iniciarEdicao = (categoria: CategoriaProduto) => {
    setCategoriaEditando(categoria);
    setNomeEdicao(categoria);
    setErroEdicao(null);
    setErroGeral(null);
  };

  const cancelarEdicao = () => {
    setCategoriaEditando(null);
    setNomeEdicao('');
    setErroEdicao(null);
  };

  const confirmarEdicao = (nomeAntigo: string) => {
    setErroEdicao(null);
    const erro = onRenomearCategoria(nomeAntigo, nomeEdicao);
    if (erro) {
      setErroEdicao(erro);
      return;
    }
    setCategoriaEditando(null);
    setNomeEdicao('');
  };

  const aoExcluir = (categoria: CategoriaProduto) => {
    setErroGeral(null);
    const erro = onRemoverCategoria(categoria);
    if (erro) {
      setErroGeral(erro);
    }
  };

  return (
    <section aria-label="Gerenciamento de categorias" className="space-y-6">
      {/* Formulário para adicionar nova categoria */}
      <div className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
        <h2 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-50">
          Adicionar nova categoria
        </h2>
        <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
          Novas categorias ficam disponíveis imediatamente nos filtros e no cadastro de produtos.
        </p>

        <form
          onSubmit={aoEnviarNova}
          className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-start"
        >
          <div className="flex-1">
            <label htmlFor="nova-categoria-input" className="sr-only">
              Nome da nova categoria
            </label>
            <input
              id="nova-categoria-input"
              type="text"
              value={novaCategoria}
              onChange={(e) => {
                setNovaCategoria(e.target.value);
                if (erroAdicao) setErroAdicao(null);
              }}
              placeholder="Ex.: Linha Masculina, Kits e Presentes, Hidratantes..."
              className="w-full rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 transition-colors focus:border-[#E11D74] focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-[#F43F8E]"
            />
            {erroAdicao && (
              <p
                role="alert"
                className="mt-2 text-xs font-medium text-red-600 dark:text-red-400"
              >
                {erroAdicao}
              </p>
            )}
          </div>

          <button
            type="submit"
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#E11D74] px-4 py-2 text-sm font-medium text-white transition-colors duration-150 hover:bg-[#BE185D] active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E11D74] dark:bg-[#F43F8E] dark:text-zinc-950 dark:hover:bg-[#E11D74] dark:hover:text-white"
          >
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Adicionar categoria</span>
          </button>
        </form>
      </div>

      {erroGeral && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300"
        >
          {erroGeral}
        </div>
      )}

      {/* Lista de categorias cadastradas */}
      <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-center justify-between border-b border-zinc-200 bg-zinc-50/70 px-5 py-3 dark:border-zinc-800 dark:bg-zinc-950/50">
          <div className="flex items-center gap-2 text-xs font-medium text-zinc-600 dark:text-zinc-400">
            <Tag className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              Categorias cadastradas (
              <span className="font-mono font-semibold text-zinc-800 tabular-nums dark:text-zinc-200">
                {categorias.length}
              </span>
              )
            </span>
          </div>
          <span className="hidden text-xs text-zinc-500 sm:inline dark:text-zinc-400">
            Renomear atualiza todos os produtos da categoria
          </span>
        </div>

        <ul className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
          {categorias.map((categoria) => {
            const editando = categoriaEditando === categoria;
            const totalProdutos = contagemPorCategoria[categoria] ?? 0;
            const totalUnidades = unidadesPorCategoria[categoria] ?? 0;
            const podeExcluir = totalProdutos === 0 && categorias.length > 1;

            return (
              <li
                key={categoria}
                className="flex flex-col gap-3 px-5 py-3.5 transition-colors duration-150 hover:bg-zinc-50/80 sm:flex-row sm:items-center sm:justify-between dark:hover:bg-zinc-800/40"
              >
                {editando ? (
                  <div className="flex-1 space-y-2">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                      <label htmlFor="editar-categoria-input" className="sr-only">
                        Editar nome da categoria
                      </label>
                      <input
                        id="editar-categoria-input"
                        type="text"
                        autoFocus
                        value={nomeEdicao}
                        onChange={(e) => {
                          setNomeEdicao(e.target.value);
                          if (erroEdicao) setErroEdicao(null);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            confirmarEdicao(categoria);
                          } else if (e.key === 'Escape') {
                            e.preventDefault();
                            cancelarEdicao();
                          }
                        }}
                        className="w-full max-w-md rounded-lg border border-[#E11D74] bg-white px-3 py-1.5 text-sm text-zinc-900 focus:outline-none dark:border-[#F43F8E] dark:bg-zinc-950 dark:text-zinc-100"
                      />
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => confirmarEdicao(categoria)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#E11D74] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#BE185D] cursor-pointer dark:bg-[#F43F8E] dark:text-zinc-950 dark:hover:bg-[#E11D74] dark:hover:text-white"
                        >
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Salvar</span>
                        </button>
                        <button
                          type="button"
                          onClick={cancelarEdicao}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-50 cursor-pointer dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Cancelar</span>
                        </button>
                      </div>
                    </div>
                    {erroEdicao && (
                      <p
                        role="alert"
                        className="text-xs font-medium text-red-600 dark:text-red-400"
                      >
                        {erroEdicao}
                      </p>
                    )}
                  </div>
                ) : (
                  <>
                    <div className="min-w-0">
                      <div className="font-medium text-sm text-zinc-900 dark:text-zinc-100">
                        {categoria}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                        <span className="font-mono tabular-nums">
                          {totalProdutos}{' '}
                          {totalProdutos === 1 ? 'produto' : 'produtos'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {totalUnidades}{' '}
                          {totalUnidades === 1 ? 'unidade' : 'unidades'} em estoque
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-1.5 shrink-0">
                      {totalProdutos > 0 && (
                        <button
                          type="button"
                          onClick={() => onVerProdutosCategoria(categoria)}
                          className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-[#E11D74] cursor-pointer dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-[#F43F8E]"
                        >
                          <span>Ver produtos</span>
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => iniciarEdicao(categoria)}
                        aria-label={`Editar categoria ${categoria}`}
                        title="Renomear categoria"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900 cursor-pointer dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                      >
                        <Pencil className="h-4 w-4" aria-hidden="true" />
                      </button>

                      <button
                        type="button"
                        onClick={() => aoExcluir(categoria)}
                        disabled={!podeExcluir}
                        aria-label={`Excluir categoria ${categoria}`}
                        title={
                          categorias.length <= 1
                            ? 'Mantenha pelo menos uma categoria cadastrada'
                            : totalProdutos > 0
                              ? 'Remova ou altere a categoria dos produtos vinculados antes de excluir'
                              : 'Excluir categoria'
                        }
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md text-zinc-500 transition-colors hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-35 cursor-pointer dark:text-zinc-400 dark:hover:bg-red-950/50 dark:hover:text-red-400"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

import { Search, X } from 'lucide-react';
import { CategoriaProduto } from '../types/inventory';

interface InventoryFiltersProps {
  termoBusca: string;
  onChangeTermoBusca: (termo: string) => void;
  categorias: CategoriaProduto[];
  categoriaSelecionada: CategoriaProduto | 'Todas';
  onChangeCategoria: (categoria: CategoriaProduto | 'Todas') => void;
  contagemPorCategoria: Record<string, number>;
  totalGeral: number;
}

export function InventoryFilters({
  termoBusca,
  onChangeTermoBusca,
  categorias,
  categoriaSelecionada,
  onChangeCategoria,
  contagemPorCategoria,
  totalGeral,
}: InventoryFiltersProps) {
  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
      {/* Barra de pesquisa */}
      <div className="relative w-full lg:max-w-sm">
        <Search
          className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-zinc-400 dark:text-zinc-500"
          aria-hidden="true"
        />
        <input
          type="search"
          value={termoBusca}
          onChange={(e) => onChangeTermoBusca(e.target.value)}
          placeholder="Pesquisar produto por nome..."
          aria-label="Pesquisar produto por nome"
          className="w-full rounded-lg border border-zinc-200 bg-white py-2 pr-9 pl-9 text-sm text-zinc-900 placeholder:text-zinc-400 transition-colors focus:border-[#E11D74] focus:outline-none [&::-webkit-search-cancel-button]:appearance-none [&::-webkit-search-cancel-button]:hidden [&::-webkit-search-decoration]:appearance-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-[#F43F8E]"
        />
        {termoBusca.length > 0 && (
          <button
            type="button"
            onClick={() => onChangeTermoBusca('')}
            aria-label="Limpar pesquisa"
            className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-zinc-400 hover:text-zinc-700 cursor-pointer dark:text-zinc-500 dark:hover:text-zinc-200"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Filtro por categoria em abas segmentadas */}
      <div
        role="tablist"
        aria-label="Filtrar por categoria"
        className="flex items-center gap-1 overflow-x-auto rounded-lg border border-zinc-200 bg-zinc-100 p-1 dark:border-zinc-800 dark:bg-zinc-900"
      >
        <button
          type="button"
          role="tab"
          aria-selected={categoriaSelecionada === 'Todas'}
          onClick={() => onChangeCategoria('Todas')}
          className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
            categoriaSelecionada === 'Todas'
              ? 'bg-white text-[#E11D74] shadow-xs dark:bg-zinc-800 dark:text-[#F43F8E]'
              : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
          }`}
        >
          Todas ({totalGeral})
        </button>

        {categorias.map((categoria) => {
          const ativa = categoriaSelecionada === categoria;
          const qtd = contagemPorCategoria[categoria] ?? 0;

          return (
            <button
              key={categoria}
              type="button"
              role="tab"
              aria-selected={ativa}
              onClick={() => onChangeCategoria(categoria)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                ativa
                  ? 'bg-white text-[#E11D74] shadow-xs dark:bg-zinc-800 dark:text-[#F43F8E]'
                  : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
              }`}
            >
              {categoria} ({qtd})
            </button>
          );
        })}
      </div>
    </div>
  );
}

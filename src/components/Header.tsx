import { Plus } from 'lucide-react';
import { AbaApp, FiltroDisponibilidade } from '../types/inventory';

interface HeaderProps {
  abaAtiva: AbaApp;
  ehAdmin: boolean;
  onChangeAba: (aba: AbaApp) => void;
  filtroDisponibilidade: FiltroDisponibilidade;
  onChangeFiltroDisponibilidade: (filtro: FiltroDisponibilidade) => void;
  onAbrirNovoProduto: () => void;
}

const LINKS_ESTOQUE: { id: FiltroDisponibilidade; rotulo: string }[] = [
  { id: 'todos', rotulo: 'Todos' },
  { id: 'baixo', rotulo: 'Estoque baixo' },
  { id: 'falta', rotulo: 'Em falta' },
];

export function Header({
  abaAtiva,
  ehAdmin,
  onChangeAba,
  filtroDisponibilidade,
  onChangeFiltroDisponibilidade,
  onAbrirNovoProduto,
}: HeaderProps) {
  const selecionarFiltroEstoque = (filtro: FiltroDisponibilidade) => {
    onChangeAba('estoque');
    onChangeFiltroDisponibilidade(filtro);
  };

  return (
    <header className="sticky top-0 z-20 border-b border-zinc-200 bg-white/95 backdrop-blur-sm dark:border-zinc-800 dark:bg-zinc-950/95">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6">
        {/* Zona 1: Marca em texto único e direto */}
        <a
          href="#topo"
          onClick={(e) => {
            e.preventDefault();
            selecionarFiltroEstoque('todos');
          }}
          className="font-display text-lg font-bold tracking-tight text-zinc-900 whitespace-nowrap shrink-0 dark:text-zinc-50"
        >
          Wepink Estoque
        </a>

        {/* Zona 2: 4-5 links de navegação funcional em linha única */}
        <nav
          aria-label="Navegação principal"
          className="hidden md:flex items-center gap-6"
        >
          {LINKS_ESTOQUE.map((link) => {
            const ativo =
              abaAtiva === 'estoque' && filtroDisponibilidade === link.id;
            return (
              <button
                key={link.id}
                type="button"
                onClick={() => selecionarFiltroEstoque(link.id)}
                className={`relative py-1 text-sm font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#E11D74] ${
                  ativo
                    ? 'text-[#E11D74] dark:text-[#F43F8E]'
                    : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                }`}
              >
                {link.rotulo}
                {ativo && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[15px] h-0.5 bg-[#E11D74] dark:bg-[#F43F8E]"
                  />
                )}
              </button>
            );
          })}

          <span
            aria-hidden="true"
            className="h-4 w-px bg-zinc-200 dark:bg-zinc-800"
          />

          <button
            type="button"
            onClick={() => onChangeAba('historico')}
            className={`relative py-1 text-sm font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#E11D74] ${
              abaAtiva === 'historico'
                ? 'text-[#E11D74] dark:text-[#F43F8E]'
                : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
            }`}
          >
            Histórico
            {abaAtiva === 'historico' && (
              <span
                aria-hidden="true"
                className="absolute inset-x-0 -bottom-[15px] h-0.5 bg-[#E11D74] dark:bg-[#F43F8E]"
              />
            )}
          </button>

          <button
            type="button"
            onClick={() => onChangeAba('categorias')}
            className={`relative py-1 text-sm font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#E11D74] ${
              abaAtiva === 'categorias'
                ? 'text-[#E11D74] dark:text-[#F43F8E]'
                : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
            }`}
          >
            Categorias
            {abaAtiva === 'categorias' && (
              <span
                aria-hidden="true"
                className="absolute inset-x-0 -bottom-[15px] h-0.5 bg-[#E11D74] dark:bg-[#F43F8E]"
              />
            )}
          </button>

          {ehAdmin && (
            <button
              type="button"
              onClick={() => onChangeAba('equipe')}
              className={`relative py-1 text-sm font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#E11D74] ${
                abaAtiva === 'equipe'
                  ? 'text-[#E11D74] dark:text-[#F43F8E]'
                  : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
              }`}
            >
              Equipe
              {abaAtiva === 'equipe' && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 -bottom-[15px] h-0.5 bg-[#E11D74] dark:bg-[#F43F8E]"
                />
              )}
            </button>
          )}
        </nav>

        {/* Zona 3: Ação primária única */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onAbrirNovoProduto}
            className="inline-flex min-h-[38px] items-center gap-2 rounded-lg bg-[#E11D74] px-4 py-2 text-sm font-medium text-white transition-colors duration-150 hover:bg-[#BE185D] active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E11D74] dark:bg-[#F43F8E] dark:text-zinc-950 dark:hover:bg-[#E11D74] dark:hover:text-white"
          >
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Novo Produto</span>
          </button>
        </div>
      </div>

      {/* Navegação mobile compacta */}
      <nav
        aria-label="Navegação rápida no celular"
        className="flex items-center gap-3 overflow-x-auto border-t border-zinc-100 px-4 md:hidden dark:border-zinc-900"
      >
        {LINKS_ESTOQUE.map((link) => {
          const ativo =
            abaAtiva === 'estoque' && filtroDisponibilidade === link.id;
          return (
            <button
              key={link.id}
              type="button"
              onClick={() => selecionarFiltroEstoque(link.id)}
              className={`inline-flex min-h-[40px] items-center px-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                ativo
                  ? 'text-[#E11D74] underline decoration-2 underline-offset-4 dark:text-[#F43F8E]'
                  : 'text-zinc-600 dark:text-zinc-400'
              }`}
            >
              {link.rotulo}
            </button>
          );
        })}

        <span
          aria-hidden="true"
          className="h-3.5 w-px shrink-0 bg-zinc-200 dark:bg-zinc-800"
        />

        <button
          type="button"
          onClick={() => onChangeAba('historico')}
          className={`inline-flex min-h-[40px] items-center px-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            abaAtiva === 'historico'
              ? 'text-[#E11D74] underline decoration-2 underline-offset-4 dark:text-[#F43F8E]'
              : 'text-zinc-600 dark:text-zinc-400'
          }`}
        >
          Histórico
        </button>

        <button
          type="button"
          onClick={() => onChangeAba('categorias')}
          className={`inline-flex min-h-[40px] items-center px-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            abaAtiva === 'categorias'
              ? 'text-[#E11D74] underline decoration-2 underline-offset-4 dark:text-[#F43F8E]'
              : 'text-zinc-600 dark:text-zinc-400'
          }`}
        >
          Categorias
        </button>

        {ehAdmin && (
          <button
            type="button"
            onClick={() => onChangeAba('equipe')}
            className={`inline-flex min-h-[40px] items-center px-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              abaAtiva === 'equipe'
                ? 'text-[#E11D74] underline decoration-2 underline-offset-4 dark:text-[#F43F8E]'
                : 'text-zinc-600 dark:text-zinc-400'
            }`}
          >
            Equipe
          </button>
        )}
      </nav>
    </header>
  );
}

import { Plus } from 'lucide-react';
import { FiltroDisponibilidade } from '../types/inventory';

interface HeaderProps {
  filtroDisponibilidade: FiltroDisponibilidade;
  onChangeFiltroDisponibilidade: (filtro: FiltroDisponibilidade) => void;
  onAbrirNovoProduto: () => void;
}

const LINKS_NAVEGACAO: { id: FiltroDisponibilidade; rotulo: string }[] = [
  { id: 'todos', rotulo: 'Todos' },
  { id: 'disponiveis', rotulo: 'Disponíveis' },
  { id: 'baixo', rotulo: 'Estoque baixo' },
  { id: 'falta', rotulo: 'Em falta' },
];

export function Header({
  filtroDisponibilidade,
  onChangeFiltroDisponibilidade,
  onAbrirNovoProduto,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-20 border-b border-zinc-200 bg-white/95 backdrop-blur-sm dark:border-zinc-800 dark:bg-zinc-950/95">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6">
        {/* Zona 1: Marca em texto único e direto */}
        <a
          href="#topo"
          onClick={(e) => {
            e.preventDefault();
            onChangeFiltroDisponibilidade('todos');
          }}
          className="font-display text-lg font-bold tracking-tight text-zinc-900 whitespace-nowrap shrink-0 dark:text-zinc-50"
        >
          Wepink Estoque
        </a>

        {/* Zona 2: Links de navegação funcional em linha única */}
        <nav
          aria-label="Filtros de disponibilidade"
          className="hidden md:flex items-center gap-6"
        >
          {LINKS_NAVEGACAO.map((link) => {
            const ativo = filtroDisponibilidade === link.id;
            return (
              <button
                key={link.id}
                type="button"
                onClick={() => onChangeFiltroDisponibilidade(link.id)}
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
        </nav>

        {/* Zona 3: Ação primária única */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onAbrirNovoProduto}
            className="inline-flex items-center gap-2 rounded-lg bg-[#E11D74] px-4 py-2 text-sm font-medium text-white transition-colors duration-150 hover:bg-[#BE185D] active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E11D74] dark:bg-[#F43F8E] dark:text-zinc-950 dark:hover:bg-[#E11D74] dark:hover:text-white"
          >
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Novo Produto</span>
          </button>
        </div>
      </div>

      {/* Navegação mobile compacta para filtros de disponibilidade */}
      <nav
        aria-label="Filtros rápidos no celular"
        className="flex items-center gap-4 overflow-x-auto border-t border-zinc-100 px-4 py-2 md:hidden dark:border-zinc-900"
      >
        {LINKS_NAVEGACAO.map((link) => {
          const ativo = filtroDisponibilidade === link.id;
          return (
            <button
              key={link.id}
              type="button"
              onClick={() => onChangeFiltroDisponibilidade(link.id)}
              className={`text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                ativo
                  ? 'text-[#E11D74] underline decoration-2 underline-offset-4 dark:text-[#F43F8E]'
                  : 'text-zinc-600 dark:text-zinc-400'
              }`}
            >
              {link.rotulo}
            </button>
          );
        })}
      </nav>
    </header>
  );
}

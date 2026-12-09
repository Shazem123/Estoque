import { useEffect, useMemo, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { CategoriesPanel } from './components/CategoriesPanel';
import { DeleteConfirmModal } from './components/DeleteConfirmModal';
import { Header } from './components/Header';
import { InventoryFilters } from './components/InventoryFilters';
import { InventoryTable } from './components/InventoryTable';
import { KpiStrip } from './components/KpiStrip';
import { ProductFormModal } from './components/ProductFormModal';
import {
  adicionarCategoria,
  ajustarQuantidadeProduto,
  atualizarProduto,
  carregarCategorias,
  carregarProdutos,
  carregarTema,
  criarProduto,
  removerCategoria,
  removerProduto,
  renomearCategoria,
  salvarTema,
} from './services/inventoryService';
import {
  AbaApp,
  CategoriaProduto,
  FiltroDisponibilidade,
  Produto,
  ProdutoInput,
  TemaApp,
} from './types/inventory';

/**
 * Componente principal do Gerenciador de Estoque Wepink.
 *
 * COMO FUNCIONA O FLUXO DE DADOS AQUI:
 * 1. Ao abrir, carregamos os produtos, categorias e tema salvos localmente (`inventoryService`).
 * 2. Toda alteração (+ / -, cadastrar, editar, excluir, gerenciar categorias) passa
 *    pelas funções do `inventoryService`, que validam as regras e gravam no localStorage.
 * 3. O estado do React recebe as listas atualizadas e recalcula KPIs e filtros
 *    automaticamente via `useMemo`.
 */
export default function App() {
  const [produtos, setProdutos] = useState<Produto[]>(() => carregarProdutos());
  const [categorias, setCategorias] = useState<CategoriaProduto[]>(() =>
    carregarCategorias(produtos)
  );
  const [tema, setTema] = useState<TemaApp>(() => carregarTema());

  const [abaAtiva, setAbaAtiva] = useState<AbaApp>('estoque');
  const [termoBusca, setTermoBusca] = useState('');
  const [categoriaSelecionada, setCategoriaSelecionada] = useState<
    CategoriaProduto | 'Todas'
  >('Todas');
  const [filtroDisponibilidade, setFiltroDisponibilidade] =
    useState<FiltroDisponibilidade>('todos');

  const [modalAberto, setModalAberto] = useState(false);
  const [produtoEmEdicao, setProdutoEmEdicao] = useState<Produto | null>(null);
  const [produtoParaExcluir, setProdutoParaExcluir] = useState<Produto | null>(null);
  const [avisoTemporario, setAvisoTemporario] = useState<string | null>(null);

  // Sincroniza a classe `.dark` no <html> para ativar o tema escuro do Tailwind v4
  useEffect(() => {
    const raiz = document.documentElement;
    if (tema === 'dark') {
      raiz.classList.add('dark');
    } else {
      raiz.classList.remove('dark');
    }
    salvarTema(tema);
  }, [tema]);

  // Limpa notificações discretas após 3 segundos
  useEffect(() => {
    if (!avisoTemporario) return;
    const timer = window.setTimeout(() => setAvisoTemporario(null), 3000);
    return () => window.clearTimeout(timer);
  }, [avisoTemporario]);

  // KPIs derivados diretamente da lista de produtos (fonte única de verdade)
  const kpis = useMemo(() => {
    let unidadesTotais = 0;
    let produtosEmFalta = 0;
    const contagemPorCategoria: Record<string, number> = {};
    const unidadesPorCategoria: Record<string, number> = {};

    for (const item of produtos) {
      unidadesTotais += item.quantidade;
      if (item.quantidade === 0) {
        produtosEmFalta += 1;
      }
      contagemPorCategoria[item.categoria] =
        (contagemPorCategoria[item.categoria] ?? 0) + 1;
      unidadesPorCategoria[item.categoria] =
        (unidadesPorCategoria[item.categoria] ?? 0) + item.quantidade;
    }

    return {
      totalProdutos: produtos.length,
      unidadesTotais,
      produtosEmFalta,
      contagemPorCategoria,
      unidadesPorCategoria,
    };
  }, [produtos]);

  // Lista filtrada por pesquisa, categoria e disponibilidade
  const produtosFiltrados = useMemo(() => {
    const buscaNormalizada = termoBusca.trim().toLowerCase();

    return produtos.filter((produto) => {
      if (
        categoriaSelecionada !== 'Todas' &&
        produto.categoria !== categoriaSelecionada
      ) {
        return false;
      }

      if (filtroDisponibilidade === 'disponiveis' && produto.quantidade === 0) {
        return false;
      }
      if (
        filtroDisponibilidade === 'baixo' &&
        (produto.quantidade === 0 || produto.quantidade > produto.estoqueMinimo)
      ) {
        return false;
      }
      if (filtroDisponibilidade === 'falta' && produto.quantidade !== 0) {
        return false;
      }

      if (buscaNormalizada !== '') {
        const nomeMatch = produto.nome.toLowerCase().includes(buscaNormalizada);
        const categoriaMatch = produto.categoria
          .toLowerCase()
          .includes(buscaNormalizada);
        if (!nomeMatch && !categoriaMatch) return false;
      }

      return true;
    });
  }, [produtos, termoBusca, categoriaSelecionada, filtroDisponibilidade]);

  const alternarTema = () => {
    setTema((atual) => (atual === 'light' ? 'dark' : 'light'));
  };

  const abrirModalNovo = () => {
    setProdutoEmEdicao(null);
    setModalAberto(true);
  };

  const abrirModalEditar = (produto: Produto) => {
    setProdutoEmEdicao(produto);
    setModalAberto(true);
  };

  const fecharModal = () => {
    setModalAberto(false);
    setProdutoEmEdicao(null);
  };

  const aoSalvarProduto = (dados: ProdutoInput) => {
    if (produtoEmEdicao) {
      setProdutos((atual) => atualizarProduto(atual, produtoEmEdicao.id, dados));
      setAvisoTemporario(`"${dados.nome}" atualizado.`);
    } else {
      setProdutos((atual) => criarProduto(atual, dados));
      setAvisoTemporario(`"${dados.nome}" adicionado ao estoque.`);
    }
    fecharModal();
  };

  const aoAjustarEstoque = (id: string, delta: number) => {
    setProdutos((atual) => ajustarQuantidadeProduto(atual, id, delta));
  };

  const confirmarExclusao = () => {
    if (!produtoParaExcluir) return;
    const nomeRemovido = produtoParaExcluir.nome;
    setProdutos((atual) => removerProduto(atual, produtoParaExcluir.id));
    setProdutoParaExcluir(null);
    setAvisoTemporario(`"${nomeRemovido}" removido do estoque.`);
  };

  const aoAdicionarCategoria = (nome: string): string | null => {
    const resultado = adicionarCategoria(categorias, nome);
    if (!resultado.ok) return resultado.erro;

    setCategorias(resultado.categorias);
    setAvisoTemporario(`Categoria "${resultado.nomeFinal}" adicionada.`);
    return null;
  };

  const aoRenomearCategoria = (
    nomeAntigo: string,
    nomeNovo: string
  ): string | null => {
    const resultado = renomearCategoria(
      categorias,
      produtos,
      nomeAntigo,
      nomeNovo
    );
    if (!resultado.ok) return resultado.erro;

    setCategorias(resultado.categorias);
    setProdutos(resultado.produtos);
    if (categoriaSelecionada === nomeAntigo) {
      setCategoriaSelecionada(resultado.nomeFinal);
    }
    setAvisoTemporario(
      `Categoria "${nomeAntigo}" renomeada para "${resultado.nomeFinal}".`
    );
    return null;
  };

  const aoRemoverCategoria = (nome: string): string | null => {
    const resultado = removerCategoria(categorias, produtos, nome);
    if (!resultado.ok) return resultado.erro;

    setCategorias(resultado.categorias);
    if (categoriaSelecionada === nome) {
      setCategoriaSelecionada('Todas');
    }
    setAvisoTemporario(`Categoria "${nome}" removida.`);
    return null;
  };

  const aoVerProdutosCategoria = (categoria: CategoriaProduto) => {
    setTermoBusca('');
    setFiltroDisponibilidade('todos');
    setCategoriaSelecionada(categoria);
    setAbaAtiva('estoque');
  };

  const limparFiltros = () => {
    setTermoBusca('');
    setCategoriaSelecionada('Todas');
    setFiltroDisponibilidade('todos');
  };

  return (
    <div id="topo" className="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <Header
        abaAtiva={abaAtiva}
        onChangeAba={setAbaAtiva}
        filtroDisponibilidade={filtroDisponibilidade}
        onChangeFiltroDisponibilidade={setFiltroDisponibilidade}
        onAbrirNovoProduto={abrirModalNovo}
      />

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        {/* Cabeçalho da área de trabalho com alternador Claro/Escuro */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl dark:text-zinc-50">
              {abaAtiva === 'estoque'
                ? 'Controle de Estoque'
                : 'Categorias de Produtos'}
            </h1>
            <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
              {abaAtiva === 'estoque'
                ? 'Acompanhe quantidades, identifique itens em falta e atualize preços em Real (R$).'
                : 'Adicione novas categorias ou renomeie as existentes. Os produtos vinculados são atualizados automaticamente.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={alternarTema}
              aria-label={
                tema === 'light'
                  ? 'Ativar modo escuro'
                  : 'Ativar modo claro'
              }
              className="inline-flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 whitespace-nowrap shrink-0 cursor-pointer dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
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
        </div>

        {abaAtiva === 'estoque' ? (
          <>
            {/* Painel de KPIs */}
            <KpiStrip
              totalProdutos={kpis.totalProdutos}
              unidadesTotais={kpis.unidadesTotais}
              produtosEmFalta={kpis.produtosEmFalta}
              filtroAtual={filtroDisponibilidade}
              onSelecionarFiltro={setFiltroDisponibilidade}
            />

            {/* Quadro de produtos: busca, filtro por categoria e tabela */}
            <section aria-label="Lista de produtos" className="space-y-4">
              <InventoryFilters
                termoBusca={termoBusca}
                onChangeTermoBusca={setTermoBusca}
                categorias={categorias}
                categoriaSelecionada={categoriaSelecionada}
                onChangeCategoria={setCategoriaSelecionada}
                contagemPorCategoria={kpis.contagemPorCategoria}
                totalGeral={kpis.totalProdutos}
              />

              <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
                <span>
                  Exibindo{' '}
                  <strong className="font-mono font-semibold text-zinc-800 tabular-nums dark:text-zinc-200">
                    {produtosFiltrados.length}
                  </strong>{' '}
                  de{' '}
                  <strong className="font-mono font-semibold text-zinc-800 tabular-nums dark:text-zinc-200">
                    {kpis.totalProdutos}
                  </strong>{' '}
                  produtos
                </span>

                {(termoBusca !== '' ||
                  categoriaSelecionada !== 'Todas' ||
                  filtroDisponibilidade !== 'todos') && (
                  <button
                    type="button"
                    onClick={limparFiltros}
                    className="font-medium text-[#E11D74] hover:underline cursor-pointer dark:text-[#F43F8E]"
                  >
                    Limpar filtros ativos
                  </button>
                )}
              </div>

              <InventoryTable
                produtos={produtosFiltrados}
                totalSemFiltro={kpis.totalProdutos}
                onAjustarEstoque={aoAjustarEstoque}
                onEditarProduto={abrirModalEditar}
                onSolicitarExclusao={setProdutoParaExcluir}
                onLimparFiltros={limparFiltros}
                onAbrirNovoProduto={abrirModalNovo}
              />
            </section>
          </>
        ) : (
          <CategoriesPanel
            categorias={categorias}
            contagemPorCategoria={kpis.contagemPorCategoria}
            unidadesPorCategoria={kpis.unidadesPorCategoria}
            onAdicionarCategoria={aoAdicionarCategoria}
            onRenomearCategoria={aoRenomearCategoria}
            onRemoverCategoria={aoRemoverCategoria}
            onVerProdutosCategoria={aoVerProdutosCategoria}
          />
        )}
      </main>

      {/* Modais de ação */}
      <ProductFormModal
        aberto={modalAberto}
        produtoEmEdicao={produtoEmEdicao}
        categorias={categorias}
        onFechar={fecharModal}
        onSalvar={aoSalvarProduto}
      />

      <DeleteConfirmModal
        produto={produtoParaExcluir}
        onCancelar={() => setProdutoParaExcluir(null)}
        onConfirmar={confirmarExclusao}
      />

      {/* Aviso discreto de confirmação */}
      {avisoTemporario && (
        <div
          role="status"
          aria-live="polite"
          className="fixed right-4 bottom-4 z-50 rounded-lg border border-zinc-200 bg-zinc-900 px-4 py-2.5 text-xs font-medium text-white shadow-lg dark:border-zinc-700 dark:bg-zinc-100 dark:text-zinc-900"
        >
          {avisoTemporario}
        </div>
      )}
    </div>
  );
}

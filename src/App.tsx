import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { LogOut, Moon, Sun } from 'lucide-react';
import { AuthGateScreen } from './components/AuthGateScreen';
import { CategoriesPanel } from './components/CategoriesPanel';
import { DeleteConfirmModal } from './components/DeleteConfirmModal';
import { Header } from './components/Header';
import { InventoryFilters } from './components/InventoryFilters';
import { InventoryTable } from './components/InventoryTable';
import { KpiStrip } from './components/KpiStrip';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ProductFormModal } from './components/ProductFormModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { TeamPanel } from './components/TeamPanel';
import { auth, googleProvider } from './firebase';
import {
  aceitarConviteEquipe,
  adicionarCategoriaCloud,
  adicionarCategoriasPadraoCloud,
  ajustarQuantidadeCloud,
  alterarPapelMembroCloud,
  assinarCategoriasCloud,
  assinarEquipeAdmin,
  assinarProdutosCloud,
  atualizarCategoriaCloud,
  atualizarProdutoCloud,
  cancelarConviteCloud,
  convidarMembroCloud,
  criarProdutoCloud,
  removerCategoriaCloud,
  removerMembroCloud,
  removerProdutoCloud,
  verificarOuAtivarAcesso,
} from './services/cloudInventoryService';
import { carregarTema, salvarTema } from './services/inventoryService';
import {
  AbaApp,
  CategoriaItem,
  CategoriaProduto,
  ConviteEquipe,
  FiltroDisponibilidade,
  MembroEquipe,
  PapelMembro,
  Produto,
  ProdutoInput,
  TemaApp,
} from './types/inventory';

function extrairMensagemErro(error: unknown, fallback: string): string {
  if (!(error instanceof Error)) return fallback;
  const msg = error.message;
  if (msg.includes('auth/popup-closed-by-user')) {
    return 'A janela de login do Google foi fechada antes de concluir.';
  }
  if (msg.includes('auth/unauthorized-domain')) {
    return 'Este domínio ainda não foi autorizado no Firebase Authentication. Adicione o endereço da Vercel em Domínios autorizados no Console do Firebase.';
  }
  if (msg.toLowerCase().includes('quota')) {
    return 'Limite diário gratuito do banco de dados atingido. Tente novamente amanhã.';
  }
  return fallback;
}

export default function App() {
  const [tema, setTema] = useState<TemaApp>(() => carregarTema());

  // Estado de autenticação e autorização na equipe
  const [authReady, setAuthReady] = useState(false);
  const [usuario, setUsuario] = useState<User | null>(null);
  const [statusAcesso, setStatusAcesso] = useState<
    'loading' | 'authorized' | 'invited' | 'pending'
  >('loading');
  const [papel, setPapel] = useState<PapelMembro>('editor');
  const [convitePendente, setConvitePendente] = useState<ConviteEquipe | null>(
    null
  );
  const [erroAuth, setErroAuth] = useState<string | null>(null);
  const [authOcupado, setAuthOcupado] = useState(false);

  // Dados sincronizados em tempo real pelo Firestore
  const [produtos, setProdutos] = useState<Produto[]>([]);
  const [categoriasItens, setCategoriasItens] = useState<CategoriaItem[]>([]);
  const [carregandoDados, setCarregandoDados] = useState(true);
  const [membrosEquipe, setMembrosEquipe] = useState<MembroEquipe[]>([]);
  const [convitesEquipe, setConvitesEquipe] = useState<ConviteEquipe[]>([]);
  const [erroSincronizacao, setErroSincronizacao] = useState<string | null>(
    null
  );

  // Estado da interface
  const [abaAtiva, setAbaAtiva] = useState<AbaApp>('estoque');
  const [termoBusca, setTermoBusca] = useState('');
  const [categoriaSelecionada, setCategoriaSelecionada] = useState<
    CategoriaProduto | 'Todas'
  >('Todas');
  const [filtroDisponibilidade, setFiltroDisponibilidade] =
    useState<FiltroDisponibilidade>('todos');

  const [modalAberto, setModalAberto] = useState(false);
  const [produtoEmEdicao, setProdutoEmEdicao] = useState<Produto | null>(null);
  const [produtoParaExcluir, setProdutoParaExcluir] = useState<Produto | null>(
    null
  );
  const [avisoTemporario, setAvisoTemporario] = useState<string | null>(null);

  // Sincroniza tema claro/escuro
  useEffect(() => {
    const raiz = document.documentElement;
    if (tema === 'dark') {
      raiz.classList.add('dark');
    } else {
      raiz.classList.remove('dark');
    }
    salvarTema(tema);
  }, [tema]);

  useEffect(() => {
    if (!avisoTemporario) return;
    const timer = window.setTimeout(() => setAvisoTemporario(null), 3200);
    return () => window.clearTimeout(timer);
  }, [avisoTemporario]);

  // Verifica status de acesso do usuário autenticado
  const checarAcesso = useCallback(async (user: User) => {
    setStatusAcesso('loading');
    setErroAuth(null);
    try {
      const resultado = await verificarOuAtivarAcesso(user);
      if (resultado.status === 'authorized') {
        setPapel(resultado.role);
        setConvitePendente(null);
        setStatusAcesso('authorized');
      } else if (resultado.status === 'invited') {
        setConvitePendente(resultado.invite);
        setStatusAcesso('invited');
      } else {
        setConvitePendente(null);
        setStatusAcesso('pending');
      }
    } catch (error) {
      setErroAuth(
        extrairMensagemErro(
          error,
          'Não foi possível verificar suas permissões de acesso na nuvem.'
        )
      );
      setStatusAcesso('pending');
    }
  }, []);

  // Observa estado da sessão Firebase Auth
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setUsuario(user);
      setAuthReady(true);
      if (user) {
        void checarAcesso(user);
      } else {
        setStatusAcesso('loading');
        setProdutos([]);
        setCategoriasItens([]);
        setMembrosEquipe([]);
        setConvitesEquipe([]);
        setConvitePendente(null);
        setAbaAtiva('estoque');
      }
    });
    return unsubscribe;
  }, [checarAcesso]);

  // Assina produtos e categorias em tempo real apenas quando autenticado e autorizado
  const uid = usuario?.uid ?? null;
  const autorizado = authReady && Boolean(uid) && statusAcesso === 'authorized';
  const ehAdmin = autorizado && papel === 'admin';

  useEffect(() => {
    if (!autorizado) return;
    setCarregandoDados(true);
    setErroSincronizacao(null);

    let produtosProntos = false;
    let categoriasProntas = false;
    const concluirSePronto = () => {
      if (produtosProntos && categoriasProntas) {
        setCarregandoDados(false);
      }
    };

    const unsubProdutos = assinarProdutosCloud(
      (lista) => {
        setProdutos(lista);
        produtosProntos = true;
        concluirSePronto();
      },
      (err) => {
        setErroSincronizacao(
          extrairMensagemErro(err, 'Erro ao sincronizar produtos na nuvem.')
        );
        setCarregandoDados(false);
      }
    );

    const unsubCategorias = assinarCategoriasCloud(
      (lista) => {
        setCategoriasItens(lista);
        categoriasProntas = true;
        concluirSePronto();
      },
      (err) => {
        setErroSincronizacao(
          extrairMensagemErro(err, 'Erro ao sincronizar categorias na nuvem.')
        );
        setCarregandoDados(false);
      }
    );

    return () => {
      unsubProdutos();
      unsubCategorias();
    };
  }, [autorizado]);

  // Assina membros e convites apenas para administradores
  useEffect(() => {
    if (!ehAdmin) {
      setMembrosEquipe([]);
      setConvitesEquipe([]);
      if (abaAtiva === 'equipe') {
        setAbaAtiva('estoque');
      }
      return;
    }

    const unsubEquipe = assinarEquipeAdmin(
      ({ membros, convites }) => {
        setMembrosEquipe(membros);
        setConvitesEquipe(convites);
      },
      (err) => {
        setErroSincronizacao(
          extrairMensagemErro(err, 'Erro ao carregar a lista da equipe.')
        );
      }
    );

    return unsubEquipe;
  }, [ehAdmin, abaAtiva]);

  // Lista combinada de nomes de categorias para filtros e formulário
  const nomesCategorias = useMemo(() => {
    const conjunto = new Set<string>(categoriasItens.map((c) => c.name));
    for (const prod of produtos) {
      if (prod.categoria) conjunto.add(prod.categoria);
    }
    return Array.from(conjunto).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [categoriasItens, produtos]);

  // KPIs derivados diretamente dos produtos sincronizados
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

  // Lista filtrada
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

  const aoEntrarGoogle = async () => {
    setAuthOcupado(true);
    setErroAuth(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      setErroAuth(
        extrairMensagemErro(
          error,
          'Não foi possível entrar com o Google. Tente novamente.'
        )
      );
    } finally {
      setAuthOcupado(false);
    }
  };

  const aoAceitarConvite = async () => {
    if (!usuario || !convitePendente) return;
    setAuthOcupado(true);
    setErroAuth(null);
    try {
      const novoPapel = await aceitarConviteEquipe(usuario, convitePendente);
      setPapel(novoPapel);
      setConvitePendente(null);
      setStatusAcesso('authorized');
      setAvisoTemporario('Bem-vindo ao estoque compartilhado!');
    } catch (error) {
      setErroAuth(
        extrairMensagemErro(
          error,
          'Não foi possível ativar seu convite. Peça ao administrador para verificar.'
        )
      );
    } finally {
      setAuthOcupado(false);
    }
  };

  const aoSair = async () => {
    setErroAuth(null);
    await signOut(auth);
  };

  // Tela de entrada / convite / acesso pendente
  if (!authReady || (usuario && statusAcesso === 'loading')) {
    return (
      <AuthGateScreen
        modo="loading"
        tema={tema}
        onAlternarTema={alternarTema}
        onEntrarGoogle={aoEntrarGoogle}
        onAceitarConvite={aoAceitarConvite}
        onRecarregarAcesso={() => usuario && void checarAcesso(usuario)}
        onSair={aoSair}
      />
    );
  }

  if (!usuario) {
    return (
      <AuthGateScreen
        modo="login"
        ocupado={authOcupado}
        erro={erroAuth}
        tema={tema}
        onAlternarTema={alternarTema}
        onEntrarGoogle={aoEntrarGoogle}
        onAceitarConvite={aoAceitarConvite}
        onRecarregarAcesso={() => {}}
        onSair={aoSair}
      />
    );
  }

  if (statusAcesso === 'invited') {
    return (
      <AuthGateScreen
        modo="invited"
        emailUsuario={usuario.email}
        convite={convitePendente}
        ocupado={authOcupado}
        erro={erroAuth}
        tema={tema}
        onAlternarTema={alternarTema}
        onEntrarGoogle={aoEntrarGoogle}
        onAceitarConvite={aoAceitarConvite}
        onRecarregarAcesso={() => void checarAcesso(usuario)}
        onSair={aoSair}
      />
    );
  }

  if (statusAcesso !== 'authorized') {
    return (
      <AuthGateScreen
        modo="pending"
        emailUsuario={usuario.email}
        ocupado={authOcupado}
        erro={erroAuth}
        tema={tema}
        onAlternarTema={alternarTema}
        onEntrarGoogle={aoEntrarGoogle}
        onAceitarConvite={aoAceitarConvite}
        onRecarregarAcesso={() => void checarAcesso(usuario)}
        onSair={aoSair}
      />
    );
  }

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

  const aoSalvarProduto = async (dados: ProdutoInput) => {
    if (!uid) return;
    try {
      // Se a categoria ainda não existir no Firestore (ex.: primeiro produto criado do zero), registra automaticamente
      const jaExisteCategoria = categoriasItens.some(
        (c) => c.name.toLowerCase() === dados.categoria.toLowerCase()
      );
      if (!jaExisteCategoria) {
        await adicionarCategoriaCloud(categoriasItens, dados.categoria, uid);
      }

      if (produtoEmEdicao) {
        await atualizarProdutoCloud(produtoEmEdicao.id, dados, uid);
        setAvisoTemporario(`"${dados.nome}" atualizado na nuvem.`);
      } else {
        await criarProdutoCloud(dados, uid);
        setAvisoTemporario(`"${dados.nome}" adicionado ao estoque.`);
      }
      fecharModal();
    } catch (error) {
      setErroSincronizacao(
        extrairMensagemErro(error, 'Não foi possível salvar o produto.')
      );
    }
  };

  const aoAjustarEstoque = async (id: string, delta: number) => {
    if (!uid) return;
    const alvo = produtos.find((p) => p.id === id);
    if (!alvo) return;
    try {
      await ajustarQuantidadeCloud(alvo, delta, uid);
    } catch (error) {
      setErroSincronizacao(
        extrairMensagemErro(error, 'Não foi possível atualizar a quantidade.')
      );
    }
  };

  const confirmarExclusao = async () => {
    if (!produtoParaExcluir) return;
    const { id, nome } = produtoParaExcluir;
    setProdutoParaExcluir(null);
    try {
      await removerProdutoCloud(id);
      setAvisoTemporario(`"${nome}" removido do estoque.`);
    } catch (error) {
      setErroSincronizacao(
        extrairMensagemErro(error, 'Não foi possível remover o produto.')
      );
    }
  };

  const aoAdicionarCategoria = async (
    nome: string,
    precoPadraoCentavos: number | null
  ): Promise<string | null> => {
    if (!uid) return 'Sessão expirada.';
    try {
      const resultado = await adicionarCategoriaCloud(
        categoriasItens,
        nome,
        uid,
        precoPadraoCentavos
      );
      if (!resultado.ok) return resultado.erro;
      setAvisoTemporario(`Categoria "${resultado.nomeFinal}" adicionada.`);
      return null;
    } catch (error) {
      return extrairMensagemErro(error, 'Não foi possível adicionar categoria.');
    }
  };

  const aoAdicionarCategoriasPadrao = async () => {
    if (!uid) return;
    try {
      const adicionadas = await adicionarCategoriasPadraoCloud(
        categoriasItens,
        uid
      );
      if (adicionadas > 0) {
        setAvisoTemporario(
          `${adicionadas} categorias padrão da Wepink adicionadas.`
        );
      }
    } catch (error) {
      setErroSincronizacao(
        extrairMensagemErro(
          error,
          'Não foi possível adicionar as categorias padrão.'
        )
      );
    }
  };

  const aoAtualizarCategoria = async (
    categoriaAtual: CategoriaItem,
    nomeNovo: string,
    precoPadraoCentavos: number | null,
    aplicarAosProdutos: boolean
  ): Promise<string | null> => {
    if (!uid) return 'Sessão expirada.';
    try {
      const resultado = await atualizarCategoriaCloud(
        categoriasItens,
        produtos,
        categoriaAtual,
        nomeNovo,
        precoPadraoCentavos,
        aplicarAosProdutos,
        uid
      );
      if (!resultado.ok) return resultado.erro;
      if (categoriaSelecionada === categoriaAtual.name) {
        setCategoriaSelecionada(resultado.nomeFinal);
      }
      if (aplicarAosProdutos && resultado.produtosAtualizados > 0) {
        setAvisoTemporario(
          `Categoria "${resultado.nomeFinal}" salva e preço aplicado em ${resultado.produtosAtualizados} ${
            resultado.produtosAtualizados === 1 ? 'produto' : 'produtos'
          }.`
        );
      } else {
        setAvisoTemporario(`Categoria "${resultado.nomeFinal}" atualizada.`);
      }
      return null;
    } catch (error) {
      return extrairMensagemErro(error, 'Não foi possível atualizar categoria.');
    }
  };

  const aoRemoverCategoria = async (
    categoryId: string,
    nome: string
  ): Promise<string | null> => {
    try {
      const resultado = await removerCategoriaCloud(produtos, categoryId, nome);
      if (!resultado.ok) return resultado.erro;
      if (categoriaSelecionada === nome) {
        setCategoriaSelecionada('Todas');
      }
      setAvisoTemporario(`Categoria "${nome}" removida.`);
      return null;
    } catch (error) {
      return extrairMensagemErro(error, 'Não foi possível remover categoria.');
    }
  };

  const aoVerProdutosCategoria = (categoria: CategoriaProduto) => {
    setTermoBusca('');
    setFiltroDisponibilidade('todos');
    setCategoriaSelecionada(categoria);
    setAbaAtiva('estoque');
  };

  const aoConvidarMembro = async (
    email: string,
    role: PapelMembro
  ): Promise<string | null> => {
    if (!uid) return 'Sessão expirada.';
    try {
      const res = await convidarMembroCloud(
        email,
        role,
        uid,
        membrosEquipe,
        convitesEquipe
      );
      if (!res.ok) return res.erro;
      setAvisoTemporario(`Convite enviado para ${res.email}.`);
      return null;
    } catch (error) {
      return extrairMensagemErro(error, 'Não foi possível criar o convite.');
    }
  };

  const aoAlterarPapelMembro = async (
    userId: string,
    novoPapel: PapelMembro
  ) => {
    try {
      await alterarPapelMembroCloud(userId, novoPapel);
      setAvisoTemporario('Permissão do membro atualizada.');
    } catch (error) {
      setErroSincronizacao(
        extrairMensagemErro(error, 'Não foi possível alterar o papel.')
      );
    }
  };

  const aoRemoverMembro = async (userId: string, nome: string) => {
    try {
      await removerMembroCloud(userId);
      setAvisoTemporario(`Acesso de "${nome}" revogado.`);
    } catch (error) {
      setErroSincronizacao(
        extrairMensagemErro(error, 'Não foi possível remover o membro.')
      );
    }
  };

  const aoCancelarConvite = async (inviteId: string, email: string) => {
    try {
      await cancelarConviteCloud(inviteId);
      setAvisoTemporario(`Convite de ${email} cancelado.`);
    } catch (error) {
      setErroSincronizacao(
        extrairMensagemErro(error, 'Não foi possível cancelar o convite.')
      );
    }
  };

  const limparFiltros = () => {
    setTermoBusca('');
    setCategoriaSelecionada('Todas');
    setFiltroDisponibilidade('todos');
  };

  const tituloPagina =
    abaAtiva === 'estoque'
      ? 'Controle de Estoque'
      : abaAtiva === 'categorias'
        ? 'Categorias de Produtos'
        : 'Equipe e Acessos';

  const subtituloPagina =
    abaAtiva === 'estoque'
      ? 'Sincronizado na nuvem em tempo real para toda a equipe.'
      : abaAtiva === 'categorias'
        ? 'Crie categorias, defina um preço padrão em Real e mantenha os produtos sincronizados.'
        : 'Gerencie quais contas Google podem visualizar e editar este estoque.';

  return (
    <div
      id="topo"
      className="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100"
    >
      <Header
        abaAtiva={abaAtiva}
        ehAdmin={ehAdmin}
        onChangeAba={setAbaAtiva}
        filtroDisponibilidade={filtroDisponibilidade}
        onChangeFiltroDisponibilidade={setFiltroDisponibilidade}
        onAbrirNovoProduto={abrirModalNovo}
      />

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        {/* Cabeçalho da área de trabalho */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl dark:text-zinc-50">
              {tituloPagina}
            </h1>
            <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
              {subtituloPagina}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <PWAInstallButton
              onInstalado={() =>
                setAvisoTemporario('Aplicativo instalado na tela inicial.')
              }
            />

            <button
              type="button"
              onClick={alternarTema}
              aria-label={
                tema === 'light' ? 'Ativar modo escuro' : 'Ativar modo claro'
              }
              className="inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E11D74] dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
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

            <button
              type="button"
              onClick={aoSair}
              title={usuario.email ?? 'Sair da conta'}
              className="inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-xs font-medium text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E11D74] dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sair</span>
            </button>
          </div>
        </div>

        {erroSincronizacao && (
          <div
            role="alert"
            className="flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300"
          >
            <span>{erroSincronizacao}</span>
            <button
              type="button"
              onClick={() => setErroSincronizacao(null)}
              className="underline cursor-pointer shrink-0"
            >
              Fechar
            </button>
          </div>
        )}

        {abaAtiva === 'estoque' && (
          <>
            <KpiStrip
              totalProdutos={kpis.totalProdutos}
              unidadesTotais={kpis.unidadesTotais}
              produtosEmFalta={kpis.produtosEmFalta}
              filtroAtual={filtroDisponibilidade}
              onSelecionarFiltro={setFiltroDisponibilidade}
            />

            {carregandoDados ? (
              <div className="space-y-3 rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
                <div className="h-9 w-full max-w-sm animate-pulse rounded-lg bg-zinc-100 dark:bg-zinc-800" />
                <div className="h-12 w-full animate-pulse rounded-lg bg-zinc-100 dark:bg-zinc-800" />
                <div className="h-12 w-full animate-pulse rounded-lg bg-zinc-100 dark:bg-zinc-800" />
                <div className="h-12 w-full animate-pulse rounded-lg bg-zinc-100 dark:bg-zinc-800" />
              </div>
            ) : (
              <section aria-label="Lista de produtos" className="space-y-4">
                <InventoryFilters
                  termoBusca={termoBusca}
                  onChangeTermoBusca={setTermoBusca}
                  categorias={nomesCategorias}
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
                  onAjustarEstoque={(id, delta) => void aoAjustarEstoque(id, delta)}
                  onEditarProduto={abrirModalEditar}
                  onSolicitarExclusao={setProdutoParaExcluir}
                  onLimparFiltros={limparFiltros}
                  onAbrirNovoProduto={abrirModalNovo}
                />
              </section>
            )}
          </>
        )}

        {abaAtiva === 'categorias' && (
          <CategoriesPanel
            categorias={categoriasItens}
            contagemPorCategoria={kpis.contagemPorCategoria}
            unidadesPorCategoria={kpis.unidadesPorCategoria}
            onAdicionarCategoria={aoAdicionarCategoria}
            onAdicionarCategoriasPadrao={aoAdicionarCategoriasPadrao}
            onAtualizarCategoria={aoAtualizarCategoria}
            onRemoverCategoria={aoRemoverCategoria}
            onVerProdutosCategoria={aoVerProdutosCategoria}
          />
        )}

        {abaAtiva === 'equipe' && ehAdmin && uid && (
          <TeamPanel
            uidAtual={uid}
            membros={membrosEquipe}
            convites={convitesEquipe}
            onConvidar={aoConvidarMembro}
            onAlterarPapel={aoAlterarPapelMembro}
            onRemoverMembro={aoRemoverMembro}
            onCancelarConvite={aoCancelarConvite}
          />
        )}
      </main>

      {/* Modais */}
      <ProductFormModal
        aberto={modalAberto}
        produtoEmEdicao={produtoEmEdicao}
        categorias={nomesCategorias}
        categoriasItens={categoriasItens}
        onFechar={fecharModal}
        onSalvar={(dados) => void aoSalvarProduto(dados)}
      />

      <DeleteConfirmModal
        produto={produtoParaExcluir}
        onCancelar={() => setProdutoParaExcluir(null)}
        onConfirmar={() => void confirmarExclusao()}
      />

      <OfflineIndicator />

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

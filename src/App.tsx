import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { ClipboardList, ListChecks, LogOut, MessageSquareText, Moon, Sun } from 'lucide-react';
import { AuthGateScreen } from './components/AuthGateScreen';
import { BulkCatalogSyncModal } from './components/BulkCatalogSyncModal';
import { CategoriesPanel } from './components/CategoriesPanel';
import { Header } from './components/Header';
import { HistoryPanel } from './components/HistoryPanel';
import { InventoryFilters } from './components/InventoryFilters';
import { InventoryTable } from './components/InventoryTable';
import { KpiStrip } from './components/KpiStrip';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PendingChangesBar } from './components/PendingChangesBar';
import { PendingChangesModal } from './components/PendingChangesModal';
import { ProductFormModal } from './components/ProductFormModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { StockListExportPanel } from './components/StockListExportPanel';
import { TeamPanel } from './components/TeamPanel';
import { auth, googleProvider } from './firebase';
import {
  aceitarConviteEquipe,
  adicionarCategoriaCloud,
  adicionarCategoriasPadraoCloud,
  alterarPapelMembroCloud,
  aplicarPlanoSincronizacaoCloud,
  assinarCategoriasCloud,
  assinarEquipeAdmin,
  assinarLancamentosFinanceirosCloud,
  assinarMovimentacoesCloud,
  assinarProdutosCloud,
  atualizarCategoriaCloud,
  cancelarConviteCloud,
  carregarItensLancamentoCloud,
  confirmarAlteracoesPendentesCloud,
  convidarMembroCloud,
  criarProdutoCloud,
  fecharVendaPedidoCloud,
  obterNomeExibicaoUsuario,
  removerCategoriaCloud,
  removerMembroCloud,
  verificarOuAtivarAcesso,
} from './services/cloudInventoryService';
import { carregarTema, salvarTema } from './services/inventoryService';
import {
  AbaApp,
  AlteracaoPendente,
  CategoriaItem,
  CategoriaProduto,
  ConviteEquipe,
  FecharVendaPedidoInput,
  FiltroDisponibilidade,
  LancamentoFinanceiro,
  MembroEquipe,
  MovimentacaoEstoque,
  PapelMembro,
  Produto,
  ProdutoInput,
  SubAbaLista,
  TemaApp,
} from './types/inventory';
import { formatarReal } from './utils/currency';
import { PlanoSincronizacaoCatalogo } from './utils/bulkCatalogSync';
import {
  calcularResumoPendencias,
  produtoParaInput,
  temDiferencaProduto,
} from './utils/inventoryChanges';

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

const LIMITE_INICIAL_HISTORICO = 250;
const LIMITE_INICIAL_FINANCEIRO = 150;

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

  // Histórico de movimentações (assinado sob demanda quando a aba Histórico está ativa)
  const [movimentacoes, setMovimentacoes] = useState<MovimentacaoEstoque[]>([]);
  const [carregandoHistorico, setCarregandoHistorico] = useState(false);
  const [temMaisHistorico, setTemMaisHistorico] = useState(false);
  const [limiteHistorico, setLimiteHistorico] = useState(
    LIMITE_INICIAL_HISTORICO
  );

  // Lançamentos financeiros de vendas fechadas (assinado sob demanda em Vendas lançadas)
  const [lancamentosFinanceiros, setLancamentosFinanceiros] = useState<
    LancamentoFinanceiro[]
  >([]);
  const [carregandoFinanceiro, setCarregandoFinanceiro] = useState(false);
  const [temMaisFinanceiro, setTemMaisFinanceiro] = useState(false);
  const [limiteFinanceiro, setLimiteFinanceiro] = useState(
    LIMITE_INICIAL_FINANCEIRO
  );

  // Estado de alterações pendentes antes de confirmar e salvar
  const [pendencias, setPendencias] = useState<
    Record<string, AlteracaoPendente>
  >({});
  const [modalRevisaoAberto, setModalRevisaoAberto] = useState(false);
  const [salvandoPendencias, setSalvandoPendencias] = useState(false);
  const [erroSalvamentoPendencias, setErroSalvamentoPendencias] = useState<
    string | null
  >(null);

  // Estado da interface
  const [abaAtiva, setAbaAtiva] = useState<AbaApp>('estoque');
  const [subAbaLista, setSubAbaLista] = useState<SubAbaLista>('pedido');
  const [termoBusca, setTermoBusca] = useState('');
  const [categoriaSelecionada, setCategoriaSelecionada] = useState<
    CategoriaProduto | 'Todas'
  >('Todas');
  const [filtroDisponibilidade, setFiltroDisponibilidade] =
    useState<FiltroDisponibilidade>('todos');

  const [modalAberto, setModalAberto] = useState(false);
  const [modalLoteAberto, setModalLoteAberto] = useState(false);
  const [produtoEmEdicao, setProdutoEmEdicao] = useState<Produto | null>(null);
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
        setMovimentacoes([]);
        setLancamentosFinanceiros([]);
        setPendencias({});
        setModalRevisaoAberto(false);
        setConvitePendente(null);
        setAbaAtiva('estoque');
        setSubAbaLista('pedido');
      }
    });
    return unsubscribe;
  }, [checarAcesso]);

  // Assina produtos e categorias em tempo real apenas quando autenticado e autorizado
  const uid = usuario?.uid ?? null;
  const nomeAtor = useMemo(() => obterNomeExibicaoUsuario(usuario), [usuario]);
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

  // Assina histórico de movimentações apenas quando a aba Histórico está ativa (economia de cota)
  useEffect(() => {
    if (!autorizado || abaAtiva !== 'historico') return;

    setCarregandoHistorico(true);
    const unsubMovimentacoes = assinarMovimentacoesCloud(
      limiteHistorico,
      (lista, temMais) => {
        setMovimentacoes(lista);
        setTemMaisHistorico(temMais);
        setCarregandoHistorico(false);
      },
      (err) => {
        setErroSincronizacao(
          extrairMensagemErro(
            err,
            'Erro ao carregar o histórico de movimentações.'
          )
        );
        setCarregandoHistorico(false);
      }
    );

    return unsubMovimentacoes;
  }, [autorizado, abaAtiva, limiteHistorico]);

  // Assina lançamentos financeiros apenas quando a sub-aba Vendas lançadas está ativa
  useEffect(() => {
    if (!autorizado || abaAtiva !== 'lista' || subAbaLista !== 'vendas') return;

    setCarregandoFinanceiro(true);
    const unsubFinanceiro = assinarLancamentosFinanceirosCloud(
      limiteFinanceiro,
      (lista, temMais) => {
        setLancamentosFinanceiros(lista);
        setTemMaisFinanceiro(temMais);
        setCarregandoFinanceiro(false);
      },
      (err) => {
        setErroSincronizacao(
          extrairMensagemErro(
            err,
            'Erro ao carregar os lançamentos financeiros de vendas.'
          )
        );
        setCarregandoFinanceiro(false);
      }
    );

    return unsubFinanceiro;
  }, [autorizado, abaAtiva, subAbaLista, limiteFinanceiro]);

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

  // Mapa rápido dos produtos salvos na nuvem
  const mapaProdutosCloud = useMemo(
    () => new Map(produtos.map((p) => [p.id, p])),
    [produtos]
  );

  // Remove automaticamente pendências cujos produtos já não existem na nuvem
  useEffect(() => {
    setPendencias((atual) => {
      const chaves = Object.keys(atual);
      if (chaves.length === 0) return atual;

      let alterou = false;
      const proximo: Record<string, AlteracaoPendente> = {};
      for (const id of chaves) {
        if (mapaProdutosCloud.has(id)) {
          proximo[id] = atual[id];
        } else {
          alterou = true;
        }
      }
      return alterou ? proximo : atual;
    });
  }, [mapaProdutosCloud]);

  // Resumo consolidado das alterações pendentes
  const resumoPendencias = useMemo(
    () => calcularResumoPendencias(pendencias, mapaProdutosCloud),
    [pendencias, mapaProdutosCloud]
  );

  // Avisa antes de sair/recarregar a página se houver alterações pendentes não salvas
  useEffect(() => {
    if (resumoPendencias.totalItens === 0) return;

    const aoSairPagina = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };

    window.addEventListener('beforeunload', aoSairPagina);
    return () => window.removeEventListener('beforeunload', aoSairPagina);
  }, [resumoPendencias.totalItens]);

  // Produtos projetados com as edições e ajustes pendentes refletidos na visualização
  const produtosProjetados = useMemo<Produto[]>(() => {
    return produtos.map((prod) => {
      const pend = pendencias[prod.id];
      if (!pend || pend.tipo === 'delete') return prod;
      return {
        ...prod,
        nome: pend.novo.nome,
        categoria: pend.novo.categoria,
        quantidade: pend.novo.quantidade,
        estoqueMinimo: pend.novo.estoqueMinimo,
        precoCentavos: pend.novo.precoCentavos,
      };
    });
  }, [produtos, pendencias]);

  // Produtos ativos (excluindo itens marcados para exclusão pendente) para exportação em lista
  const produtosAtivosParaLista = useMemo(
    () =>
      produtosProjetados.filter((item) => pendencias[item.id]?.tipo !== 'delete'),
    [produtosProjetados, pendencias]
  );

  // Lista combinada de nomes de categorias para filtros e formulário
  const nomesCategorias = useMemo(() => {
    const conjunto = new Set<string>(categoriasItens.map((c) => c.name));
    for (const prod of produtosProjetados) {
      if (prod.categoria) conjunto.add(prod.categoria);
    }
    return Array.from(conjunto).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [categoriasItens, produtosProjetados]);

  // KPIs derivados do estado projetado (desconsiderando itens marcados para exclusão)
  const kpis = useMemo(() => {
    let totalProdutos = 0;
    let unidadesTotais = 0;
    let produtosEmFalta = 0;
    const contagemPorCategoria: Record<string, number> = {};
    const unidadesPorCategoria: Record<string, number> = {};

    for (const item of produtosProjetados) {
      if (pendencias[item.id]?.tipo === 'delete') continue;
      totalProdutos += 1;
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
      totalProdutos,
      unidadesTotais,
      produtosEmFalta,
      contagemPorCategoria,
      unidadesPorCategoria,
    };
  }, [produtosProjetados, pendencias]);

  // Lista filtrada
  const produtosFiltrados = useMemo(() => {
    const buscaNormalizada = termoBusca.trim().toLowerCase();

    return produtosProjetados.filter((produto) => {
      const marcadoExclusao = pendencias[produto.id]?.tipo === 'delete';

      if (
        categoriaSelecionada !== 'Todas' &&
        produto.categoria !== categoriaSelecionada
      ) {
        return false;
      }

      if (!marcadoExclusao) {
        if (
          filtroDisponibilidade === 'disponiveis' &&
          produto.quantidade === 0
        ) {
          return false;
        }
        if (
          filtroDisponibilidade === 'baixo' &&
          (produto.quantidade === 0 ||
            produto.quantidade > produto.estoqueMinimo)
        ) {
          return false;
        }
        if (filtroDisponibilidade === 'falta' && produto.quantidade !== 0) {
          return false;
        }
      } else if (filtroDisponibilidade !== 'todos') {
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
  }, [
    produtosProjetados,
    pendencias,
    termoBusca,
    categoriaSelecionada,
    filtroDisponibilidade,
  ]);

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

    // Edição de produto existente fica pendente no rascunho para revisão antes de salvar
    if (produtoEmEdicao) {
      const atualCloud = mapaProdutosCloud.get(produtoEmEdicao.id);
      if (!atualCloud) {
        fecharModal();
        return;
      }

      setPendencias((atual) => {
        const proximo = { ...atual };
        if (!temDiferencaProduto(atualCloud, dados)) {
          delete proximo[atualCloud.id];
          return proximo;
        }
        const existente = atual[atualCloud.id];
        proximo[atualCloud.id] = {
          tipo: 'update',
          productId: atualCloud.id,
          base: existente?.base ?? atualCloud,
          novo: dados,
        };
        return proximo;
      });

      fecharModal();
      setAvisoTemporario(
        `Alterações de "${dados.nome}" adicionadas à revisão.`
      );
      return;
    }

    // Criação de novo produto grava imediatamente e já registra no histórico
    try {
      const jaExisteCategoria = categoriasItens.some(
        (c) => c.name.toLowerCase() === dados.categoria.toLowerCase()
      );
      if (!jaExisteCategoria) {
        await adicionarCategoriaCloud(categoriasItens, dados.categoria, uid);
      }

      await criarProdutoCloud(dados, uid, nomeAtor);
      setAvisoTemporario(`"${dados.nome}" adicionado ao estoque.`);
      fecharModal();
    } catch (error) {
      setErroSincronizacao(
        extrairMensagemErro(error, 'Não foi possível salvar o produto.')
      );
    }
  };

  const aoAjustarEstoque = (id: string, delta: number) => {
    const atualCloud = mapaProdutosCloud.get(id);
    if (!atualCloud) return;

    setPendencias((atual) => {
      const existente = atual[id];
      if (existente?.tipo === 'delete') return atual;

      const estadoAtual = existente?.novo ?? produtoParaInput(atualCloud);
      const novaQtd = Math.max(
        0,
        Math.min(1_000_000, estadoAtual.quantidade + Math.trunc(delta))
      );

      if (novaQtd === estadoAtual.quantidade) return atual;

      const proximoInput: ProdutoInput = {
        ...estadoAtual,
        quantidade: novaQtd,
      };

      const proximoMapa = { ...atual };
      if (!temDiferencaProduto(atualCloud, proximoInput)) {
        delete proximoMapa[id];
      } else {
        proximoMapa[id] = {
          tipo: 'update',
          productId: id,
          base: existente?.base ?? atualCloud,
          novo: proximoInput,
        };
      }
      return proximoMapa;
    });
  };

  const aoSolicitarExclusao = (produto: Produto) => {
    const atualCloud = mapaProdutosCloud.get(produto.id);
    if (!atualCloud) return;

    setPendencias((atual) => ({
      ...atual,
      [atualCloud.id]: {
        tipo: 'delete',
        productId: atualCloud.id,
        base: atual[atualCloud.id]?.base ?? atualCloud,
      },
    }));

    setAvisoTemporario(
      `"${atualCloud.nome}" marcado para exclusão. Revise e salve para confirmar.`
    );
  };

  const aoDesfazerPendencia = (productId: string) => {
    setPendencias((atual) => {
      if (!(productId in atual)) return atual;
      const proximo = { ...atual };
      delete proximo[productId];
      return proximo;
    });
  };

  const aoDescartarTodasPendencias = () => {
    setPendencias({});
    setErroSalvamentoPendencias(null);
    setModalRevisaoAberto(false);
    setAvisoTemporario('Alterações pendentes descartadas.');
  };

  const aoConfirmarSalvarPendencias = async () => {
    if (!uid || salvandoPendencias) return;
    const listaPendencias = Object.values(pendencias);
    if (listaPendencias.length === 0) return;

    setSalvandoPendencias(true);
    setErroSalvamentoPendencias(null);

    try {
      // Garante que qualquer categoria nova digitada em edições esteja registrada
      const categoriasConhecidas = new Set(
        categoriasItens.map((c) => c.name.toLowerCase())
      );
      for (const pend of listaPendencias) {
        if (pend.tipo !== 'update') continue;
        const catLower = pend.novo.categoria.trim().toLowerCase();
        if (catLower && !categoriasConhecidas.has(catLower)) {
          await adicionarCategoriaCloud(
            categoriasItens,
            pend.novo.categoria,
            uid
          );
          categoriasConhecidas.add(catLower);
        }
      }

      const resultado = await confirmarAlteracoesPendentesCloud(
        listaPendencias,
        produtos,
        uid,
        nomeAtor
      );

      setPendencias({});
      setModalRevisaoAberto(false);

      if (resultado.totalSalvas > 0) {
        setAvisoTemporario(
          `${resultado.totalSalvas} ${
            resultado.totalSalvas === 1
              ? 'alteração salva e registrada'
              : 'alterações salvas e registradas'
          } no histórico.`
        );
      } else {
        setAvisoTemporario('Nenhuma alteração efetiva precisou ser salva.');
      }
    } catch (error) {
      setErroSalvamentoPendencias(
        extrairMensagemErro(
          error,
          'Não foi possível salvar as alterações no estoque. Tente novamente.'
        )
      );
    } finally {
      setSalvandoPendencias(false);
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

  const aoFecharVendaPedido = async (
    input: FecharVendaPedidoInput
  ): Promise<{ totalCentavos: number; totalUnidades: number }> => {
    if (!uid) {
      throw new Error('Sessão expirada. Faça login novamente.');
    }
    const resultado = await fecharVendaPedidoCloud(
      input,
      produtos,
      uid,
      nomeAtor
    );
    setAvisoTemporario(
      `Venda de ${formatarReal(resultado.totalCentavos)} lançada no financeiro e baixada do estoque.`
    );
    return {
      totalCentavos: resultado.totalCentavos,
      totalUnidades: resultado.totalUnidades,
    };
  };

  const aoAplicarPlanoLote = async (
    plano: PlanoSincronizacaoCatalogo,
    categoriaAlvo: string
  ) => {
    if (!uid) {
      throw new Error('Sessão expirada. Faça login novamente.');
    }

    const existeCategoria = categoriasItens.some(
      (c) => c.name.trim().toLowerCase() === categoriaAlvo.trim().toLowerCase()
    );
    if (!existeCategoria && plano.criacoes.length > 0) {
      await adicionarCategoriaCloud(categoriasItens, categoriaAlvo, uid);
    }

    const res = await aplicarPlanoSincronizacaoCloud(plano, uid, nomeAtor);
    const resumoPartes: string[] = [];
    if (res.totalCriados > 0) resumoPartes.push(`${res.totalCriados} novos`);
    if (res.totalAtualizados > 0)
      resumoPartes.push(`${res.totalAtualizados} atualizados`);
    if (res.totalZerados > 0) resumoPartes.push(`${res.totalZerados} zerados`);
    if (res.totalMaiusculas > 0)
      resumoPartes.push(`${res.totalMaiusculas} em maiúsculo`);

    setAvisoTemporario(
      `Catálogo atualizado: ${resumoPartes.join(' · ')}.`
    );
    return res;
  };

  const tituloPagina =
    abaAtiva === 'estoque'
      ? 'Controle de Estoque'
      : abaAtiva === 'lista'
        ? subAbaLista === 'pedido'
          ? 'Pedido / Orçamento WhatsApp'
          : subAbaLista === 'vendas'
            ? 'Vendas Lançadas'
            : 'Lista de Estoque para Cópia'
        : abaAtiva === 'historico'
          ? 'Histórico de Movimentações'
          : abaAtiva === 'categorias'
            ? 'Categorias de Produtos'
            : 'Equipe e Acessos';

  const subtituloPagina =
    abaAtiva === 'estoque'
      ? 'Ajuste quantidades, edite ou exclua itens e confirme tudo no resumo antes de salvar na nuvem.'
      : abaAtiva === 'lista'
        ? subAbaLista === 'pedido'
          ? 'Selecione produtos e quantidades para montar a mensagem pronta com total e dar baixa automática ao fechar a venda.'
          : subAbaLista === 'vendas'
            ? 'Acompanhe os lançamentos financeiros das vendas fechadas com baixa automática no estoque.'
            : 'Lista automática separada por categorias com nome exato, disponibilidade e categoria pronta para copiar e colar.'
        : abaAtiva === 'historico'
          ? 'Acompanhe entradas, saídas e alterações com data e hora exatas, além dos produtos que mais saem.'
          : abaAtiva === 'categorias'
            ? 'Crie categorias, defina um preço padrão em Real e mantenha os produtos sincronizados.'
            : 'Gerencie quais contas Google podem visualizar e editar este estoque.';

  const temPendencias = resumoPendencias.totalItens > 0;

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

      <main
        className={`mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8 ${
          temPendencias ? 'pb-24 sm:pb-24' : ''
        }`}
      >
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
            {abaAtiva === 'estoque' && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setSubAbaLista('pedido');
                    setAbaAtiva('lista');
                  }}
                  className="inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3.5 py-2 text-xs font-medium text-emerald-800 transition-colors hover:border-emerald-400 hover:bg-emerald-100/70 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E11D74] dark:border-emerald-900/70 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:border-emerald-700 dark:hover:bg-emerald-950/70"
                >
                  <MessageSquareText
                    className="h-3.5 w-3.5 shrink-0"
                    aria-hidden="true"
                  />
                  <span>Pedido WhatsApp</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSubAbaLista('lista');
                    setAbaAtiva('lista');
                  }}
                  className="inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-xs font-medium text-zinc-700 transition-colors hover:border-[#E11D74] hover:text-[#E11D74] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E11D74] dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-[#F43F8E] dark:hover:text-[#F43F8E]"
                >
                  <ClipboardList
                    className="h-3.5 w-3.5 shrink-0"
                    aria-hidden="true"
                  />
                  <span>Exportar lista</span>
                </button>

                <button
                  type="button"
                  onClick={() => setModalLoteAberto(true)}
                  className="inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-xs font-medium text-zinc-700 transition-colors hover:border-[#E11D74] hover:text-[#E11D74] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E11D74] dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-[#F43F8E] dark:hover:text-[#F43F8E]"
                >
                  <ListChecks
                    className="h-3.5 w-3.5 shrink-0"
                    aria-hidden="true"
                  />
                  <span>Atualizar lista</span>
                </button>
              </>
            )}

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
                      {produtos.length}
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
                  totalSemFiltro={produtos.length}
                  pendencias={pendencias}
                  mapaProdutosCloud={mapaProdutosCloud}
                  onAjustarEstoque={aoAjustarEstoque}
                  onEditarProduto={abrirModalEditar}
                  onSolicitarExclusao={aoSolicitarExclusao}
                  onDesfazerPendencia={aoDesfazerPendencia}
                  onLimparFiltros={limparFiltros}
                  onAbrirNovoProduto={abrirModalNovo}
                />
              </section>
            )}
          </>
        )}

        {abaAtiva === 'lista' && (
          <StockListExportPanel
            subAba={subAbaLista}
            onChangeSubAba={setSubAbaLista}
            produtosLista={produtosAtivosParaLista}
            produtosCloud={produtos}
            temAlteracoesPendentes={temPendencias}
            onAbrirRevisaoPendencias={() => {
              setErroSalvamentoPendencias(null);
              setModalRevisaoAberto(true);
            }}
            onFecharVenda={aoFecharVendaPedido}
            lancamentosFinanceiros={lancamentosFinanceiros}
            carregandoFinanceiro={carregandoFinanceiro}
            temMaisFinanceiro={temMaisFinanceiro}
            onCarregarMaisFinanceiro={() =>
              setLimiteFinanceiro((atual) => Math.min(500, atual + 150))
            }
            onCarregarItensLancamento={carregarItensLancamentoCloud}
            onVoltar={() => setAbaAtiva('estoque')}
            onCopiado={(msg) =>
              setAvisoTemporario(
                msg ?? 'Texto copiado para a área de transferência.'
              )
            }
          />
        )}

        {abaAtiva === 'historico' && (
          <HistoryPanel
            movimentacoes={movimentacoes}
            carregando={carregandoHistorico}
            temMais={temMaisHistorico}
            onCarregarMais={() =>
              setLimiteHistorico((atual) => Math.min(1000, atual + 250))
            }
            onIrParaEstoque={() => setAbaAtiva('estoque')}
          />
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

      {/* Barra fixa de confirmação de alterações pendentes */}
      <PendingChangesBar
        resumo={resumoPendencias}
        salvando={salvandoPendencias}
        onDescartarTudo={aoDescartarTodasPendencias}
        onAbrirRevisao={() => {
          setErroSalvamentoPendencias(null);
          setModalRevisaoAberto(true);
        }}
      />

      {/* Modais */}
      <PendingChangesModal
        aberto={modalRevisaoAberto}
        pendencias={pendencias}
        mapaProdutosCloud={mapaProdutosCloud}
        resumo={resumoPendencias}
        salvando={salvandoPendencias}
        erro={erroSalvamentoPendencias}
        onFechar={() => setModalRevisaoAberto(false)}
        onRemoverPendencia={aoDesfazerPendencia}
        onDescartarTudo={aoDescartarTodasPendencias}
        onConfirmarSalvar={() => void aoConfirmarSalvarPendencias()}
      />

      <ProductFormModal
        aberto={modalAberto}
        produtoEmEdicao={produtoEmEdicao}
        categorias={nomesCategorias}
        categoriasItens={categoriasItens}
        onFechar={fecharModal}
        onSalvar={(dados) => void aoSalvarProduto(dados)}
      />

      <BulkCatalogSyncModal
        aberto={modalLoteAberto}
        produtosCloud={produtos}
        categoriasItens={categoriasItens}
        nomesCategorias={nomesCategorias}
        temAlteracoesPendentes={temPendencias}
        onFechar={() => setModalLoteAberto(false)}
        onAplicarPlano={aoAplicarPlanoLote}
      />

      <OfflineIndicator />

      {avisoTemporario && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed right-4 z-50 rounded-lg border border-zinc-200 bg-zinc-900 px-4 py-2.5 text-xs font-medium text-white shadow-lg dark:border-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 ${
            temPendencias ? 'bottom-20' : 'bottom-4'
          }`}
        >
          {avisoTemporario}
        </div>
      )}
    </div>
  );
}

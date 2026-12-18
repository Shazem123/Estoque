import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  AlteracaoPendente,
  CATEGORIAS_PADRAO,
  CategoriaItem,
  ConviteEquipe,
  ESTOQUE_MINIMO_PADRAO,
  FecharVendaPedidoInput,
  FormaPagamento,
  FORMAS_PAGAMENTO_LABEL,
  ItemLancamentoFinanceiro,
  LancamentoFinanceiro,
  MembroEquipe,
  MovimentacaoEstoque,
  PapelMembro,
  Produto,
  ProdutoInput,
  TipoMovimentacao,
} from '../types/inventory';
import { formatarReal } from '../utils/currency';
import {
  construirResumoAlteracoes,
  temDiferencaProduto,
} from '../utils/inventoryChanges';
import { gerarResumoItensPedido } from '../utils/whatsappOrder';
import {
  paraMaiusculoPtBR,
  PlanoSincronizacaoCatalogo,
} from '../utils/bulkCatalogSync';

export const BOOTSTRAP_ADMIN_EMAIL = 'shazemstarve.io@gmail.com';

const MAX_NOME_PRODUTO = 120;
const MAX_NOME_CATEGORIA = 60;
const MAX_QUANTIDADE = 1_000_000;
const MAX_PRECO_CENTAVOS = 1_000_000_000;
const MAX_DISPLAY_NAME = 100;
const MAX_EMAIL = 160;
const MAX_CLIENTE_NOME = 100;
const MAX_OBSERVACOES = 240;
const MAX_RESUMO_ITENS = 500;
const MAX_ITENS_PEDIDO = 100;

function gerarIdSeguro(prefixo: string): string {
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.randomUUID === 'function'
  ) {
    return `${prefixo}_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
  }
  return `${prefixo}_${Date.now()}_${Math.floor(Math.random() * 100000)}`;
}

function sanitizarQuantidade(valor: number): number {
  if (!Number.isFinite(valor)) return 0;
  return Math.max(0, Math.min(MAX_QUANTIDADE, Math.floor(valor)));
}

function sanitizarPreco(centavos: number | null): number | null {
  if (centavos === null || !Number.isFinite(centavos)) return null;
  return Math.max(0, Math.min(MAX_PRECO_CENTAVOS, Math.round(centavos)));
}

function normalizarTexto(valor: string, maxLen: number): string {
  return valor.trim().replace(/\s+/g, ' ').slice(0, maxLen);
}

export function obterNomeExibicaoUsuario(
  user: Pick<User, 'displayName' | 'email'> | null
): string {
  const nomeDireto = normalizarTexto(user?.displayName ?? '', MAX_DISPLAY_NAME);
  if (nomeDireto.length >= 1) return nomeDireto;

  const localEmail = (user?.email ?? '').split('@')[0] ?? '';
  const nomeFallback = normalizarTexto(localEmail, MAX_DISPLAY_NAME);
  return nomeFallback.length >= 1 ? nomeFallback : 'Membro';
}

function timestampParaIso(valor: unknown): string {
  if (valor instanceof Timestamp) {
    return valor.toDate().toISOString();
  }
  if (
    typeof valor === 'object' &&
    valor !== null &&
    'toDate' in valor &&
    typeof (valor as { toDate: () => Date }).toDate === 'function'
  ) {
    return (valor as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof valor === 'string') return valor;
  return new Date().toISOString();
}

export type EstadoAcessoUsuario =
  | { status: 'authorized'; role: PapelMembro }
  | { status: 'invited'; invite: ConviteEquipe }
  | { status: 'pending' };

export async function verificarOuAtivarAcesso(
  user: User
): Promise<EstadoAcessoUsuario> {
  const emailLower = (user.email ?? '').trim().toLowerCase();
  const displayName = normalizarTexto(
    user.displayName || emailLower.split('@')[0] || 'Membro',
    MAX_DISPLAY_NAME
  );

  // 1. Verifica se já existe registro em /members/{uid}
  const memberPath = `members/${user.uid}`;
  try {
    const memberSnap = await getDoc(doc(db, 'members', user.uid));
    if (memberSnap.exists()) {
      const dados = memberSnap.data();
      const role: PapelMembro =
        dados.role === 'admin' || emailLower === BOOTSTRAP_ADMIN_EMAIL
          ? 'admin'
          : 'editor';
      return { status: 'authorized', role };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, memberPath);
  }

  // 2. Administrador inicial (bootstrapped) cria seu próprio registro automaticamente
  if (emailLower === BOOTSTRAP_ADMIN_EMAIL && user.emailVerified) {
    const batch = writeBatch(db);
    batch.set(doc(db, 'members', user.uid), {
      userId: user.uid,
      displayName,
      role: 'admin',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'memberProfiles', user.uid), {
      userId: user.uid,
      email: emailLower.slice(0, MAX_EMAIL),
      displayName,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    try {
      await batch.commit();
      return { status: 'authorized', role: 'admin' };
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, memberPath);
    }
  }

  // 3. Verifica se existe convite pendente para o e-mail verificado do usuário
  if (emailLower && user.emailVerified) {
    const invitesPath = 'invites';
    try {
      const q = query(
        collection(db, invitesPath),
        where('email', '==', emailLower),
        limit(1)
      );
      const snap = await getDocs(q);
      if (!snap.empty) {
        const docSnap = snap.docs[0];
        const dados = docSnap.data();
        const invite: ConviteEquipe = {
          id: docSnap.id,
          email: String(dados.email ?? emailLower),
          role: dados.role === 'admin' ? 'admin' : 'editor',
          criadoEm: timestampParaIso(dados.createdAt),
        };
        return { status: 'invited', invite };
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, invitesPath);
    }
  }

  return { status: 'pending' };
}

export async function aceitarConviteEquipe(
  user: User,
  invite: ConviteEquipe
): Promise<PapelMembro> {
  const emailLower = (user.email ?? '').trim().toLowerCase().slice(0, MAX_EMAIL);
  const displayName = normalizarTexto(
    user.displayName || emailLower.split('@')[0] || 'Membro',
    MAX_DISPLAY_NAME
  );

  const batch = writeBatch(db);
  batch.set(doc(db, 'members', user.uid), {
    userId: user.uid,
    displayName,
    role: invite.role,
    inviteId: invite.id,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'memberProfiles', user.uid), {
    userId: user.uid,
    email: emailLower,
    displayName,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.delete(doc(db, 'invites', invite.id));

  try {
    await batch.commit();
    return invite.role;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `members/${user.uid}`);
  }
}

export function assinarProdutosCloud(
  onData: (produtos: Produto[]) => void,
  onError: (error: Error) => void
): () => void {
  const q = query(collection(db, 'products'), limit(500));

  return onSnapshot(
    q,
    (snapshot) => {
      const lista: Produto[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          nome: typeof d.nome === 'string' ? d.nome : 'Produto',
          categoria: typeof d.categoria === 'string' ? d.categoria : 'Geral',
          quantidade: sanitizarQuantidade(Number(d.quantidade)),
          estoqueMinimo:
            d.estoqueMinimo !== undefined && d.estoqueMinimo !== null
              ? sanitizarQuantidade(Number(d.estoqueMinimo))
              : ESTOQUE_MINIMO_PADRAO,
          precoCentavos:
            d.precoCentavos === null || d.precoCentavos === undefined
              ? null
              : sanitizarPreco(Number(d.precoCentavos)),
          atualizadoEm: timestampParaIso(d.updatedAt ?? d.createdAt),
        };
      });

      lista.sort((a, b) => b.atualizadoEm.localeCompare(a.atualizadoEm));
      onData(lista);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'products');
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function assinarCategoriasCloud(
  onData: (categorias: CategoriaItem[]) => void,
  onError: (error: Error) => void
): () => void {
  const q = query(collection(db, 'categories'), limit(100));

  return onSnapshot(
    q,
    (snapshot) => {
      const lista: CategoriaItem[] = snapshot.docs
        .map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            name: typeof d.name === 'string' ? d.name : '',
            precoPadraoCentavos:
              d.precoPadraoCentavos === null || d.precoPadraoCentavos === undefined
                ? null
                : sanitizarPreco(Number(d.precoPadraoCentavos)),
          };
        })
        .filter((item) => item.name.length >= 2)
        .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));

      onData(lista);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'categories');
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function criarProdutoCloud(
  input: ProdutoInput,
  uid: string,
  actorName: string
): Promise<void> {
  const id = gerarIdSeguro('prod');
  const movId = gerarIdSeguro('mov');
  const batchId = gerarIdSeguro('lote');
  const nome = paraMaiusculoPtBR(input.nome).slice(0, MAX_NOME_PRODUTO);
  const categoria = normalizarTexto(input.categoria, MAX_NOME_CATEGORIA);
  const quantidade = sanitizarQuantidade(input.quantidade);
  const estoqueMinimo = sanitizarQuantidade(input.estoqueMinimo);
  const precoCentavos = sanitizarPreco(input.precoCentavos);
  const nomeAtor = normalizarTexto(actorName, MAX_DISPLAY_NAME) || 'Membro';

  if (nome.length < 2) {
    throw new Error('O nome do produto precisa ter pelo menos 2 caracteres.');
  }
  if (categoria.length < 2 || categoria.toLowerCase() === 'todas') {
    throw new Error('Selecione uma categoria válida para o produto.');
  }

  const resumoInicial =
    precoCentavos !== null
      ? `Cadastro inicial · Preço: ${formatarReal(precoCentavos)} · Mín.: ${estoqueMinimo}`
      : `Cadastro inicial · Mín.: ${estoqueMinimo}`;

  const batch = writeBatch(db);
  batch.set(doc(db, 'products', id), {
    nome,
    categoria,
    quantidade,
    estoqueMinimo,
    precoCentavos,
    createdBy: uid,
    updatedBy: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'stockMovements', movId), {
    productId: id,
    productName: nome,
    categoria,
    tipo: 'criacao',
    quantidadeAnterior: 0,
    quantidadeNova: quantidade,
    delta: quantidade,
    resumoAlteracoes: resumoInicial.slice(0, 240),
    actorUid: uid,
    actorName: nomeAtor,
    batchId,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `products/${id}`);
  }
}

export async function confirmarAlteracoesPendentesCloud(
  alteracoes: AlteracaoPendente[],
  produtosAtuaisCloud: Produto[],
  uid: string,
  actorName: string
): Promise<{ totalSalvas: number; totalIgnoradas: number }> {
  const nomeAtor = normalizarTexto(actorName, MAX_DISPLAY_NAME) || 'Membro';
  const batchId = gerarIdSeguro('lote');
  const mapaCloud = new Map(produtosAtuaisCloud.map((p) => [p.id, p]));

  type OperacaoPreparada =
    | {
        kind: 'delete';
        atualCloud: Produto;
      }
    | {
        kind: 'update';
        atualCloud: Produto;
        novoSanitizado: ProdutoInput;
        somenteQuantidade: boolean;
        tipoMovimento: TipoMovimentacao;
        delta: number;
        resumoAlteracoes: string;
      };

  const operacoes: OperacaoPreparada[] = [];
  let totalIgnoradas = 0;

  for (const alt of alteracoes) {
    const atualCloud = mapaCloud.get(alt.productId);
    if (!atualCloud) {
      totalIgnoradas += 1;
      continue;
    }

    if (alt.tipo === 'delete') {
      operacoes.push({
        kind: 'delete',
        atualCloud,
      });
      continue;
    }

    const nome = paraMaiusculoPtBR(alt.novo.nome).slice(0, MAX_NOME_PRODUTO);
    const categoria = normalizarTexto(alt.novo.categoria, MAX_NOME_CATEGORIA);
    const quantidade = sanitizarQuantidade(alt.novo.quantidade);
    const estoqueMinimo = sanitizarQuantidade(alt.novo.estoqueMinimo);
    const precoCentavos = sanitizarPreco(alt.novo.precoCentavos);

    if (nome.length < 2) {
      throw new Error(
        `O nome do produto "${atualCloud.nome}" precisa ter pelo menos 2 caracteres.`
      );
    }
    if (categoria.length < 2 || categoria.toLowerCase() === 'todas') {
      throw new Error(
        `Selecione uma categoria válida para o produto "${nome}".`
      );
    }

    const novoSanitizado: ProdutoInput = {
      nome,
      categoria,
      quantidade,
      estoqueMinimo,
      precoCentavos,
    };

    if (!temDiferencaProduto(atualCloud, novoSanitizado)) {
      totalIgnoradas += 1;
      continue;
    }

    const delta = quantidade - atualCloud.quantidade;
    const resumoAlteracoes = construirResumoAlteracoes(
      atualCloud,
      novoSanitizado
    );
    const somenteQuantidade = resumoAlteracoes === '';
    const tipoMovimento: TipoMovimentacao =
      delta > 0 ? 'entrada' : delta < 0 ? 'saida' : 'edicao';

    operacoes.push({
      kind: 'update',
      atualCloud,
      novoSanitizado,
      somenteQuantidade,
      tipoMovimento,
      delta,
      resumoAlteracoes,
    });
  }

  if (operacoes.length === 0) {
    return { totalSalvas: 0, totalIgnoradas };
  }

  // Máximo de 6 itens por writeBatch para manter as verificações atômicas de regras
  // (exists / existsAfter) bem abaixo do limite de 20 leituras por lote no Firestore.
  const TAMANHO_LOTE = 6;

  try {
    for (let i = 0; i < operacoes.length; i += TAMANHO_LOTE) {
      const chunk = operacoes.slice(i, i + TAMANHO_LOTE);
      const batch = writeBatch(db);

      for (const op of chunk) {
        const movId = gerarIdSeguro('mov');

        if (op.kind === 'delete') {
          batch.delete(doc(db, 'products', op.atualCloud.id));
          batch.set(doc(db, 'stockMovements', movId), {
            productId: op.atualCloud.id,
            productName: normalizarTexto(op.atualCloud.nome, MAX_NOME_PRODUTO),
            categoria: normalizarTexto(
              op.atualCloud.categoria,
              MAX_NOME_CATEGORIA
            ),
            tipo: 'exclusao',
            quantidadeAnterior: op.atualCloud.quantidade,
            quantidadeNova: 0,
            delta: -op.atualCloud.quantidade,
            resumoAlteracoes: 'Produto excluído do catálogo',
            actorUid: uid,
            actorName: nomeAtor,
            batchId,
            createdAt: serverTimestamp(),
          });
        } else {
          if (op.somenteQuantidade) {
            batch.update(doc(db, 'products', op.atualCloud.id), {
              quantidade: op.novoSanitizado.quantidade,
              updatedBy: uid,
              updatedAt: serverTimestamp(),
            });
          } else {
            batch.update(doc(db, 'products', op.atualCloud.id), {
              nome: op.novoSanitizado.nome,
              categoria: op.novoSanitizado.categoria,
              quantidade: op.novoSanitizado.quantidade,
              estoqueMinimo: op.novoSanitizado.estoqueMinimo,
              precoCentavos: op.novoSanitizado.precoCentavos,
              updatedBy: uid,
              updatedAt: serverTimestamp(),
            });
          }

          batch.set(doc(db, 'stockMovements', movId), {
            productId: op.atualCloud.id,
            productName: op.novoSanitizado.nome,
            categoria: op.novoSanitizado.categoria,
            tipo: op.tipoMovimento,
            quantidadeAnterior: op.atualCloud.quantidade,
            quantidadeNova: op.novoSanitizado.quantidade,
            delta: op.delta,
            resumoAlteracoes: op.resumoAlteracoes.slice(0, 240),
            actorUid: uid,
            actorName: nomeAtor,
            batchId,
            createdAt: serverTimestamp(),
          });
        }
      }

      await batch.commit();
    }

    return {
      totalSalvas: operacoes.length,
      totalIgnoradas,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'stockMovements');
  }
}

export function assinarMovimentacoesCloud(
  limiteRegistros: number,
  onData: (movimentacoes: MovimentacaoEstoque[], temMais: boolean) => void,
  onError: (error: Error) => void
): () => void {
  const limiteSeguro = Math.max(20, Math.min(1000, Math.floor(limiteRegistros)));
  const q = query(
    collection(db, 'stockMovements'),
    orderBy('createdAt', 'desc'),
    limit(limiteSeguro + 1)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const temMais = snapshot.docs.length > limiteSeguro;
      const docsVisiveis = temMais
        ? snapshot.docs.slice(0, limiteSeguro)
        : snapshot.docs;

      const lista: MovimentacaoEstoque[] = docsVisiveis.map((docSnap) => {
        const d = docSnap.data();
        const tipoBruto = d.tipo;
        const tipo: TipoMovimentacao =
          tipoBruto === 'entrada' ||
          tipoBruto === 'saida' ||
          tipoBruto === 'criacao' ||
          tipoBruto === 'edicao' ||
          tipoBruto === 'exclusao'
            ? tipoBruto
            : 'edicao';

        const quantidadeAnterior = sanitizarQuantidade(
          Number(d.quantidadeAnterior)
        );
        const quantidadeNova = sanitizarQuantidade(Number(d.quantidadeNova));
        const delta = Number.isFinite(Number(d.delta))
          ? Math.trunc(Number(d.delta))
          : quantidadeNova - quantidadeAnterior;

        return {
          id: docSnap.id,
          productId: typeof d.productId === 'string' ? d.productId : '',
          productName:
            typeof d.productName === 'string' ? d.productName : 'Produto',
          categoria: typeof d.categoria === 'string' ? d.categoria : 'Geral',
          tipo,
          quantidadeAnterior,
          quantidadeNova,
          delta,
          resumoAlteracoes:
            typeof d.resumoAlteracoes === 'string' ? d.resumoAlteracoes : '',
          actorUid: typeof d.actorUid === 'string' ? d.actorUid : '',
          actorName:
            typeof d.actorName === 'string' && d.actorName.trim() !== ''
              ? d.actorName
              : 'Membro',
          batchId: typeof d.batchId === 'string' ? d.batchId : '',
          criadoEm: timestampParaIso(d.createdAt),
        };
      });

      // Desempate determinístico quando múltiplos itens foram salvos no mesmo instante
      lista.sort((a, b) => {
        const cmpTempo = b.criadoEm.localeCompare(a.criadoEm);
        if (cmpTempo !== 0) return cmpTempo;
        return b.id.localeCompare(a.id);
      });

      onData(lista, temMais);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'stockMovements');
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function atualizarProdutoCloud(
  id: string,
  input: ProdutoInput,
  uid: string
): Promise<void> {
  const nome = paraMaiusculoPtBR(input.nome).slice(0, MAX_NOME_PRODUTO);
  const categoria = normalizarTexto(input.categoria, MAX_NOME_CATEGORIA);

  if (nome.length < 2) {
    throw new Error('O nome do produto precisa ter pelo menos 2 caracteres.');
  }
  if (categoria.length < 2 || categoria.toLowerCase() === 'todas') {
    throw new Error('Selecione uma categoria válida para o produto.');
  }

  try {
    await updateDoc(doc(db, 'products', id), {
      nome,
      categoria,
      quantidade: sanitizarQuantidade(input.quantidade),
      estoqueMinimo: sanitizarQuantidade(input.estoqueMinimo),
      precoCentavos: sanitizarPreco(input.precoCentavos),
      updatedBy: uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `products/${id}`);
  }
}

export async function ajustarQuantidadeCloud(
  produto: Produto,
  delta: number,
  uid: string
): Promise<void> {
  const passo = Math.trunc(delta);
  if (passo === 0) return;

  const novaQtd = Math.max(
    0,
    Math.min(MAX_QUANTIDADE, produto.quantidade + passo)
  );
  const deltaEfetivo = novaQtd - produto.quantidade;
  if (deltaEfetivo === 0) return;

  try {
    await updateDoc(doc(db, 'products', produto.id), {
      quantidade: increment(deltaEfetivo),
      updatedBy: uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `products/${produto.id}`);
  }
}

export async function removerProdutoCloud(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'products', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `products/${id}`);
  }
}

export async function adicionarCategoriaCloud(
  categoriasAtuais: CategoriaItem[],
  nomeBruto: string,
  uid: string,
  precoPadraoCentavos: number | null = null
): Promise<{ ok: true; nomeFinal: string } | { ok: false; erro: string }> {
  const nome = normalizarTexto(nomeBruto, MAX_NOME_CATEGORIA);

  if (nome.length < 2) {
    return {
      ok: false,
      erro: 'Informe um nome de categoria com pelo menos 2 caracteres.',
    };
  }
  if (nome.toLowerCase() === 'todas') {
    return {
      ok: false,
      erro: '"Todas" é reservado para o filtro geral. Escolha outro nome.',
    };
  }
  if (
    categoriasAtuais.some(
      (cat) => cat.name.toLowerCase() === nome.toLowerCase()
    )
  ) {
    return {
      ok: false,
      erro: `A categoria "${nome}" já está cadastrada.`,
    };
  }

  const id = gerarIdSeguro('cat');
  try {
    await setDoc(doc(db, 'categories', id), {
      name: nome,
      precoPadraoCentavos: sanitizarPreco(precoPadraoCentavos),
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { ok: true, nomeFinal: nome };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `categories/${id}`);
  }
}

export async function adicionarCategoriasPadraoCloud(
  categoriasAtuais: CategoriaItem[],
  uid: string
): Promise<number> {
  const existentes = new Set(
    categoriasAtuais.map((c) => c.name.toLowerCase())
  );
  const faltantes = CATEGORIAS_PADRAO.filter(
    (nome) => !existentes.has(nome.toLowerCase())
  );

  if (faltantes.length === 0) return 0;

  const batch = writeBatch(db);
  for (const nome of faltantes) {
    const id = gerarIdSeguro('cat');
    batch.set(doc(db, 'categories', id), {
      name: nome,
      precoPadraoCentavos: null,
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
    return faltantes.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'categories');
  }
}

export async function atualizarCategoriaCloud(
  categoriasAtuais: CategoriaItem[],
  produtosAtuais: Produto[],
  categoriaAtual: CategoriaItem,
  nomeNovoBruto: string,
  precoPadraoNovo: number | null,
  aplicarPrecoAosProdutos: boolean,
  uid: string
): Promise<
  | { ok: true; nomeFinal: string; produtosAtualizados: number }
  | { ok: false; erro: string }
> {
  const nomeNovo = normalizarTexto(nomeNovoBruto, MAX_NOME_CATEGORIA);
  const precoSanitizado = sanitizarPreco(precoPadraoNovo);

  if (nomeNovo.length < 2) {
    return {
      ok: false,
      erro: 'O nome da categoria precisa ter pelo menos 2 caracteres.',
    };
  }
  if (nomeNovo.toLowerCase() === 'todas') {
    return {
      ok: false,
      erro: '"Todas" é reservado para o filtro geral. Escolha outro nome.',
    };
  }
  if (
    categoriasAtuais.some(
      (cat) =>
        cat.id !== categoriaAtual.id &&
        cat.name.toLowerCase() === nomeNovo.toLowerCase()
    )
  ) {
    return {
      ok: false,
      erro: `Já existe outra categoria chamada "${nomeNovo}".`,
    };
  }

  const renomeou = nomeNovo !== categoriaAtual.name;
  const mudouPreco = precoSanitizado !== categoriaAtual.precoPadraoCentavos;
  const deveAplicarPreco =
    aplicarPrecoAosProdutos && precoSanitizado !== null;

  if (!renomeou && !mudouPreco && !deveAplicarPreco) {
    return { ok: true, nomeFinal: nomeNovo, produtosAtualizados: 0 };
  }

  const vinculados = produtosAtuais.filter(
    (p) => p.categoria === categoriaAtual.name
  );
  const precisaAtualizarProdutos =
    vinculados.length > 0 && (renomeou || deveAplicarPreco);

  const TAMANHO_LOTE = 450;
  try {
    // Atualiza o documento da categoria junto com o primeiro lote de produtos
    const primeiroLoteProdutos = precisaAtualizarProdutos
      ? vinculados.slice(0, TAMANHO_LOTE)
      : [];

    const batchInicial = writeBatch(db);
    if (renomeou || mudouPreco) {
      batchInicial.update(doc(db, 'categories', categoriaAtual.id), {
        name: nomeNovo,
        precoPadraoCentavos: precoSanitizado,
        updatedAt: serverTimestamp(),
      });
    }

    for (const produto of primeiroLoteProdutos) {
      const patch: Record<string, unknown> = {
        updatedBy: uid,
        updatedAt: serverTimestamp(),
      };
      if (renomeou) patch.categoria = nomeNovo;
      if (deveAplicarPreco) patch.precoCentavos = precoSanitizado;
      batchInicial.update(doc(db, 'products', produto.id), patch);
    }

    await batchInicial.commit();

    // Lotes adicionais caso haja mais de 450 produtos vinculados
    if (precisaAtualizarProdutos && vinculados.length > TAMANHO_LOTE) {
      for (let i = TAMANHO_LOTE; i < vinculados.length; i += TAMANHO_LOTE) {
        const chunk = vinculados.slice(i, i + TAMANHO_LOTE);
        const batchExtra = writeBatch(db);
        for (const produto of chunk) {
          const patch: Record<string, unknown> = {
            updatedBy: uid,
            updatedAt: serverTimestamp(),
          };
          if (renomeou) patch.categoria = nomeNovo;
          if (deveAplicarPreco) patch.precoCentavos = precoSanitizado;
          batchExtra.update(doc(db, 'products', produto.id), patch);
        }
        await batchExtra.commit();
      }
    }

    return {
      ok: true,
      nomeFinal: nomeNovo,
      produtosAtualizados: precisaAtualizarProdutos ? vinculados.length : 0,
    };
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `categories/${categoriaAtual.id}`
    );
  }
}

export async function removerCategoriaCloud(
  produtosAtuais: Produto[],
  categoryId: string,
  nome: string
): Promise<{ ok: true } | { ok: false; erro: string }> {
  const vinculados = produtosAtuais.filter((p) => p.categoria === nome).length;
  if (vinculados > 0) {
    return {
      ok: false,
      erro: `Não é possível excluir "${nome}" porque há ${vinculados} ${
        vinculados === 1 ? 'produto vinculado' : 'produtos vinculados'
      }.`,
    };
  }

  try {
    await deleteDoc(doc(db, 'categories', categoryId));
    return { ok: true };
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `categories/${categoryId}`
    );
  }
}

// =========================================================================
// Gestão de Equipe (Admin)
// =========================================================================

export function assinarEquipeAdmin(
  onData: (dados: {
    membros: MembroEquipe[];
    convites: ConviteEquipe[];
  }) => void,
  onError: (error: Error) => void
): () => void {
  let membrosMap = new Map<
    string,
    { displayName: string; role: PapelMembro; criadoEm: string }
  >();
  let emailsMap = new Map<string, string>();
  let convitesList: ConviteEquipe[] = [];

  const emitir = () => {
    const membros: MembroEquipe[] = Array.from(membrosMap.entries())
      .map(([userId, info]) => ({
        userId,
        displayName: info.displayName,
        email: emailsMap.get(userId) ?? '',
        role: info.role,
        criadoEm: info.criadoEm,
      }))
      .sort((a, b) => {
        if (a.role !== b.role) return a.role === 'admin' ? -1 : 1;
        return a.displayName.localeCompare(b.displayName, 'pt-BR');
      });

    onData({ membros, convites: convitesList });
  };

  const unsubMembers = onSnapshot(
    query(collection(db, 'members'), limit(100)),
    (snap) => {
      membrosMap = new Map();
      for (const docSnap of snap.docs) {
        const d = docSnap.data();
        membrosMap.set(docSnap.id, {
          displayName: typeof d.displayName === 'string' ? d.displayName : 'Membro',
          role: d.role === 'admin' ? 'admin' : 'editor',
          criadoEm: timestampParaIso(d.createdAt),
        });
      }
      emitir();
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'members');
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );

  const unsubProfiles = onSnapshot(
    query(collection(db, 'memberProfiles'), limit(100)),
    (snap) => {
      emailsMap = new Map();
      for (const docSnap of snap.docs) {
        const d = docSnap.data();
        if (typeof d.email === 'string') {
          emailsMap.set(docSnap.id, d.email);
        }
      }
      emitir();
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'memberProfiles');
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );

  const unsubInvites = onSnapshot(
    query(collection(db, 'invites'), limit(100)),
    (snap) => {
      convitesList = snap.docs
        .map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            email: typeof d.email === 'string' ? d.email : '',
            role: (d.role === 'admin' ? 'admin' : 'editor') as PapelMembro,
            criadoEm: timestampParaIso(d.createdAt),
          };
        })
        .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));
      emitir();
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'invites');
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );

  return () => {
    unsubMembers();
    unsubProfiles();
    unsubInvites();
  };
}

export async function convidarMembroCloud(
  emailBruto: string,
  role: PapelMembro,
  adminUid: string,
  membrosAtuais: MembroEquipe[],
  convitesAtuais: ConviteEquipe[]
): Promise<{ ok: true; email: string } | { ok: false; erro: string }> {
  const email = emailBruto.trim().toLowerCase().slice(0, MAX_EMAIL);
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (!emailRegex.test(email) || email.length < 5) {
    return { ok: false, erro: 'Informe um endereço de e-mail Google válido.' };
  }

  if (membrosAtuais.some((m) => m.email.toLowerCase() === email)) {
    return { ok: false, erro: 'Esse e-mail já faz parte da equipe.' };
  }

  if (convitesAtuais.some((c) => c.email.toLowerCase() === email)) {
    return { ok: false, erro: 'Já existe um convite pendente para esse e-mail.' };
  }

  const id = gerarIdSeguro('inv');
  try {
    await setDoc(doc(db, 'invites', id), {
      email,
      role,
      invitedBy: adminUid,
      createdAt: serverTimestamp(),
    });
    return { ok: true, email };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `invites/${id}`);
  }
}

export async function alterarPapelMembroCloud(
  userId: string,
  novoPapel: PapelMembro
): Promise<void> {
  try {
    await updateDoc(doc(db, 'members', userId), {
      role: novoPapel,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `members/${userId}`);
  }
}

export async function removerMembroCloud(userId: string): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'members', userId));
  batch.delete(doc(db, 'memberProfiles', userId));

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `members/${userId}`);
  }
}

export async function cancelarConviteCloud(inviteId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'invites', inviteId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `invites/${inviteId}`);
  }
}

// =========================================================================
// Pedidos WhatsApp & Lançamentos Financeiros (Append-Only)
// =========================================================================

const FORMAS_PAGAMENTO_VALIDAS = new Set<FormaPagamento>([
  'pix',
  'dinheiro',
  'cartao_credito',
  'cartao_debito',
  'a_combinar',
]);

function sanitizarFormaPagamento(valor: unknown): FormaPagamento {
  if (
    typeof valor === 'string' &&
    FORMAS_PAGAMENTO_VALIDAS.has(valor as FormaPagamento)
  ) {
    return valor as FormaPagamento;
  }
  return 'a_combinar';
}

export async function fecharVendaPedidoCloud(
  input: FecharVendaPedidoInput,
  produtosAtuaisCloud: Produto[],
  uid: string,
  actorName: string
): Promise<{
  entryId: string;
  batchId: string;
  totalCentavos: number;
  totalUnidades: number;
}> {
  if (input.itens.length === 0) {
    throw new Error('Selecione pelo menos um produto para fechar a venda.');
  }
  if (input.itens.length > MAX_ITENS_PEDIDO) {
    throw new Error(
      `O pedido suporta no máximo ${MAX_ITENS_PEDIDO} itens distintos por lançamento.`
    );
  }

  const mapaCloud = new Map(produtosAtuaisCloud.map((p) => [p.id, p]));
  const nomeAtor = normalizarTexto(actorName, MAX_DISPLAY_NAME) || 'Membro';
  const clienteNome = normalizarTexto(input.clienteNome, MAX_CLIENTE_NOME);
  const observacoes = normalizarTexto(input.observacoes, MAX_OBSERVACOES);
  const formaPagamento = sanitizarFormaPagamento(input.formaPagamento);

  interface ItemPreparado {
    atualCloud: Produto;
    quantidade: number;
    novaQuantidade: number;
    precoUnitarioCentavos: number;
    subtotalCentavos: number;
  }

  const itensPreparados: ItemPreparado[] = [];
  const idsVistos = new Set<string>();
  let subtotalPedidoCentavos = 0;
  let totalUnidades = 0;

  for (const item of input.itens) {
    if (idsVistos.has(item.productId)) {
      throw new Error('Produto duplicado detectado no pedido.');
    }
    idsVistos.add(item.productId);

    const atualCloud = mapaCloud.get(item.productId);
    if (!atualCloud) {
      throw new Error(
        'Um dos produtos selecionados não existe mais no estoque.'
      );
    }

    const quantidade = sanitizarQuantidade(item.quantidade);
    if (quantidade < 1) {
      throw new Error(
        `Informe uma quantidade válida para "${atualCloud.nome}".`
      );
    }
    if (quantidade > atualCloud.quantidade) {
      throw new Error(
        `Estoque insuficiente para "${atualCloud.nome}": disponível ${atualCloud.quantidade}, solicitado ${quantidade}.`
      );
    }

    const precoUnitarioCentavos = sanitizarPreco(item.precoUnitarioCentavos);
    if (precoUnitarioCentavos === null) {
      throw new Error(
        `Informe um preço unitário válido para "${atualCloud.nome}".`
      );
    }

    const subtotalItem = quantidade * precoUnitarioCentavos;
    if (!Number.isSafeInteger(subtotalItem) || subtotalItem > MAX_PRECO_CENTAVOS) {
      throw new Error(
        `Subtotal excede o limite suportado para "${atualCloud.nome}".`
      );
    }

    subtotalPedidoCentavos += subtotalItem;
    totalUnidades += quantidade;

    itensPreparados.push({
      atualCloud,
      quantidade,
      novaQuantidade: atualCloud.quantidade - quantidade,
      precoUnitarioCentavos,
      subtotalCentavos: subtotalItem,
    });
  }

  if (
    !Number.isSafeInteger(subtotalPedidoCentavos) ||
    subtotalPedidoCentavos > MAX_PRECO_CENTAVOS
  ) {
    throw new Error('O valor total do pedido excede o limite permitido.');
  }

  const descontoLimpo =
    Number.isFinite(input.descontoCentavos) && input.descontoCentavos > 0
      ? Math.round(input.descontoCentavos)
      : 0;
  const descontoCentavos = Math.min(descontoLimpo, subtotalPedidoCentavos);
  const totalCentavos = subtotalPedidoCentavos - descontoCentavos;

  const entryId = gerarIdSeguro('fin');
  const batchId = gerarIdSeguro('venda');
  const resumoItens = gerarResumoItensPedido(
    itensPreparados.map((item) => ({
      productName: normalizarTexto(item.atualCloud.nome, MAX_NOME_PRODUTO),
      quantidade: item.quantidade,
    }))
  ).slice(0, MAX_RESUMO_ITENS);

  const partesResumoMov = ['Venda via Pedido WhatsApp'];
  if (clienteNome) {
    partesResumoMov.push(`Cliente: ${clienteNome}`);
  }
  partesResumoMov.push(FORMAS_PAGAMENTO_LABEL[formaPagamento]);
  partesResumoMov.push(`Total: ${formatarReal(totalCentavos)}`);
  const resumoMovimentacao = partesResumoMov.join(' · ').slice(0, 240);

  // Máximo de 6 itens por lote para manter leituras de regras (existsAfter)
  // bem abaixo do limite de 20 leituras por writeBatch no Firestore.
  const TAMANHO_LOTE = 6;

  try {
    for (let i = 0; i < itensPreparados.length; i += TAMANHO_LOTE) {
      const chunk = itensPreparados.slice(i, i + TAMANHO_LOTE);
      const batch = writeBatch(db);

      if (i === 0) {
        batch.set(doc(db, 'financialEntries', entryId), {
          tipo: 'venda',
          origem: 'pedido_whatsapp',
          clienteNome,
          formaPagamento,
          subtotalCentavos: subtotalPedidoCentavos,
          descontoCentavos,
          totalCentavos,
          totalUnidades,
          totalItensDistintos: itensPreparados.length,
          resumoItens,
          observacoes,
          batchId,
          actorUid: uid,
          actorName: nomeAtor,
          createdAt: serverTimestamp(),
        });
      }

      for (const item of chunk) {
        const movId = gerarIdSeguro('mov');
        const itemId = gerarIdSeguro('item');
        const nomeSanitizado = normalizarTexto(
          item.atualCloud.nome,
          MAX_NOME_PRODUTO
        );
        const categoriaSanitizada = normalizarTexto(
          item.atualCloud.categoria,
          MAX_NOME_CATEGORIA
        );

        // 1. Baixa no estoque do produto
        batch.update(doc(db, 'products', item.atualCloud.id), {
          quantidade: item.novaQuantidade,
          updatedBy: uid,
          updatedAt: serverTimestamp(),
        });

        // 2. Registro de saída no histórico de movimentações
        batch.set(doc(db, 'stockMovements', movId), {
          productId: item.atualCloud.id,
          productName: nomeSanitizado,
          categoria: categoriaSanitizada,
          tipo: 'saida',
          quantidadeAnterior: item.atualCloud.quantidade,
          quantidadeNova: item.novaQuantidade,
          delta: -item.quantidade,
          resumoAlteracoes: resumoMovimentacao,
          actorUid: uid,
          actorName: nomeAtor,
          batchId,
          createdAt: serverTimestamp(),
        });

        // 3. Item detalhado da venda com snapshot de preço
        batch.set(doc(db, 'financialEntries', entryId, 'items', itemId), {
          entryId,
          productId: item.atualCloud.id,
          productName: nomeSanitizado,
          categoria: categoriaSanitizada,
          quantidade: item.quantidade,
          precoUnitarioCentavos: item.precoUnitarioCentavos,
          subtotalCentavos: item.subtotalCentavos,
          actorUid: uid,
          createdAt: serverTimestamp(),
        });
      }

      await batch.commit();
    }

    return {
      entryId,
      batchId,
      totalCentavos,
      totalUnidades,
    };
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `financialEntries/${entryId}`
    );
  }
}

export function assinarLancamentosFinanceirosCloud(
  limiteRegistros: number,
  onData: (lancamentos: LancamentoFinanceiro[], temMais: boolean) => void,
  onError: (error: Error) => void
): () => void {
  const limiteSeguro = Math.max(20, Math.min(500, Math.floor(limiteRegistros)));
  const q = query(
    collection(db, 'financialEntries'),
    orderBy('createdAt', 'desc'),
    limit(limiteSeguro + 1)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const temMais = snapshot.docs.length > limiteSeguro;
      const docsVisiveis = temMais
        ? snapshot.docs.slice(0, limiteSeguro)
        : snapshot.docs;

      const lista: LancamentoFinanceiro[] = docsVisiveis.map((docSnap) => {
        const d = docSnap.data();
        const subtotalCentavos = sanitizarPreco(Number(d.subtotalCentavos)) ?? 0;
        const descontoCentavos = sanitizarPreco(Number(d.descontoCentavos)) ?? 0;
        const totalCentavos =
          sanitizarPreco(Number(d.totalCentavos)) ??
          Math.max(0, subtotalCentavos - descontoCentavos);

        return {
          id: docSnap.id,
          tipo: 'venda',
          origem: 'pedido_whatsapp',
          clienteNome: typeof d.clienteNome === 'string' ? d.clienteNome : '',
          formaPagamento: sanitizarFormaPagamento(d.formaPagamento),
          subtotalCentavos,
          descontoCentavos,
          totalCentavos,
          totalUnidades: Math.max(1, sanitizarQuantidade(Number(d.totalUnidades))),
          totalItensDistintos: Math.max(
            1,
            Math.min(MAX_ITENS_PEDIDO, sanitizarQuantidade(Number(d.totalItensDistintos)))
          ),
          resumoItens:
            typeof d.resumoItens === 'string' && d.resumoItens.trim() !== ''
              ? d.resumoItens
              : 'Pedido de venda',
          observacoes: typeof d.observacoes === 'string' ? d.observacoes : '',
          batchId: typeof d.batchId === 'string' ? d.batchId : '',
          actorUid: typeof d.actorUid === 'string' ? d.actorUid : '',
          actorName:
            typeof d.actorName === 'string' && d.actorName.trim() !== ''
              ? d.actorName
              : 'Membro',
          criadoEm: timestampParaIso(d.createdAt),
        };
      });

      lista.sort((a, b) => {
        const cmpTempo = b.criadoEm.localeCompare(a.criadoEm);
        if (cmpTempo !== 0) return cmpTempo;
        return b.id.localeCompare(a.id);
      });

      onData(lista, temMais);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'financialEntries');
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function carregarItensLancamentoCloud(
  entryId: string
): Promise<ItemLancamentoFinanceiro[]> {
  const path = `financialEntries/${entryId}/items`;
  try {
    const q = query(collection(db, 'financialEntries', entryId, 'items'), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((docSnap) => {
        const d = docSnap.data();
        const quantidade = Math.max(1, sanitizarQuantidade(Number(d.quantidade)));
        const precoUnitarioCentavos =
          sanitizarPreco(Number(d.precoUnitarioCentavos)) ?? 0;
        const subtotalCentavos =
          sanitizarPreco(Number(d.subtotalCentavos)) ??
          quantidade * precoUnitarioCentavos;

        return {
          id: docSnap.id,
          entryId: typeof d.entryId === 'string' ? d.entryId : entryId,
          productId: typeof d.productId === 'string' ? d.productId : '',
          productName:
            typeof d.productName === 'string' ? d.productName : 'Produto',
          categoria: typeof d.categoria === 'string' ? d.categoria : 'Geral',
          quantidade,
          precoUnitarioCentavos,
          subtotalCentavos,
          criadoEm: timestampParaIso(d.createdAt),
        };
      })
      .sort((a, b) => a.productName.localeCompare(b.productName, 'pt-BR'));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// =========================================================================
// Sincronização em Lote de Lista de Estoque & Padronização em MAIÚSCULO
// =========================================================================

export async function aplicarPlanoSincronizacaoCloud(
  plano: PlanoSincronizacaoCatalogo,
  uid: string,
  actorName: string
): Promise<{
  totalCriados: number;
  totalAtualizados: number;
  totalZerados: number;
  totalMaiusculas: number;
}> {
  const nomeAtor = normalizarTexto(actorName, MAX_DISPLAY_NAME) || 'Membro';
  const batchId = gerarIdSeguro('sync');

  type OperacaoLote =
    | {
        kind: 'create';
        nome: string;
        categoria: string;
        quantidade: number;
        estoqueMinimo: number;
        precoCentavos: number | null;
      }
    | {
        kind: 'update';
        produto: Produto;
        nomeNovo: string;
        quantidadeNova: number;
        resumo: string;
      };

  const operacoes: OperacaoLote[] = [];

  for (const c of plano.criacoes) {
    const nome = paraMaiusculoPtBR(c.nome).slice(0, MAX_NOME_PRODUTO);
    const categoria = normalizarTexto(c.categoria, MAX_NOME_CATEGORIA);
    if (nome.length < 2 || categoria.length < 2) continue;
    operacoes.push({
      kind: 'create',
      nome,
      categoria,
      quantidade: sanitizarQuantidade(c.quantidade),
      estoqueMinimo: sanitizarQuantidade(c.estoqueMinimo),
      precoCentavos: sanitizarPreco(c.precoCentavos),
    });
  }

  for (const u of plano.atualizacoesLista) {
    const nomeNovo = paraMaiusculoPtBR(u.nomeNovo).slice(0, MAX_NOME_PRODUTO);
    const qtdNova = sanitizarQuantidade(u.quantidadeNova);
    const partes: string[] = [`Atualização em lote (${u.produto.categoria})`];
    if (u.produto.nome !== nomeNovo) {
      partes.push(`Nome: ${u.produto.nome} → ${nomeNovo}`);
    }
    operacoes.push({
      kind: 'update',
      produto: u.produto,
      nomeNovo,
      quantidadeNova: qtdNova,
      resumo: partes.join(' · ').slice(0, 240),
    });
  }

  for (const z of plano.zerados) {
    const nomeNovo = paraMaiusculoPtBR(z.nomeNovo).slice(0, MAX_NOME_PRODUTO);
    const partes: string[] = ['Zerado (ausente na nova lista)'];
    if (z.produto.nome !== nomeNovo) {
      partes.push(`Nome em maiúsculo`);
    }
    operacoes.push({
      kind: 'update',
      produto: z.produto,
      nomeNovo,
      quantidadeNova: 0,
      resumo: partes.join(' · ').slice(0, 240),
    });
  }

  for (const m of plano.maiusculasOutros) {
    const nomeNovo = paraMaiusculoPtBR(m.nomeNovo).slice(0, MAX_NOME_PRODUTO);
    if (m.produto.nome === nomeNovo) continue;
    operacoes.push({
      kind: 'update',
      produto: m.produto,
      nomeNovo,
      quantidadeNova: m.produto.quantidade,
      resumo: `Padronização em maiúsculo: ${m.produto.nome} → ${nomeNovo}`.slice(
        0,
        240
      ),
    });
  }

  if (operacoes.length === 0) {
    return {
      totalCriados: 0,
      totalAtualizados: 0,
      totalZerados: 0,
      totalMaiusculas: 0,
    };
  }

  // Máximo de 6 operações por lote para respeitar o limite de leituras de regras (existsAfter)
  const TAMANHO_LOTE = 6;

  try {
    for (let i = 0; i < operacoes.length; i += TAMANHO_LOTE) {
      const chunk = operacoes.slice(i, i + TAMANHO_LOTE);
      const batch = writeBatch(db);

      for (const op of chunk) {
        const movId = gerarIdSeguro('mov');

        if (op.kind === 'create') {
          const prodId = gerarIdSeguro('prod');
          const resumoCriacao =
            op.precoCentavos !== null
              ? `Cadastro em lote · Preço: ${formatarReal(op.precoCentavos)} · Mín.: ${op.estoqueMinimo}`
              : `Cadastro em lote · Mín.: ${op.estoqueMinimo}`;

          batch.set(doc(db, 'products', prodId), {
            nome: op.nome,
            categoria: op.categoria,
            quantidade: op.quantidade,
            estoqueMinimo: op.estoqueMinimo,
            precoCentavos: op.precoCentavos,
            createdBy: uid,
            updatedBy: uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });

          batch.set(doc(db, 'stockMovements', movId), {
            productId: prodId,
            productName: op.nome,
            categoria: op.categoria,
            tipo: 'criacao',
            quantidadeAnterior: 0,
            quantidadeNova: op.quantidade,
            delta: op.quantidade,
            resumoAlteracoes: resumoCriacao.slice(0, 240),
            actorUid: uid,
            actorName: nomeAtor,
            batchId,
            createdAt: serverTimestamp(),
          });
        } else {
          const delta = op.quantidadeNova - op.produto.quantidade;
          const tipo: TipoMovimentacao =
            delta > 0 ? 'entrada' : delta < 0 ? 'saida' : 'edicao';

          const mudouNome = op.produto.nome !== op.nomeNovo;

          if (mudouNome) {
            batch.update(doc(db, 'products', op.produto.id), {
              nome: op.nomeNovo,
              categoria: op.produto.categoria,
              quantidade: op.quantidadeNova,
              estoqueMinimo: op.produto.estoqueMinimo,
              precoCentavos: op.produto.precoCentavos,
              updatedBy: uid,
              updatedAt: serverTimestamp(),
            });
          } else {
            batch.update(doc(db, 'products', op.produto.id), {
              quantidade: op.quantidadeNova,
              updatedBy: uid,
              updatedAt: serverTimestamp(),
            });
          }

          batch.set(doc(db, 'stockMovements', movId), {
            productId: op.produto.id,
            productName: op.nomeNovo,
            categoria: normalizarTexto(op.produto.categoria, MAX_NOME_CATEGORIA),
            tipo,
            quantidadeAnterior: op.produto.quantidade,
            quantidadeNova: op.quantidadeNova,
            delta,
            resumoAlteracoes: op.resumo,
            actorUid: uid,
            actorName: nomeAtor,
            batchId,
            createdAt: serverTimestamp(),
          });
        }
      }

      await batch.commit();
    }

    return {
      totalCriados: plano.criacoes.length,
      totalAtualizados: plano.atualizacoesLista.length,
      totalZerados: plano.zerados.length,
      totalMaiusculas: plano.maiusculasOutros.length,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'products');
  }
}

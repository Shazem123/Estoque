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
  CATEGORIAS_PADRAO,
  CategoriaItem,
  ConviteEquipe,
  ESTOQUE_MINIMO_PADRAO,
  MembroEquipe,
  PapelMembro,
  Produto,
  ProdutoInput,
} from '../types/inventory';

export const BOOTSTRAP_ADMIN_EMAIL = 'shazemstarve.io@gmail.com';

const MAX_NOME_PRODUTO = 120;
const MAX_NOME_CATEGORIA = 60;
const MAX_QUANTIDADE = 1_000_000;
const MAX_PRECO_CENTAVOS = 1_000_000_000;
const MAX_DISPLAY_NAME = 100;
const MAX_EMAIL = 160;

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
  uid: string
): Promise<void> {
  const id = gerarIdSeguro('prod');
  const nome = normalizarTexto(input.nome, MAX_NOME_PRODUTO);
  const categoria = normalizarTexto(input.categoria, MAX_NOME_CATEGORIA);

  if (nome.length < 2) {
    throw new Error('O nome do produto precisa ter pelo menos 2 caracteres.');
  }
  if (categoria.length < 2 || categoria.toLowerCase() === 'todas') {
    throw new Error('Selecione uma categoria válida para o produto.');
  }

  try {
    await setDoc(doc(db, 'products', id), {
      nome,
      categoria,
      quantidade: sanitizarQuantidade(input.quantidade),
      estoqueMinimo: sanitizarQuantidade(input.estoqueMinimo),
      precoCentavos: sanitizarPreco(input.precoCentavos),
      createdBy: uid,
      updatedBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `products/${id}`);
  }
}

export async function atualizarProdutoCloud(
  id: string,
  input: ProdutoInput,
  uid: string
): Promise<void> {
  const nome = normalizarTexto(input.nome, MAX_NOME_PRODUTO);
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

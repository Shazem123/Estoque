import React, { useEffect, useState } from 'react';
import { Minus, Plus, X } from 'lucide-react';
import {
  CATEGORIAS_PADRAO,
  CategoriaProduto,
  ESTOQUE_MINIMO_PADRAO,
  Produto,
  ProdutoInput,
} from '../types/inventory';
import {
  centavosParaInput,
  parseInputParaCentavos,
} from '../utils/currency';

interface ProductFormModalProps {
  aberto: boolean;
  produtoEmEdicao: Produto | null;
  categorias: CategoriaProduto[];
  onFechar: () => void;
  onSalvar: (dados: ProdutoInput) => void;
}

export function ProductFormModal({
  aberto,
  produtoEmEdicao,
  categorias,
  onFechar,
  onSalvar,
}: ProductFormModalProps) {
  const categoriaPadrao = categorias[0] ?? '';
  const [nome, setNome] = useState('');
  const [categoria, setCategoria] = useState<CategoriaProduto>(categoriaPadrao);
  const [quantidadeTexto, setQuantidadeTexto] = useState('0');
  const [estoqueMinimoTexto, setEstoqueMinimoTexto] = useState(
    String(ESTOQUE_MINIMO_PADRAO)
  );
  const [precoTexto, setPrecoTexto] = useState('');
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (!aberto) return;

    if (produtoEmEdicao) {
      setNome(produtoEmEdicao.nome);
      setCategoria(produtoEmEdicao.categoria);
      setQuantidadeTexto(String(produtoEmEdicao.quantidade));
      setEstoqueMinimoTexto(String(produtoEmEdicao.estoqueMinimo));
      setPrecoTexto(centavosParaInput(produtoEmEdicao.precoCentavos));
    } else {
      setNome('');
      setCategoria(categoriaPadrao);
      setQuantidadeTexto('1');
      setEstoqueMinimoTexto(String(ESTOQUE_MINIMO_PADRAO));
      setPrecoTexto('');
    }
    setErro(null);
  }, [aberto, produtoEmEdicao, categoriaPadrao]);

  useEffect(() => {
    if (!aberto) return;
    const aoPressionarTecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onFechar();
      }
    };
    window.addEventListener('keydown', aoPressionarTecla);
    return () => window.removeEventListener('keydown', aoPressionarTecla);
  }, [aberto, onFechar]);

  if (!aberto) return null;

  const quantidadeAtual = Math.max(0, parseInt(quantidadeTexto || '0', 10) || 0);
  const estoqueMinimoAtual = Math.max(
    0,
    parseInt(estoqueMinimoTexto || '0', 10) || 0
  );

  const alterarQuantidadeModal = (delta: number) => {
    const proxima = Math.max(0, quantidadeAtual + delta);
    setQuantidadeTexto(String(proxima));
  };

  const alterarEstoqueMinimoModal = (delta: number) => {
    const proximo = Math.max(0, estoqueMinimoAtual + delta);
    setEstoqueMinimoTexto(String(proximo));
  };

  const aoSairDoCampoPreco = () => {
    if (precoTexto.trim() === '') return;
    const resultado = parseInputParaCentavos(precoTexto);
    if (resultado.ok && resultado.centavos !== null) {
      setPrecoTexto(centavosParaInput(resultado.centavos));
    }
  };

  const aoEnviar = (e: React.FormEvent) => {
    e.preventDefault();
    setErro(null);

    const nomeLimpo = nome.trim().replace(/\s+/g, ' ');
    if (nomeLimpo.length < 2 || nomeLimpo.length > 120) {
      setErro('Informe o nome do produto (entre 2 e 120 caracteres).');
      return;
    }

    const categoriaLimpa = categoria.trim().replace(/\s+/g, ' ');
    if (
      categoriaLimpa.length < 2 ||
      categoriaLimpa.length > 60 ||
      categoriaLimpa.toLowerCase() === 'todas'
    ) {
      setErro('Informe uma categoria válida (entre 2 e 60 caracteres).');
      return;
    }

    // Validação explícita contra estoque negativo
    const qtdBruta = Number(quantidadeTexto);
    if (
      quantidadeTexto.trim() === '' ||
      !Number.isFinite(qtdBruta) ||
      qtdBruta < 0 ||
      qtdBruta > 1_000_000 ||
      !Number.isInteger(qtdBruta)
    ) {
      setErro('A quantidade em estoque deve ser um número inteiro maior ou igual a 0.');
      return;
    }

    // Validação explícita do estoque mínimo
    const minimoBruto = Number(estoqueMinimoTexto);
    if (
      estoqueMinimoTexto.trim() === '' ||
      !Number.isFinite(minimoBruto) ||
      minimoBruto < 0 ||
      minimoBruto > 1_000_000 ||
      !Number.isInteger(minimoBruto)
    ) {
      setErro('O estoque mínimo deve ser um número inteiro maior ou igual a 0.');
      return;
    }

    // Validação explícita do preço opcional apenas em Real (R$) com centavos
    const resultadoPreco = parseInputParaCentavos(precoTexto);
    if (!resultadoPreco.ok) {
      setErro(resultadoPreco.erro);
      return;
    }

    onSalvar({
      nome: nomeLimpo,
      categoria: categoriaLimpa,
      quantidade: qtdBruta,
      estoqueMinimo: minimoBruto,
      precoCentavos: resultadoPreco.centavos,
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="titulo-modal-produto"
      className="fixed inset-0 z-40 flex items-center justify-center bg-zinc-950/60 p-4 backdrop-blur-xs"
      onClick={onFechar}
    >
      <div
        className="w-full max-w-md rounded-xl border border-zinc-200 bg-white p-6 shadow-xl dark:border-zinc-800 dark:bg-zinc-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4">
          <h2
            id="titulo-modal-produto"
            className="font-display text-lg font-semibold text-zinc-900 dark:text-zinc-50"
          >
            {produtoEmEdicao ? 'Editar produto' : 'Novo produto'}
          </h2>
          <button
            type="button"
            onClick={onFechar}
            aria-label="Fechar janela"
            className="rounded-md p-1.5 text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900 cursor-pointer dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={aoEnviar} className="mt-5 space-y-4">
          {/* Nome */}
          <div>
            <label
              htmlFor="produto-nome"
              className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              Nome do produto
            </label>
            <input
              id="produto-nome"
              type="text"
              autoFocus
              required
              maxLength={120}
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              placeholder="Ex.: Body Splash Infinity 200ml"
              className="mt-1.5 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-[#E11D74] focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-[#F43F8E]"
            />
          </div>

          {/* Categoria */}
          <div>
            <label
              htmlFor="produto-categoria"
              className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              Categoria
            </label>
            {categorias.length > 0 ? (
              <select
                id="produto-categoria"
                value={categoria}
                onChange={(e) => setCategoria(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-[#E11D74] focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-[#F43F8E]"
              >
                {(categorias.includes(categoria) || !categoria
                  ? categorias
                  : [...categorias, categoria]
                ).map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            ) : (
              <input
                id="produto-categoria"
                type="text"
                required
                maxLength={60}
                value={categoria}
                onChange={(e) => setCategoria(e.target.value)}
                placeholder="Ex.: Perfumaria, Body Splash, Skincare..."
                className="mt-1.5 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-[#E11D74] focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-[#F43F8E]"
              />
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {/* Quantidade em estoque (>= 0) */}
            <div>
              <label
                htmlFor="produto-quantidade"
                className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                Quantidade atual
              </label>
              <div className="mt-1.5 flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => alterarQuantidadeModal(-1)}
                  disabled={quantidadeAtual === 0}
                  aria-label="Diminuir quantidade"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-35 cursor-pointer dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                >
                  <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <input
                  id="produto-quantidade"
                  type="number"
                  min={0}
                  step={1}
                  inputMode="numeric"
                  value={quantidadeTexto}
                  onChange={(e) => {
                    const valor = e.target.value;
                    if (valor.startsWith('-')) return;
                    setQuantidadeTexto(valor);
                  }}
                  className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-2 text-center font-mono text-sm font-medium text-zinc-900 tabular-nums focus:border-[#E11D74] focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-[#F43F8E]"
                />
                <button
                  type="button"
                  onClick={() => alterarQuantidadeModal(1)}
                  aria-label="Aumentar quantidade"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 cursor-pointer dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Estoque mínimo (>= 0) */}
            <div>
              <label
                htmlFor="produto-estoque-minimo"
                className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                Estoque mínimo
              </label>
              <div className="mt-1.5 flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => alterarEstoqueMinimoModal(-1)}
                  disabled={estoqueMinimoAtual === 0}
                  aria-label="Diminuir estoque mínimo"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-35 cursor-pointer dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                >
                  <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <input
                  id="produto-estoque-minimo"
                  type="number"
                  min={0}
                  step={1}
                  inputMode="numeric"
                  value={estoqueMinimoTexto}
                  onChange={(e) => {
                    const valor = e.target.value;
                    if (valor.startsWith('-')) return;
                    setEstoqueMinimoTexto(valor);
                  }}
                  className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-2 text-center font-mono text-sm font-medium text-zinc-900 tabular-nums focus:border-[#E11D74] focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-[#F43F8E]"
                />
                <button
                  type="button"
                  onClick={() => alterarEstoqueMinimoModal(1)}
                  aria-label="Aumentar estoque mínimo"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 cursor-pointer dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          {/* Preço opcional em BRL */}
          <div>
            <label
              htmlFor="produto-preco"
              className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              Preço (opcional)
            </label>
            <div className="relative mt-1.5">
              <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 font-mono text-xs font-medium text-zinc-500 dark:text-zinc-400">
                R$
              </span>
              <input
                id="produto-preco"
                type="text"
                inputMode="decimal"
                value={precoTexto}
                onChange={(e) => {
                  const proximo = e.target.value;
                  // Impede digitação de sinal negativo no campo de preço
                  if (proximo.includes('-')) return;
                  setPrecoTexto(proximo);
                }}
                onBlur={aoSairDoCampoPreco}
                placeholder="0,00"
                className="h-9 w-full rounded-lg border border-zinc-200 bg-white pr-3 pl-9 font-mono text-sm text-zinc-900 tabular-nums placeholder:text-zinc-400 focus:border-[#E11D74] focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-[#F43F8E]"
              />
            </div>
          </div>

          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Itens entre 1 e o estoque mínimo aparecem como Estoque baixo. Preço aceito apenas em Real (R$) com centavos.
          </p>

          {erro && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300"
            >
              {erro}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onFechar}
              className="rounded-lg border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-50 cursor-pointer dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#E11D74] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#BE185D] cursor-pointer dark:bg-[#F43F8E] dark:text-zinc-950 dark:hover:bg-[#E11D74] dark:hover:text-white"
            >
              {produtoEmEdicao ? 'Salvar alterações' : 'Adicionar produto'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

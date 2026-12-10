import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  FileText,
  PackageOpen,
} from 'lucide-react';
import {
  FecharVendaPedidoInput,
  ItemLancamentoFinanceiro,
  LancamentoFinanceiro,
  Produto,
  SubAbaLista,
} from '../types/inventory';
import {
  agruparProdutosParaLista,
  formatarListaEstoqueTexto,
  FormatoListaExportacao,
} from '../utils/stockListExport';
import { SalesLedgerPanel } from './SalesLedgerPanel';
import { WhatsAppOrderBuilder } from './WhatsAppOrderBuilder';

interface StockListExportPanelProps {
  subAba: SubAbaLista;
  onChangeSubAba: (subAba: SubAbaLista) => void;
  produtosLista: Produto[];
  produtosCloud: Produto[];
  temAlteracoesPendentes: boolean;
  onAbrirRevisaoPendencias: () => void;
  onFecharVenda: (input: FecharVendaPedidoInput) => Promise<{
    totalCentavos: number;
    totalUnidades: number;
  }>;
  lancamentosFinanceiros: LancamentoFinanceiro[];
  carregandoFinanceiro: boolean;
  temMaisFinanceiro: boolean;
  onCarregarMaisFinanceiro: () => void;
  onCarregarItensLancamento: (
    entryId: string
  ) => Promise<ItemLancamentoFinanceiro[]>;
  onVoltar: () => void;
  onCopiado?: (mensagem?: string) => void;
}

const OPCOES_SUB_ABA: { id: SubAbaLista; rotulo: string }[] = [
  { id: 'pedido', rotulo: 'Pedido WhatsApp' },
  { id: 'vendas', rotulo: 'Vendas lançadas' },
  { id: 'lista', rotulo: 'Lista de estoque' },
];

const OPCOES_FORMATO: { id: FormatoListaExportacao; rotulo: string }[] = [
  { id: 'simples', rotulo: 'Lista compacta' },
  { id: 'json', rotulo: 'JSON' },
];

export function StockListExportPanel({
  subAba,
  onChangeSubAba,
  produtosLista,
  produtosCloud,
  temAlteracoesPendentes,
  onAbrirRevisaoPendencias,
  onFecharVenda,
  lancamentosFinanceiros,
  carregandoFinanceiro,
  temMaisFinanceiro,
  onCarregarMaisFinanceiro,
  onCarregarItensLancamento,
  onVoltar,
  onCopiado,
}: StockListExportPanelProps) {
  const [formato, setFormato] = useState<FormatoListaExportacao>('simples');
  const [copiadoRecentemente, setCopiadoRecentemente] = useState(false);
  const [erroCopia, setErroCopia] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (!copiadoRecentemente) return;
    const timer = window.setTimeout(() => setCopiadoRecentemente(false), 2400);
    return () => window.clearTimeout(timer);
  }, [copiadoRecentemente]);

  const grupos = useMemo(
    () => agruparProdutosParaLista(produtosLista),
    [produtosLista]
  );

  const textoGerado = useMemo(
    () => formatarListaEstoqueTexto(grupos, formato),
    [grupos, formato]
  );

  const metricas = useMemo(() => {
    let totalItens = 0;
    for (const grupo of grupos) {
      totalItens += grupo.itens.length;
    }
    return {
      totalCategorias: grupos.length,
      totalItens,
    };
  }, [grupos]);

  const selecionarTexto = () => {
    const el = textareaRef.current;
    if (!el) return;
    el.focus();
    el.select();
  };

  const copiarLista = async () => {
    if (!textoGerado) return;
    setErroCopia(null);

    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(textoGerado);
      } else {
        throw new Error('Clipboard API indisponível');
      }
      setCopiadoRecentemente(true);
      onCopiado?.('Lista copiada para a área de transferência.');
    } catch {
      try {
        const el = textareaRef.current;
        if (!el) throw new Error('Área de texto indisponível');
        el.focus();
        el.select();
        const ok = document.execCommand('copy');
        if (!ok) throw new Error('Falha ao copiar');
        setCopiadoRecentemente(true);
        onCopiado?.('Lista copiada para a área de transferência.');
      } catch {
        setErroCopia(
          'Não foi possível copiar automaticamente. Clique em "Selecionar tudo" e use Ctrl+C.'
        );
      }
    }
  };

  const baixarArquivo = () => {
    if (!textoGerado) return;
    const extensao = formato === 'json' ? 'json' : 'txt';
    const mime =
      formato === 'json'
        ? 'application/json;charset=utf-8'
        : 'text/plain;charset=utf-8';
    const blob = new Blob([textoGerado], { type: mime });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const dataHoje = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `lista-estoque-wepink-${dataHoje}.${extensao}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <section
      aria-label="Pedidos WhatsApp, vendas lançadas e exportação de estoque"
      className="space-y-5"
    >
      {/* Barra superior de retorno e alternância entre Pedido, Vendas e Lista */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <button
          type="button"
          onClick={onVoltar}
          className="inline-flex min-h-[38px] items-center gap-2 self-start rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 hover:text-zinc-900 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E11D74] dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
        >
          <ArrowLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Voltar ao Estoque</span>
        </button>

        <div
          role="tablist"
          aria-label="Modo de pedidos e exportação"
          className="inline-flex items-center gap-1 self-start overflow-x-auto rounded-lg border border-zinc-200 bg-zinc-100 p-1 sm:self-auto dark:border-zinc-800 dark:bg-zinc-900"
        >
          {OPCOES_SUB_ABA.map((opcao) => {
            const ativo = subAba === opcao.id;
            return (
              <button
                key={opcao.id}
                type="button"
                role="tab"
                aria-selected={ativo}
                onClick={() => onChangeSubAba(opcao.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                  ativo
                    ? 'bg-white text-[#E11D74] shadow-xs dark:bg-zinc-800 dark:text-[#F43F8E]'
                    : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                }`}
              >
                {opcao.rotulo}
              </button>
            );
          })}
        </div>
      </div>

      {subAba === 'pedido' && (
        <WhatsAppOrderBuilder
          produtosCloud={produtosCloud}
          temAlteracoesPendentes={temAlteracoesPendentes}
          onAbrirRevisaoPendencias={onAbrirRevisaoPendencias}
          onFecharVenda={onFecharVenda}
          onCopiado={() =>
            onCopiado?.('Mensagem do pedido copiada para o WhatsApp.')
          }
          onVerVendasLancadas={() => onChangeSubAba('vendas')}
          onVoltarEstoque={onVoltar}
        />
      )}

      {subAba === 'vendas' && (
        <SalesLedgerPanel
          lancamentos={lancamentosFinanceiros}
          carregando={carregandoFinanceiro}
          temMais={temMaisFinanceiro}
          onCarregarMais={onCarregarMaisFinanceiro}
          onCarregarItens={onCarregarItensLancamento}
          onIrParaPedido={() => onChangeSubAba('pedido')}
        />
      )}

      {subAba === 'lista' && (
        <div className="space-y-4">
          {temAlteracoesPendentes && (
            <div
              role="status"
              className="rounded-lg border border-amber-200 bg-amber-50/80 px-4 py-2.5 text-xs text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200"
            >
              Esta lista inclui as alterações pendentes atuais da sua sessão. Lembre-se de clicar em <strong>Revisar e salvar</strong> para gravá-las na nuvem.
            </div>
          )}

          {metricas.totalItens === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-zinc-200 bg-white px-6 py-14 text-center dark:border-zinc-800 dark:bg-zinc-900">
              <PackageOpen
                className="h-9 w-9 text-zinc-400 dark:text-zinc-500"
                aria-hidden="true"
              />
              <h2 className="mt-4 text-base font-semibold text-zinc-900 dark:text-zinc-100">
                Nenhum produto disponível no estoque no momento
              </h2>
              <p className="mt-1.5 max-w-md text-sm text-zinc-500 dark:text-zinc-400">
                Somente produtos com quantidade maior que zero são incluídos na lista de exportação.
              </p>
              <div className="mt-5">
                <button
                  type="button"
                  onClick={onVoltar}
                  className="rounded-lg bg-[#E11D74] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#BE185D] cursor-pointer dark:bg-[#F43F8E] dark:text-zinc-950 dark:hover:bg-[#E11D74] dark:hover:text-white"
                >
                  Voltar ao Estoque
                </button>
              </div>
            </div>
          ) : (
            <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
              {/* Cabeçalho do painel com métricas, formato e ações de cópia */}
              <div className="flex flex-col gap-3 border-b border-zinc-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <FileText
                      className="h-4 w-4 text-[#E11D74] shrink-0 dark:text-[#F43F8E]"
                      aria-hidden="true"
                    />
                    <h2 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-50">
                      Texto pronto para copiar
                    </h2>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                    <span>
                      <strong className="font-mono font-semibold text-zinc-800 tabular-nums dark:text-zinc-200">
                        {metricas.totalCategorias}
                      </strong>{' '}
                      {metricas.totalCategorias === 1
                        ? 'categoria'
                        : 'categorias'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="text-emerald-600 dark:text-emerald-400">
                      <strong className="font-mono font-semibold tabular-nums">
                        {metricas.totalItens}
                      </strong>{' '}
                      {metricas.totalItens === 1
                        ? 'produto disponível'
                        : 'produtos disponíveis'}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <div
                    role="tablist"
                    aria-label="Formato da lista exportada"
                    className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-zinc-100 p-0.5 dark:border-zinc-800 dark:bg-zinc-950"
                  >
                    {OPCOES_FORMATO.map((opcao) => {
                      const ativo = formato === opcao.id;
                      return (
                        <button
                          key={opcao.id}
                          type="button"
                          role="tab"
                          aria-selected={ativo}
                          onClick={() => setFormato(opcao.id)}
                          className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            ativo
                              ? 'bg-white text-[#E11D74] shadow-xs dark:bg-zinc-800 dark:text-[#F43F8E]'
                              : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                          }`}
                        >
                          {opcao.rotulo}
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={selecionarTexto}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-50 whitespace-nowrap shrink-0 cursor-pointer dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                  >
                    Selecionar tudo
                  </button>

                  <button
                    type="button"
                    onClick={baixarArquivo}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-50 whitespace-nowrap shrink-0 cursor-pointer dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                  >
                    <Download
                      className="h-3.5 w-3.5 shrink-0"
                      aria-hidden="true"
                    />
                    <span>Baixar {formato === 'json' ? '.json' : '.txt'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void copiarLista()}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#E11D74] px-4 py-2 text-xs sm:text-sm font-medium text-white transition-colors hover:bg-[#BE185D] active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E11D74] dark:bg-[#F43F8E] dark:text-zinc-950 dark:hover:bg-[#E11D74] dark:hover:text-white"
                  >
                    {copiadoRecentemente ? (
                      <>
                        <Check
                          className="h-4 w-4 shrink-0"
                          aria-hidden="true"
                        />
                        <span>Copiado</span>
                      </>
                    ) : (
                      <>
                        <Copy
                          className="h-4 w-4 shrink-0"
                          aria-hidden="true"
                        />
                        <span>Copiar lista</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {erroCopia && (
                <div
                  role="alert"
                  className="border-b border-red-200 bg-red-50 px-5 py-2.5 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300"
                >
                  {erroCopia}
                </div>
              )}

              {/* Área de texto selecionável */}
              <div className="p-5">
                <label htmlFor="texto-lista-exportada" className="sr-only">
                  Lista de produtos disponíveis separada por categorias
                </label>
                <textarea
                  id="texto-lista-exportada"
                  ref={textareaRef}
                  readOnly
                  value={textoGerado}
                  rows={Math.min(
                    26,
                    Math.max(10, textoGerado.split('\n').length + 1)
                  )}
                  spellCheck={false}
                  onFocus={(e) => e.currentTarget.select()}
                  className="w-full resize-y rounded-lg border border-zinc-200 bg-zinc-50 p-4 font-mono text-xs leading-relaxed text-zinc-900 focus:border-[#E11D74] focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-[#F43F8E]"
                />
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

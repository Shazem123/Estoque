import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Download,
  FileJson,
  Upload,
  X,
} from 'lucide-react';
import {
  analisarBackupJson,
  BackupEstoque,
  gerarBackupJson,
} from '../services/inventoryService';
import { CategoriaProduto, Produto } from '../types/inventory';

interface BackupModalProps {
  aberto: boolean;
  produtos: Produto[];
  categorias: CategoriaProduto[];
  onFechar: () => void;
  onExportado: (nomeArquivo: string) => void;
  onConfirmarImportacao: (backup: BackupEstoque) => void;
}

function formatarDataBackup(iso: string): string {
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return 'Data não informada';
  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(data);
}

export function BackupModal({
  aberto,
  produtos,
  categorias,
  onFechar,
  onExportado,
  onConfirmarImportacao,
}: BackupModalProps) {
  const inputArquivoRef = useRef<HTMLInputElement | null>(null);
  const [previaBackup, setPreviaBackup] = useState<BackupEstoque | null>(null);
  const [nomeArquivoSelecionado, setNomeArquivoSelecionado] = useState<
    string | null
  >(null);
  const [erroImportacao, setErroImportacao] = useState<string | null>(null);

  useEffect(() => {
    if (!aberto) {
      setPreviaBackup(null);
      setNomeArquivoSelecionado(null);
      setErroImportacao(null);
      return;
    }

    const aoPressionarTecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onFechar();
      }
    };
    window.addEventListener('keydown', aoPressionarTecla);
    return () => window.removeEventListener('keydown', aoPressionarTecla);
  }, [aberto, onFechar]);

  if (!aberto) return null;

  const aoExportar = () => {
    const { conteudo, nomeArquivo } = gerarBackupJson(produtos, categorias);
    const blob = new Blob([conteudo], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = nomeArquivo;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    onExportado(nomeArquivo);
  };

  const aoSelecionarArquivo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const arquivo = e.target.files?.[0];
    if (!arquivo) return;

    setErroImportacao(null);
    setPreviaBackup(null);
    setNomeArquivoSelecionado(arquivo.name);

    const leitor = new FileReader();
    leitor.onload = () => {
      const texto = typeof leitor.result === 'string' ? leitor.result : '';
      const resultado = analisarBackupJson(texto);
      if (!resultado.ok) {
        setErroImportacao(resultado.erro);
      } else {
        setPreviaBackup(resultado.backup);
      }
    };
    leitor.onerror = () => {
      setErroImportacao('Não foi possível ler o arquivo selecionado.');
    };
    leitor.readAsText(arquivo, 'utf-8');

    // Permite selecionar novamente o mesmo arquivo caso o usuário cancele
    e.target.value = '';
  };

  const limparSelecao = () => {
    setPreviaBackup(null);
    setNomeArquivoSelecionado(null);
    setErroImportacao(null);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="titulo-modal-backup"
      className="fixed inset-0 z-40 flex items-center justify-center bg-zinc-950/60 p-4 backdrop-blur-xs"
      onClick={onFechar}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 shadow-xl dark:border-zinc-800 dark:bg-zinc-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="titulo-modal-backup"
              className="font-display text-lg font-semibold text-zinc-900 dark:text-zinc-50"
            >
              Backup local do estoque
            </h2>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              Exporte ou importe um arquivo JSON para transferir produtos e categorias entre computador e celular.
            </p>
          </div>
          <button
            type="button"
            onClick={onFechar}
            aria-label="Fechar janela de backup"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900 cursor-pointer dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5 space-y-5">
          {/* Seção 1: Exportar */}
          <div className="space-y-3 border-b border-zinc-200 pb-5 dark:border-zinc-800">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Exportar dados deste aparelho
              </h3>
              <span className="font-mono text-xs text-zinc-500 tabular-nums dark:text-zinc-400">
                {produtos.length} {produtos.length === 1 ? 'prod.' : 'prods.'} ·{' '}
                {categorias.length} {categorias.length === 1 ? 'cat.' : 'cats.'}
              </span>
            </div>
            <p className="text-xs text-zinc-600 dark:text-zinc-400">
              Gera um arquivo <span className="font-mono">.json</span> com seu catálogo completo para guardar ou enviar para outro dispositivo.
            </p>
            <button
              type="button"
              onClick={aoExportar}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#E11D74] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#BE185D] active:scale-[0.98] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E11D74] dark:bg-[#F43F8E] dark:text-zinc-950 dark:hover:bg-[#E11D74] dark:hover:text-white"
            >
              <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Exportar backup (.json)</span>
            </button>
          </div>

          {/* Seção 2: Importar */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Importar backup de outro aparelho
            </h3>
            <p className="text-xs text-zinc-600 dark:text-zinc-400">
              Selecione um arquivo <span className="font-mono">.json</span> exportado anteriormente. Você verá um resumo antes de confirmar.
            </p>

            <input
              ref={inputArquivoRef}
              type="file"
              accept=".json,application/json"
              onChange={aoSelecionarArquivo}
              className="hidden"
              aria-label="Selecionar arquivo de backup JSON"
            />

            {!previaBackup && (
              <button
                type="button"
                onClick={() => inputArquivoRef.current?.click()}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-4 py-2.5 text-sm font-medium text-zinc-800 transition-colors hover:bg-zinc-100 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E11D74] dark:border-zinc-700 dark:bg-zinc-800/70 dark:text-zinc-100 dark:hover:bg-zinc-800"
              >
                <Upload className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Selecionar arquivo de backup</span>
              </button>
            )}

            {erroImportacao && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300"
              >
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
                <span>{erroImportacao}</span>
              </div>
            )}

            {previaBackup && (
              <div className="space-y-3 rounded-xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-950/70">
                <div className="flex items-center gap-2 text-xs font-medium text-zinc-900 dark:text-zinc-100">
                  <FileJson
                    className="h-4 w-4 shrink-0 text-[#E11D74] dark:text-[#F43F8E]"
                    aria-hidden="true"
                  />
                  <span className="truncate">
                    {nomeArquivoSelecionado ?? 'Backup válido'}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-600 dark:text-zinc-400">
                  <span className="font-mono tabular-nums">
                    <strong className="font-semibold text-zinc-900 dark:text-zinc-100">
                      {previaBackup.produtos.length}
                    </strong>{' '}
                    {previaBackup.produtos.length === 1 ? 'produto' : 'produtos'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    <strong className="font-semibold text-zinc-900 dark:text-zinc-100">
                      {previaBackup.categorias.length}
                    </strong>{' '}
                    {previaBackup.categorias.length === 1
                      ? 'categoria'
                      : 'categorias'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {formatarDataBackup(previaBackup.exportadoEm)}
                  </span>
                </div>

                <p className="text-xs text-amber-700 dark:text-amber-400">
                  Restaurar este backup substituirá os produtos e categorias salvos atualmente neste aparelho.
                </p>

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={limparSelecao}
                    className="min-h-[40px] rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 cursor-pointer dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={() => onConfirmarImportacao(previaBackup)}
                    className="min-h-[40px] rounded-lg bg-[#E11D74] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-[#BE185D] cursor-pointer dark:bg-[#F43F8E] dark:text-zinc-950 dark:hover:bg-[#E11D74] dark:hover:text-white"
                  >
                    Restaurar este backup
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

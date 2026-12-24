import { db, guardarDefinicoes, type Definicoes, type Movimento, type Produto, type Venda } from './db';

interface Backup {
  app: 'armazem-pwa';
  versao: 1;
  exportadoEm: number;
  produtos: Produto[];
  movimentos: Movimento[];
  vendas: Venda[];
  definicoes: Definicoes[];
}

/** Partilha o ficheiro (ex.: para o Google Drive ou WhatsApp) ou, se não der, descarrega-o. */
export async function exportarBackup(): Promise<'partilhado' | 'descarregado' | 'cancelado'> {
  const dados: Backup = {
    app: 'armazem-pwa',
    versao: 1,
    exportadoEm: Date.now(),
    produtos: await db.produtos.toArray(),
    movimentos: await db.movimentos.toArray(),
    vendas: await db.vendas.toArray(),
    definicoes: await db.definicoes.toArray(),
  };
  const data = new Date().toISOString().slice(0, 10);
  const ficheiro = new File([JSON.stringify(dados)], `armazem-backup-${data}.json`, { type: 'application/json' });

  let resultado: 'partilhado' | 'descarregado' | 'cancelado';
  if (navigator.canShare?.({ files: [ficheiro] })) {
    try {
      await navigator.share({ files: [ficheiro], title: 'Backup do armazém' });
      resultado = 'partilhado';
    } catch (e) {
      if ((e as DOMException).name === 'AbortError') return 'cancelado';
      descarregar(ficheiro);
      resultado = 'descarregado';
    }
  } else {
    descarregar(ficheiro);
    resultado = 'descarregado';
  }
  await guardarDefinicoes({ ultimoBackup: Date.now() });
  return resultado;
}

function descarregar(ficheiro: File) {
  const url = URL.createObjectURL(ficheiro);
  const a = Object.assign(document.createElement('a'), { href: url, download: ficheiro.name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Substitui todos os dados deste dispositivo pelos do ficheiro. */
export async function restaurarBackup(ficheiro: File) {
  let dados: Backup;
  try {
    dados = JSON.parse(await ficheiro.text());
  } catch {
    throw new Error('Este ficheiro não é um backup válido.');
  }
  if (dados?.app !== 'armazem-pwa' || !Array.isArray(dados.produtos)) {
    throw new Error('Este ficheiro não é um backup desta app.');
  }
  await db.transaction('rw', [db.produtos, db.movimentos, db.vendas, db.definicoes], async () => {
    await Promise.all([db.produtos.clear(), db.movimentos.clear(), db.vendas.clear(), db.definicoes.clear()]);
    await db.produtos.bulkAdd(dados.produtos);
    await db.movimentos.bulkAdd(dados.movimentos);
    await db.vendas.bulkAdd(dados.vendas);
    await db.definicoes.bulkAdd(dados.definicoes);
  });
  return { produtos: dados.produtos.length, vendas: dados.vendas.length };
}

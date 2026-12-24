import ReceiptPrinterEncoder from '@point-of-sale/receipt-printer-encoder';
import type { ModeloTalao } from './modelo';

export const colunasPara = (larguraPapel: 58 | 80) => (larguraPapel === 80 ? 48 : 32);

/** Para impressoras que não suportam páginas de código: sem acentos e "EUR" em vez de "€". */
const simplificar = (t: string) =>
  t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/€/g, 'EUR').replace(/[^\x20-\x7e]/g, '?');

export function gerarEscPos(m: ModeloTalao, larguraPapel: 58 | 80, modoSimples: boolean): Uint8Array {
  const colunas = colunasPara(larguraPapel);
  const t = modoSimples ? simplificar : (s: string) => s;
  const e = new ReceiptPrinterEncoder({ columns: colunas, feedBeforeCut: 4 });
  const traco = () => (modoSimples ? e.line('-'.repeat(colunas)) : e.rule());
  const larguraTotal = Math.max(10, Math.min(14, Math.floor(colunas / 3)));
  const colunasLinha = [
    { width: colunas - larguraTotal, align: 'left' as const },
    { width: larguraTotal, align: 'right' as const },
  ];

  e.initialize();
  if (!modoSimples) e.codepage('auto');

  e.align('center').bold(true).size(1, 2).line(t(m.titulo)).size(1, 1).bold(false);
  for (const l of m.cabecalho) e.line(t(l));
  traco();

  e.align('left');
  e.table(colunasLinha, [[t(m.numero), t(m.hora)]]);
  e.line(t(m.data));
  if (m.cliente) e.line(t(`Cliente: ${m.cliente}`));
  if (m.anulado) e.align('center').bold(true).line('*** ANULADO ***').bold(false).align('left');
  traco();

  for (const item of m.itens) {
    e.line(t(item.nome));
    e.table(colunasLinha, [[`  ${t(item.detalhe)}`, t(item.total)]]);
  }
  traco();

  e.bold(true).size(1, 2).table(colunasLinha, [['TOTAL', t(m.total)]]).size(1, 1).bold(false);
  traco();

  e.align('center');
  for (const l of m.rodape) e.line(t(l));
  e.newline(2).cut();

  return e.encode();
}

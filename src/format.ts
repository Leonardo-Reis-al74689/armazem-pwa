const fmtEuro = new Intl.NumberFormat('pt-PT', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtQtd = new Intl.NumberFormat('pt-PT', { maximumFractionDigits: 3 });

/** 650 → "6,50 €" */
export const euro = (centimos: number) => `${fmtEuro.format(centimos / 100)} €`;

/** "6,50" | "6.5" | "6" → 650. Devolve null se não for um valor válido. */
export function lerEuro(texto: string): number | null {
  const limpo = texto.replace(/\s|€/g, '').replace(',', '.');
  if (!/^\d+(\.\d{0,2})?$/.test(limpo)) return null;
  return Math.round(parseFloat(limpo) * 100);
}

/** Aceita vírgula ou ponto como separador decimal. */
export function lerNumero(texto: string): number | null {
  const limpo = texto.replace(/\s/g, '').replace(',', '.');
  if (limpo === '' || !/^-?\d*(\.\d+)?$/.test(limpo)) return null;
  const n = parseFloat(limpo);
  return Number.isFinite(n) ? n : null;
}

export const qtd = (n: number) => fmtQtd.format(n);

export const qtdUnidade = (n: number, unidade: string) =>
  unidade === 'un' ? qtd(n) : `${qtd(n)} ${unidade}`;

export const dataHora = (t: number) =>
  new Date(t).toLocaleString('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });

export const hora = (t: number) =>
  new Date(t).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' });

export const diaLongo = (t: number) => {
  const s = new Date(t).toLocaleDateString('pt-PT', { weekday: 'long', day: 'numeric', month: 'long' });
  return s.charAt(0).toUpperCase() + s.slice(1);
};

export const numeroTalao = (n: number) => String(n).padStart(4, '0');

export function inicioDoDia(t = Date.now()) {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export const UNIDADES = ['un', 'kg', 'g', 'm', 'm²', 'm³', 'L', 'saco', 'cx', 'rolo', 'palete'];

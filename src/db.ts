import Dexie, { type EntityTable } from 'dexie';

/** Preços e totais em cêntimos (inteiros) para evitar erros de arredondamento. */
export interface Produto {
  id: string;
  nome: string;
  codigoBarras?: string;
  preco: number;
  unidade: string;
  stockMinimo: number;
  ativo: boolean;
  criadoEm: number;
  atualizadoEm: number;
}

export type TipoMovimento = 'ENTRADA' | 'SAIDA' | 'ACERTO' | 'VENDA' | 'ANULACAO';

/** O stock de um produto é sempre a soma das quantidades dos seus movimentos. */
export interface Movimento {
  id: string;
  produtoId: string;
  tipo: TipoMovimento;
  quantidade: number; // positiva entra, negativa sai
  nota?: string;
  vendaId?: string;
  criadoEm: number;
}

export interface LinhaVenda {
  produtoId: string;
  nome: string; // copiado do produto: o talão antigo não muda se o nome mudar
  unidade: string;
  qtd: number;
  precoUnit: number; // copiado do produto no momento da venda
  total: number;
}

export interface Venda {
  id: string;
  numero: number;
  clienteNome?: string;
  linhas: LinhaVenda[];
  total: number;
  criadoEm: number;
  anulada?: boolean;
  anuladaEm?: number;
  impressa?: boolean;
}

export type Ligacao = 'serial' | 'ble' | 'sistema';

export interface Definicoes {
  chave: 'loja';
  nomeLoja: string;
  morada: string;
  telefone: string;
  nif: string;
  rodape: string;
  larguraPapel: 58 | 80;
  ligacao: Ligacao;
  modoSimples: boolean;
  ultimoBackup?: number;
}

export const DEFINICOES_PADRAO: Definicoes = {
  chave: 'loja',
  nomeLoja: 'O meu armazém',
  morada: '',
  telefone: '',
  nif: '',
  rodape: 'Obrigado pela preferência',
  larguraPapel: 58,
  ligacao: 'serial',
  modoSimples: false,
};

export const db = new Dexie('armazem') as Dexie & {
  produtos: EntityTable<Produto, 'id'>;
  movimentos: EntityTable<Movimento, 'id'>;
  vendas: EntityTable<Venda, 'id'>;
  definicoes: EntityTable<Definicoes, 'chave'>;
};

db.version(1).stores({
  produtos: 'id, nome, codigoBarras',
  movimentos: 'id, produtoId, vendaId, criadoEm',
  vendas: 'id, &numero, criadoEm',
  definicoes: 'chave',
});

const uid = () => crypto.randomUUID();

export async function lerDefinicoes(): Promise<Definicoes> {
  return { ...DEFINICOES_PADRAO, ...(await db.definicoes.get('loja')) };
}

export async function guardarDefinicoes(parcial: Partial<Definicoes>) {
  const atual = await lerDefinicoes();
  await db.definicoes.put({ ...atual, ...parcial, chave: 'loja' });
}

export function calcularStock(movimentos: Movimento[]): Map<string, number> {
  const stock = new Map<string, number>();
  for (const m of movimentos) {
    stock.set(m.produtoId, arredondarQtd((stock.get(m.produtoId) ?? 0) + m.quantidade));
  }
  return stock;
}

export const arredondarQtd = (n: number) => Math.round(n * 1000) / 1000;

export async function criarProduto(
  dados: Omit<Produto, 'id' | 'criadoEm' | 'atualizadoEm' | 'ativo'>,
  stockInicial: number,
) {
  const agora = Date.now();
  const produto: Produto = { ...dados, id: uid(), ativo: true, criadoEm: agora, atualizadoEm: agora };
  await db.transaction('rw', db.produtos, db.movimentos, async () => {
    await db.produtos.add(produto);
    if (stockInicial !== 0) {
      await db.movimentos.add({
        id: uid(), produtoId: produto.id, tipo: 'ENTRADA', quantidade: stockInicial,
        nota: 'Stock inicial', criadoEm: agora,
      });
    }
  });
  return produto;
}

export async function atualizarProduto(id: string, alteracoes: Partial<Produto>) {
  await db.produtos.update(id, { ...alteracoes, atualizadoEm: Date.now() });
}

export async function registarMovimento(
  produtoId: string, tipo: 'ENTRADA' | 'SAIDA', quantidade: number, nota?: string,
) {
  await db.movimentos.add({
    id: uid(), produtoId, tipo, nota: nota || undefined, criadoEm: Date.now(),
    quantidade: tipo === 'ENTRADA' ? Math.abs(quantidade) : -Math.abs(quantidade),
  });
}

/** "Contei e há X": regista a diferença face ao stock atual. */
export async function acertarStock(produtoId: string, contado: number, nota?: string) {
  await db.transaction('rw', db.movimentos, async () => {
    const atual = calcularStock(await db.movimentos.where('produtoId').equals(produtoId).toArray())
      .get(produtoId) ?? 0;
    const diferenca = arredondarQtd(contado - atual);
    if (diferenca === 0) return;
    await db.movimentos.add({
      id: uid(), produtoId, tipo: 'ACERTO', quantidade: diferenca,
      nota: nota || `Contagem: ${contado}`, criadoEm: Date.now(),
    });
  });
}

export async function criarVenda(linhas: LinhaVenda[], clienteNome?: string): Promise<Venda> {
  return db.transaction('rw', db.vendas, db.movimentos, async () => {
    const ultima = await db.vendas.orderBy('numero').last();
    const agora = Date.now();
    const venda: Venda = {
      id: uid(),
      numero: (ultima?.numero ?? 0) + 1,
      clienteNome: clienteNome?.trim() || undefined,
      linhas,
      total: linhas.reduce((s, l) => s + l.total, 0),
      criadoEm: agora,
    };
    await db.vendas.add(venda);
    await db.movimentos.bulkAdd(linhas.map((l) => ({
      id: uid(), produtoId: l.produtoId, tipo: 'VENDA' as const, quantidade: -l.qtd,
      vendaId: venda.id, nota: `Talão nº ${venda.numero}`, criadoEm: agora,
    })));
    return venda;
  });
}

/** Anular devolve as quantidades ao stock; o talão fica no histórico marcado como anulado. */
export async function anularVenda(id: string) {
  await db.transaction('rw', db.vendas, db.movimentos, async () => {
    const venda = await db.vendas.get(id);
    if (!venda || venda.anulada) return;
    const agora = Date.now();
    await db.vendas.update(id, { anulada: true, anuladaEm: agora });
    await db.movimentos.bulkAdd(venda.linhas.map((l) => ({
      id: uid(), produtoId: l.produtoId, tipo: 'ANULACAO' as const, quantidade: l.qtd,
      vendaId: venda.id, nota: `Anulação do talão nº ${venda.numero}`, criadoEm: agora,
    })));
  });
}

export async function marcarImpressa(id: string) {
  await db.vendas.update(id, { impressa: true });
}

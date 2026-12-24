import type { Definicoes, Venda } from '../db';
import { euro, hora, numeroTalao, qtdUnidade } from '../format';

/**
 * Conteúdo do talão, independente do meio: o mesmo modelo alimenta
 * a pré-visualização no ecrã, o ESC/POS e a impressão pelo sistema.
 */
export interface ModeloTalao {
  titulo: string;
  cabecalho: string[];
  numero: string;
  data: string;
  hora: string;
  cliente?: string;
  itens: { nome: string; detalhe: string; total: string }[];
  total: string;
  anulado: boolean;
  rodape: string[];
}

export function modeloTalao(venda: Venda, def: Definicoes): ModeloTalao {
  return {
    titulo: def.nomeLoja.trim() || 'Talão',
    cabecalho: [
      def.morada.trim(),
      def.telefone.trim() && `Tel. ${def.telefone.trim()}`,
      def.nif.trim() && `NIF ${def.nif.trim()}`,
    ].filter(Boolean),
    numero: `Talão nº ${numeroTalao(venda.numero)}`,
    data: new Date(venda.criadoEm).toLocaleDateString('pt-PT'),
    hora: hora(venda.criadoEm),
    cliente: venda.clienteNome,
    itens: venda.linhas.map((l) => ({
      nome: l.nome,
      detalhe: `${qtdUnidade(l.qtd, l.unidade)} x ${euro(l.precoUnit)}`,
      total: euro(l.total),
    })),
    total: euro(venda.total),
    anulado: !!venda.anulada,
    rodape: [def.rodape.trim(), 'Documento sem valor fiscal'].filter(Boolean),
  };
}

export const TALAO_TESTE: Venda = {
  id: 'teste',
  numero: 0,
  clienteNome: 'Teste de impressão',
  criadoEm: Date.now(),
  total: 6400,
  linhas: [
    { produtoId: 'a', nome: 'Cimento 25 kg', unidade: 'saco', qtd: 3, precoUnit: 650, total: 1950 },
    { produtoId: 'b', nome: 'Areia fina', unidade: 'kg', qtd: 10, precoUnit: 220, total: 2200 },
    { produtoId: 'c', nome: 'Tijolo 30x20x11 (ç ã é ô)', unidade: 'un', qtd: 50, precoUnit: 45, total: 2250 },
  ],
};

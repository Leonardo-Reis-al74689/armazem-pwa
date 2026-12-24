import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { calcularStock, db, DEFINICOES_PADRAO, type Definicoes } from './db';

export type Ecra = 'inicio' | 'venda' | 'produtos' | 'stock' | 'taloes' | 'definicoes';
const ECRAS: Ecra[] = ['inicio', 'venda', 'produtos', 'stock', 'taloes', 'definicoes'];

const ecraDoHash = (): Ecra => {
  const h = location.hash.replace(/^#\/?/, '') as Ecra;
  return ECRAS.includes(h) ? h : 'inicio';
};

export function useEcra(): [Ecra, (e: Ecra) => void] {
  const [ecra, setEcra] = useState(ecraDoHash);
  useEffect(() => {
    const ao = () => setEcra(ecraDoHash());
    window.addEventListener('hashchange', ao);
    return () => window.removeEventListener('hashchange', ao);
  }, []);
  return [ecra, (e) => { location.hash = `/${e}`; }];
}

export const irPara = (e: Ecra) => { location.hash = `/${e}`; };

export function useDefinicoes(): Definicoes {
  return useLiveQuery(async () => ({ ...DEFINICOES_PADRAO, ...(await db.definicoes.get('loja')) }), [], DEFINICOES_PADRAO);
}

export function useProdutos() {
  return useLiveQuery(() => db.produtos.orderBy('nome').toArray(), [], undefined);
}

export function useStock() {
  return useLiveQuery(async () => calcularStock(await db.movimentos.toArray()), [], new Map<string, number>());
}

/** Estado guardado no localStorage (ex.: o talão em curso não se perde ao mudar de ecrã). */
export function useGuardado<T>(chave: string, inicial: T): [T, (v: T | ((a: T) => T)) => void] {
  const [valor, setValor] = useState<T>(() => {
    try {
      const v = localStorage.getItem(chave);
      return v ? (JSON.parse(v) as T) : inicial;
    } catch {
      return inicial;
    }
  });
  useEffect(() => { localStorage.setItem(chave, JSON.stringify(valor)); }, [chave, valor]);
  return [valor, setValor];
}

/** Pesquisa sem acentos nem maiúsculas: "cimento" encontra "Cimento", "agua" encontra "Água". */
export const normalizar = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

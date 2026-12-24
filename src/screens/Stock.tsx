import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, useState, type FormEvent } from 'react';
import { acertarStock, db, registarMovimento, type Produto, type TipoMovimento } from '../db';
import { dataHora, lerNumero, qtd, qtdUnidade } from '../format';
import { normalizar, useProdutos, useStock } from '../hooks';
import { Campo, Pesquisa, useAviso } from '../components/ui';

type Acao = 'ENTRADA' | 'ACERTO' | 'SAIDA';

const ACOES: Record<Acao, { nome: string; ajuda: string; campo: string; botao: string }> = {
  ENTRADA: { nome: 'Entrada', ajuda: 'Chegou mercadoria.', campo: 'Quantidade que entrou', botao: 'Registar entrada' },
  ACERTO: { nome: 'Contagem', ajuda: 'Contaste e o stock real é outro.', campo: 'Quantidade que contaste', botao: 'Corrigir stock' },
  SAIDA: { nome: 'Saída', ajuda: 'Partiu, estragou-se ou foi para uso próprio.', campo: 'Quantidade que saiu', botao: 'Registar saída' },
};

const NOME_TIPO: Record<TipoMovimento, string> = {
  ENTRADA: 'Entrada', SAIDA: 'Saída', ACERTO: 'Contagem', VENDA: 'Venda', ANULACAO: 'Anulação',
};

export function Stock() {
  const produtos = useProdutos();
  const stock = useStock();
  const avisar = useAviso();
  const [acao, setAcao] = useState<Acao>('ENTRADA');
  const [termo, setTermo] = useState('');
  const [produto, setProduto] = useState<Produto | null>(null);
  const [quantidade, setQuantidade] = useState('');
  const [nota, setNota] = useState('');
  const [erro, setErro] = useState('');

  const resultados = useMemo(() => {
    const t = normalizar(termo.trim());
    if (!t) return [];
    return (produtos ?? []).filter((p) => p.ativo && (normalizar(p.nome).includes(t) || p.codigoBarras === termo.trim())).slice(0, 20);
  }, [produtos, termo]);

  const movimentos = useLiveQuery(() => db.movimentos.orderBy('criadoEm').reverse().limit(60).toArray(), []);
  const nomes = useMemo(() => new Map((produtos ?? []).map((p) => [p.id, p])), [produtos]);

  async function submeter(e: FormEvent) {
    e.preventDefault();
    if (!produto) return;
    const n = lerNumero(quantidade);
    if (n === null || n < 0 || (acao !== 'ACERTO' && n === 0)) return setErro('Escreve uma quantidade válida.');
    if (acao === 'ACERTO') await acertarStock(produto.id, n, nota);
    else await registarMovimento(produto.id, acao, n, nota);
    avisar(`${ACOES[acao].nome} registada: ${produto.nome}`);
    setQuantidade(''); setNota(''); setErro(''); setProduto(null); setTermo('');
  }

  function escolher(p: Produto) {
    setProduto(p);
    setTermo('');
    setErro('');
  }

  return (
    <div className="ecra ecra-duplo">
      <section>
        <h1 className="titulo-ecra">Stock</h1>
        <div className="segmentos" role="radiogroup" aria-label="Tipo de movimento">
          {(Object.keys(ACOES) as Acao[]).map((a) => (
            <button key={a} type="button" role="radio" aria-checked={acao === a} className={acao === a ? 'ativo' : ''} onClick={() => setAcao(a)}>
              {ACOES[a].nome}
            </button>
          ))}
        </div>
        <p className="suave">{ACOES[acao].ajuda}</p>

        {!produto ? (
          <>
            <Pesquisa valor={termo} aoMudar={setTermo} marcador="Procurar produto ou ler código"
              aoEnter={() => resultados.length === 1 && escolher(resultados[0])} />
            <ul className="lista resultados">
              {resultados.map((p) => (
                <li key={p.id}>
                  <button type="button" className="linha-produto" onClick={() => escolher(p)}>
                    <span className="lp-nome">{p.nome}</span>
                    <span className="lp-stock num">{qtdUnidade(stock.get(p.id) ?? 0, p.unidade)} em stock</span>
                  </button>
                </li>
              ))}
              {termo && !resultados.length && <li className="vazio">Nenhum produto encontrado.</li>}
            </ul>
          </>
        ) : (
          <form className="formulario cartao" onSubmit={submeter}>
            <div className="escolhido">
              <div>
                <div className="escolhido-nome">{produto.nome}</div>
                <div className="suave num">Agora: {qtdUnidade(stock.get(produto.id) ?? 0, produto.unidade)}</div>
              </div>
              <button type="button" className="btn btn-texto" onClick={() => setProduto(null)}>Trocar</button>
            </div>
            <Campo etiqueta={`${ACOES[acao].campo} (${produto.unidade})`}>
              <input value={quantidade} onChange={(e) => setQuantidade(e.target.value)} inputMode="decimal" autoFocus required />
            </Campo>
            <Campo etiqueta="Nota" ajuda="Opcional. Ex.: fornecedor, nº da guia, motivo.">
              <input value={nota} onChange={(e) => setNota(e.target.value)} />
            </Campo>
            {erro && <p className="erro" role="alert">{erro}</p>}
            <button type="submit" className="btn btn-primario">{ACOES[acao].botao}</button>
          </form>
        )}
      </section>

      <section aria-labelledby="titulo-movimentos">
        <h2 id="titulo-movimentos" className="subtitulo">Últimos movimentos</h2>
        <ul className="lista movimentos">
          {movimentos?.map((m) => {
            const p = nomes.get(m.produtoId);
            return (
              <li key={m.id} className="movimento">
                <div className="mov-topo">
                  <span className="mov-nome">{p?.nome ?? 'Produto apagado'}</span>
                  <span className={`num mov-qtd ${m.quantidade < 0 ? 'neg' : 'pos'}`}>
                    {m.quantidade > 0 ? '+' : '−'}{qtd(Math.abs(m.quantidade))} {p?.unidade !== 'un' ? p?.unidade : ''}
                  </span>
                </div>
                <div className="suave">{NOME_TIPO[m.tipo]} · {dataHora(m.criadoEm)}{m.nota && ` · ${m.nota}`}</div>
              </li>
            );
          })}
          {movimentos && !movimentos.length && <li className="vazio">Ainda não há movimentos.</li>}
        </ul>
      </section>
    </div>
  );
}

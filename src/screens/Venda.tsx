import { useMemo, useState } from 'react';
import { arredondarQtd, criarVenda, type LinhaVenda, type Produto } from '../db';
import { euro, lerNumero, qtd, qtdUnidade } from '../format';
import { normalizar, useDefinicoes, useGuardado, useProdutos, useStock } from '../hooks';
import { Pesquisa, useAviso } from '../components/ui';
import { useImpressao } from '../components/useImpressao';
import { modeloTalao } from '../print/modelo';

type Carrinho = { produtoId: string; qtd: number }[];

export function Venda() {
  const produtos = useProdutos();
  const stock = useStock();
  const def = useDefinicoes();
  const avisar = useAviso();
  const { imprimir, modal } = useImpressao();

  const [carrinho, setCarrinho] = useGuardado<Carrinho>('venda-em-curso', []);
  const [cliente, setCliente] = useGuardado('venda-cliente', '');
  const [termo, setTermo] = useState('');
  const [aGuardar, setAGuardar] = useState(false);
  const [aSair, setASair] = useState(false);

  const porId = useMemo(() => new Map((produtos ?? []).map((p) => [p.id, p])), [produtos]);
  const ativos = useMemo(() => (produtos ?? []).filter((p) => p.ativo), [produtos]);

  const resultados = useMemo(() => {
    const t = normalizar(termo.trim());
    if (!t) return [];
    return ativos.filter((p) => normalizar(p.nome).includes(t) || p.codigoBarras === termo.trim()).slice(0, 30);
  }, [ativos, termo]);

  const linhas: LinhaVenda[] = carrinho.flatMap((c) => {
    const p = porId.get(c.produtoId);
    if (!p) return [];
    return [{ produtoId: p.id, nome: p.nome, unidade: p.unidade, qtd: c.qtd, precoUnit: p.preco, total: Math.round(c.qtd * p.preco) }];
  });
  const total = linhas.reduce((s, l) => s + l.total, 0);

  function adicionar(p: Produto) {
    setCarrinho((c) => {
      const existe = c.find((x) => x.produtoId === p.id);
      if (existe) return c.map((x) => (x.produtoId === p.id ? { ...x, qtd: arredondarQtd(x.qtd + 1) } : x));
      return [...c, { produtoId: p.id, qtd: 1 }];
    });
    setTermo('');
  }

  function mudarQtd(id: string, nova: number) {
    setCarrinho((c) => (nova <= 0 ? c.filter((x) => x.produtoId !== id) : c.map((x) => (x.produtoId === id ? { ...x, qtd: arredondarQtd(nova) } : x))));
  }

  /** Enter na pesquisa: um leitor de código de barras escreve o código e carrega Enter. */
  function aoEnter() {
    const exato = ativos.find((p) => p.codigoBarras && p.codigoBarras === termo.trim());
    if (exato) adicionar(exato);
    else if (resultados.length === 1) adicionar(resultados[0]);
    else if (termo.trim()) avisar('Nenhum produto com esse código.', 'erro');
  }

  function limpar() {
    setCarrinho([]);
    setCliente('');
  }

  async function guardar(comImpressao: boolean) {
    if (!linhas.length || aGuardar) return;
    setAGuardar(true);
    try {
      const venda = await criarVenda(linhas, cliente);
      if (comImpressao) {
        const ok = await imprimir(venda);
        if (!ok) { limpar(); return; } // a janela de erro explica; a venda já está guardada
      } else {
        avisar(`Talão nº ${venda.numero} guardado`);
      }
      // O papel "sai" da impressora antes de começar o talão seguinte.
      const semAnimacao = matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (semAnimacao) limpar();
      else {
        setASair(true);
        setTimeout(() => { limpar(); setASair(false); }, 450);
      }
    } catch (e) {
      avisar(`Não foi possível guardar a venda: ${(e as Error).message}`, 'erro');
    } finally {
      setAGuardar(false);
    }
  }

  const modeloCabecalho = modeloTalao({ id: '', numero: 0, linhas: [], total: 0, criadoEm: Date.now() }, def);

  return (
    <div className="venda">
      <section className="venda-procura" aria-label="Adicionar produtos">
        <h1 className="titulo-ecra">Nova venda</h1>
        <Pesquisa
          valor={termo}
          aoMudar={setTermo}
          aoEnter={aoEnter}
          marcador="Procurar produto ou ler código"
          autoFocus={matchMedia('(min-width: 900px)').matches}
        />
        {termo && (
          <ul className="lista resultados">
            {resultados.map((p) => {
              const s = stock.get(p.id) ?? 0;
              return (
                <li key={p.id}>
                  <button type="button" className="linha-produto" onClick={() => adicionar(p)}>
                    <span className="lp-nome">{p.nome}</span>
                    <span className="lp-preco num">{euro(p.preco)}<small>/{p.unidade}</small></span>
                    <span className={`lp-stock num ${s <= 0 ? 'falta' : ''}`}>{qtdUnidade(s, p.unidade)} em stock</span>
                  </button>
                </li>
              );
            })}
            {!resultados.length && <li className="vazio">Nenhum produto encontrado. Cria-o em Produtos.</li>}
          </ul>
        )}
        {!termo && produtos && !ativos.length && (
          <p className="vazio">Ainda não tens produtos. Começa por criá-los no ecrã Produtos.</p>
        )}
      </section>

      <section className="venda-talao" aria-label="Talão em curso">
        <div className="impressora-boca" aria-hidden="true" />
        <div className={`papel-sombra papel-${def.larguraPapel} ${aSair ? 'papel-a-sair' : ''}`}>
          <div className="papel papel-venda">
            <div className="t-titulo">{modeloCabecalho.titulo}</div>
            <input
              className="t-cliente"
              value={cliente}
              onChange={(e) => setCliente(e.target.value)}
              placeholder="Nome do cliente (opcional)"
              aria-label="Nome do cliente"
            />
            <div className="t-traco" />
            {!linhas.length && <p className="t-vazio">Procura um produto para o adicionar ao talão.</p>}
            {linhas.map((l) => {
              const disponivel = stock.get(l.produtoId) ?? 0;
              return (
                <div key={l.produtoId} className="t-item t-item-editavel">
                  <div className="t-linha">
                    <span>{l.nome}</span>
                    <button type="button" className="t-remover" onClick={() => mudarQtd(l.produtoId, 0)} aria-label={`Remover ${l.nome}`}>✕</button>
                  </div>
                  <div className="t-unitario">{euro(l.precoUnit)} / {l.unidade}</div>
                  <div className="t-linha t-edita">
                    <span className="passo">
                      <button type="button" onClick={() => mudarQtd(l.produtoId, l.qtd - 1)} aria-label="Menos um">−</button>
                      <QtdEditavel valor={l.qtd} aoMudar={(n) => mudarQtd(l.produtoId, n)} />
                      <button type="button" onClick={() => mudarQtd(l.produtoId, l.qtd + 1)} aria-label="Mais um">+</button>
                    </span>
                    <span>{euro(l.total)}</span>
                  </div>
                  {l.qtd > disponivel && <div className="t-alerta">Só há {qtd(disponivel)} em stock</div>}
                </div>
              );
            })}
            <div className="t-traco" />
            <div className="t-linha t-total"><span>TOTAL</span><span>{euro(total)}</span></div>
          </div>
        </div>

        <div className="venda-acoes">
          <button type="button" className="btn btn-primario btn-grande" disabled={!linhas.length || aGuardar} onClick={() => guardar(true)}>
            {aGuardar ? 'A imprimir…' : 'Guardar e imprimir'}
          </button>
          <div className="acoes-linha">
            <button type="button" className="btn" disabled={!linhas.length || aGuardar} onClick={() => guardar(false)}>Guardar sem imprimir</button>
            <button type="button" className="btn btn-texto" disabled={!linhas.length && !cliente} onClick={limpar}>Limpar talão</button>
          </div>
        </div>
      </section>
      {modal}
    </div>
  );
}

/** Quantidade que se pode escrever diretamente (ex.: 2,5 kg). */
function QtdEditavel({ valor, aoMudar }: { valor: number; aoMudar: (n: number) => void }) {
  const [texto, setTexto] = useState<string | null>(null);
  return (
    <input
      className="passo-qtd num"
      inputMode="decimal"
      aria-label="Quantidade"
      value={texto ?? qtd(valor)}
      onFocus={(e) => { setTexto(qtd(valor)); requestAnimationFrame(() => e.target.select()); }}
      onChange={(e) => setTexto(e.target.value)}
      onBlur={() => {
        const n = lerNumero(texto ?? '');
        if (n !== null && n >= 0) aoMudar(n);
        setTexto(null);
      }}
      onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }}
    />
  );
}

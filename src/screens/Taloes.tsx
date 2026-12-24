import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, useState } from 'react';
import { anularVenda, db, type Venda } from '../db';
import { diaLongo, euro, hora, inicioDoDia, numeroTalao } from '../format';
import { normalizar, useDefinicoes } from '../hooks';
import { Modal, Pesquisa, useAviso } from '../components/ui';
import { TalaoPapel } from '../components/Talao';
import { useImpressao } from '../components/useImpressao';
import { modeloTalao } from '../print/modelo';

export function Taloes() {
  const vendas = useLiveQuery(() => db.vendas.orderBy('criadoEm').reverse().limit(500).toArray(), []);
  const def = useDefinicoes();
  const avisar = useAviso();
  const { imprimir, aImprimir, modal } = useImpressao();
  const [termo, setTermo] = useState('');
  const [abertoId, setAbertoId] = useState<string | null>(null);
  const [confirmarAnular, setConfirmarAnular] = useState(false);

  const aberto = vendas?.find((v) => v.id === abertoId) ?? null;

  const dias = useMemo(() => {
    const t = normalizar(termo.trim());
    const filtradas = (vendas ?? []).filter((v) =>
      !t || String(v.numero) === t.replace(/^0+/, '') || normalizar(v.clienteNome ?? '').includes(t));
    const grupos = new Map<number, Venda[]>();
    for (const v of filtradas) {
      const d = inicioDoDia(v.criadoEm);
      grupos.set(d, [...(grupos.get(d) ?? []), v]);
    }
    return [...grupos.entries()];
  }, [vendas, termo]);

  async function anular() {
    if (!aberto) return;
    await anularVenda(aberto.id);
    setConfirmarAnular(false);
    avisar(`Talão nº ${aberto.numero} anulado. O stock foi reposto.`);
  }

  return (
    <div className="ecra">
      <h1 className="titulo-ecra">Talões</h1>
      <Pesquisa valor={termo} aoMudar={setTermo} marcador="Procurar por nº ou cliente" />

      {dias.map(([dia, lista]) => {
        const totalDia = lista.filter((v) => !v.anulada).reduce((s, v) => s + v.total, 0);
        return (
          <section key={dia} className="dia">
            <h2 className="dia-titulo"><span>{diaLongo(dia)}</span><span className="num">{euro(totalDia)}</span></h2>
            <ul className="lista">
              {lista.map((v) => (
                <li key={v.id}>
                  <button type="button" className={`linha-talao ${v.anulada ? 'anulada' : ''}`} onClick={() => { setAbertoId(v.id); setConfirmarAnular(false); }}>
                    <span className="num lt-numero">nº {numeroTalao(v.numero)}</span>
                    <span className="lt-cliente">{v.clienteNome ?? `${v.linhas.length} ${v.linhas.length === 1 ? 'produto' : 'produtos'}`}</span>
                    <span className="num lt-total">{v.anulada ? 'anulado' : euro(v.total)}</span>
                    <span className="num suave lt-hora">{hora(v.criadoEm)}{!v.impressa && !v.anulada && ' · não impresso'}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      {vendas && !vendas.length && <p className="vazio">Os talões que guardares em Nova venda aparecem aqui.</p>}
      {vendas && !!vendas.length && !dias.length && <p className="vazio">Nenhum talão corresponde à pesquisa.</p>}

      <Modal aberto={!!aberto} aoFechar={() => setAbertoId(null)} titulo={aberto ? `Talão nº ${numeroTalao(aberto.numero)}` : ''}>
        {aberto && (
          <div className="detalhe-talao">
            <TalaoPapel modelo={modeloTalao(aberto, def)} largura={def.larguraPapel} />
            {!confirmarAnular ? (
              <div className="acoes-coluna">
                <button type="button" className="btn btn-primario" disabled={aImprimir} onClick={() => imprimir(aberto)}>
                  {aImprimir ? 'A imprimir…' : 'Imprimir de novo'}
                </button>
                <button type="button" className="btn" onClick={() => imprimir(aberto, true)}>Imprimir pelo sistema ou guardar PDF</button>
                {!aberto.anulada && (
                  <button type="button" className="btn btn-texto perigo" onClick={() => setConfirmarAnular(true)}>Anular talão</button>
                )}
              </div>
            ) : (
              <div className="confirmar">
                <p>Anular o talão nº {aberto.numero}? Os produtos voltam ao stock e o talão fica marcado como anulado.</p>
                <div className="acoes-linha">
                  <button type="button" className="btn btn-perigo" onClick={anular}>Anular talão</button>
                  <button type="button" className="btn btn-texto" onClick={() => setConfirmarAnular(false)}>Manter</button>
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>
      {modal}
    </div>
  );
}

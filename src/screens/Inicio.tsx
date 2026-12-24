import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import { diaLongo, euro, inicioDoDia, qtdUnidade } from '../format';
import { irPara, useDefinicoes, useProdutos, useStock } from '../hooks';

const SETE_DIAS = 7 * 24 * 60 * 60 * 1000;

export function Inicio() {
  const def = useDefinicoes();
  const produtos = useProdutos();
  const stock = useStock();
  const hoje = useLiveQuery(() => db.vendas.where('criadoEm').aboveOrEqual(inicioDoDia()).toArray(), []);

  const validas = (hoje ?? []).filter((v) => !v.anulada);
  const totalHoje = validas.reduce((s, v) => s + v.total, 0);
  const baixos = (produtos ?? [])
    .filter((p) => p.ativo && (stock.get(p.id) ?? 0) <= p.stockMinimo && (p.stockMinimo > 0 || (stock.get(p.id) ?? 0) <= 0))
    .slice(0, 12);
  const precisaBackup = !def.ultimoBackup || Date.now() - def.ultimoBackup > SETE_DIAS;
  const temDados = !!produtos?.length;

  return (
    <div className="ecra inicio">
      <p className="inicio-dia">{diaLongo(Date.now())}</p>
      <h1 className="titulo-ecra">{def.nomeLoja}</h1>

      <div className="inicio-grelha">
        <section className="cartao hoje" aria-label="Vendas de hoje">
          <div className="hoje-total num">{euro(totalHoje)}</div>
          <div className="suave">
            vendido hoje em {validas.length} {validas.length === 1 ? 'talão' : 'talões'}
          </div>
          <button type="button" className="btn btn-primario btn-grande" onClick={() => irPara('venda')}>Nova venda</button>
        </section>

        {precisaBackup && temDados && (
          <section className="cartao lembrete">
            <h2 className="subtitulo">Faz um backup</h2>
            <p>
              Os dados estão guardados só neste dispositivo.{' '}
              {def.ultimoBackup ? 'O último backup tem mais de uma semana.' : 'Ainda não fizeste nenhum backup.'}
            </p>
            <button type="button" className="btn" onClick={() => irPara('definicoes')}>Ir para o backup</button>
          </section>
        )}

        {!temDados && produtos && (
          <section className="cartao">
            <h2 className="subtitulo">Para começar</h2>
            <p>Preenche os dados da loja e escolhe a impressora nas Definições, e depois cria os teus produtos.</p>
            <div className="acoes-linha">
              <button type="button" className="btn" onClick={() => irPara('definicoes')}>Definições</button>
              <button type="button" className="btn" onClick={() => irPara('produtos')}>Criar produtos</button>
            </div>
          </section>
        )}

        {!!baixos.length && (
          <section className="cartao stock-baixo">
            <h2 className="subtitulo">Stock baixo</h2>
            <ul className="lista-simples">
              {baixos.map((p) => (
                <li key={p.id}>
                  <span>{p.nome}</span>
                  <span className="num falta">{qtdUnidade(stock.get(p.id) ?? 0, p.unidade)}</span>
                </li>
              ))}
            </ul>
            <button type="button" className="btn" onClick={() => irPara('stock')}>Registar entrada</button>
          </section>
        )}
      </div>
    </div>
  );
}

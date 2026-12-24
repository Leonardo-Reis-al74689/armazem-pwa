import type { ReactNode } from 'react';
import type { ModeloTalao } from '../print/modelo';

/** Pré-visualização em papel térmico — o que se vê é o que sai na impressora. */
export function TalaoPapel({ modelo, largura, children }: { modelo: ModeloTalao; largura: 58 | 80; children?: ReactNode }) {
  return (
    <div className={`papel-sombra papel-${largura}`}>
      <article className="papel" aria-label={modelo.numero}>
        <div className="t-titulo">{modelo.titulo}</div>
        {modelo.cabecalho.map((l) => <div key={l} className="t-centro">{l}</div>)}
        <div className="t-traco" />
        <div className="t-linha"><span>{modelo.numero}</span><span>{modelo.hora}</span></div>
        <div>{modelo.data}</div>
        {modelo.cliente && <div>Cliente: {modelo.cliente}</div>}
        {modelo.anulado && <div className="t-anulado">Anulado</div>}
        <div className="t-traco" />
        {modelo.itens.map((i, n) => (
          <div key={n} className="t-item">
            <div>{i.nome}</div>
            <div className="t-linha t-detalhe"><span>{i.detalhe}</span><span>{i.total}</span></div>
          </div>
        ))}
        <div className="t-traco" />
        <div className="t-linha t-total"><span>TOTAL</span><span>{modelo.total}</span></div>
        <div className="t-traco" />
        {modelo.rodape.map((l) => <div key={l} className="t-centro">{l}</div>)}
        {children}
      </article>
    </div>
  );
}

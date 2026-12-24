import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';

/* ───────────── Avisos rápidos (toasts) ───────────── */

type Aviso = { id: number; texto: string; tipo: 'ok' | 'erro' };
const AvisoCtx = createContext<(texto: string, tipo?: Aviso['tipo']) => void>(() => {});
export const useAviso = () => useContext(AvisoCtx);

export function AvisosProvider({ children }: { children: ReactNode }) {
  const [avisos, setAvisos] = useState<Aviso[]>([]);
  const avisar = useCallback((texto: string, tipo: Aviso['tipo'] = 'ok') => {
    const id = Date.now() + Math.random();
    setAvisos([{ id, texto, tipo }]); // só o mais recente, para não tapar o ecrã
    setTimeout(() => setAvisos((a) => a.filter((x) => x.id !== id)), tipo === 'erro' ? 6000 : 3500);
  }, []);
  return (
    <AvisoCtx.Provider value={avisar}>
      {children}
      <div className="avisos" role="status" aria-live="polite">
        {avisos.map((a) => <div key={a.id} className={`aviso aviso-${a.tipo}`}>{a.texto}</div>)}
      </div>
    </AvisoCtx.Provider>
  );
}

/* ───────────── Janela modal (usa <dialog> nativo) ───────────── */

export function Modal({ aberto, aoFechar, titulo, children }: {
  aberto: boolean; aoFechar: () => void; titulo: string; children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (aberto && !d.open) d.showModal();
    if (!aberto && d.open) d.close();
  }, [aberto]);
  return (
    <dialog ref={ref} className="modal" onClose={aoFechar} onClick={(e) => { if (e.target === ref.current) aoFechar(); }}>
      {aberto && (
        <div className="modal-corpo">
          <header className="modal-topo">
            <h2>{titulo}</h2>
            <button type="button" className="btn-icone" onClick={aoFechar} aria-label="Fechar">✕</button>
          </header>
          {children}
        </div>
      )}
    </dialog>
  );
}

/* ───────────── Campo com etiqueta ───────────── */

export function Campo({ etiqueta, ajuda, children }: { etiqueta: string; ajuda?: string; children: ReactNode }) {
  return (
    <label className="campo">
      <span className="campo-etiqueta">{etiqueta}</span>
      {children}
      {ajuda && <span className="campo-ajuda">{ajuda}</span>}
    </label>
  );
}

export function Pesquisa({ valor, aoMudar, marcador, aoEnter, autoFocus }: {
  valor: string; aoMudar: (v: string) => void; marcador: string; aoEnter?: () => void; autoFocus?: boolean;
}) {
  return (
    <div className="pesquisa">
      <input
        type="search"
        value={valor}
        placeholder={marcador}
        aria-label={marcador}
        autoFocus={autoFocus}
        enterKeyHint="search"
        onChange={(e) => aoMudar(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter' && aoEnter) { e.preventDefault(); aoEnter(); } }}
      />
      {valor && <button type="button" className="pesquisa-limpar" onClick={() => aoMudar('')} aria-label="Limpar pesquisa">✕</button>}
    </div>
  );
}

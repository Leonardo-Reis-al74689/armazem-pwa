import type { ReactNode } from 'react';
import { useEcra, type Ecra } from './hooks';
import { AvisosProvider } from './components/ui';
import { Inicio } from './screens/Inicio';
import { Venda } from './screens/Venda';
import { Produtos } from './screens/Produtos';
import { Stock } from './screens/Stock';
import { Taloes } from './screens/Taloes';
import { Definicoes } from './screens/Definicoes';

const icone = (d: string) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />
  </svg>
);

const NAV: { ecra: Ecra; nome: string; icone: ReactNode }[] = [
  { ecra: 'inicio', nome: 'Início', icone: icone('M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z') },
  { ecra: 'venda', nome: 'Vender', icone: icone('M6 3h12v18l-2-1.5-2 1.5-2-1.5-2 1.5-2-1.5L6 21zM9 8h6M9 12h6M9 16h3') },
  { ecra: 'produtos', nome: 'Produtos', icone: icone('M3 7l9-4 9 4-9 4zM3 7v10l9 4 9-4V7M12 11v10') },
  { ecra: 'stock', nome: 'Stock', icone: icone('M4 20h16M6 20V10h5v10M13 20V5h5v15') },
  { ecra: 'taloes', nome: 'Talões', icone: icone('M8 4h11v16H8zM5 7v13h11M11 8h5M11 12h5') },
];

const ECRAS: Record<Ecra, () => ReactNode> = {
  inicio: () => <Inicio />,
  venda: () => <Venda />,
  produtos: () => <Produtos />,
  stock: () => <Stock />,
  taloes: () => <Taloes />,
  definicoes: () => <Definicoes />,
};

export function App() {
  const [ecra, irPara] = useEcra();
  return (
    <AvisosProvider>
      <div className="app">
        <nav className="nav" aria-label="Principal">
          <div className="nav-marca" aria-hidden="true">Armazém</div>
          {NAV.map((n) => (
            <a key={n.ecra} href={`#/${n.ecra}`} className={`nav-item ${ecra === n.ecra ? 'ativo' : ''}`}
              aria-current={ecra === n.ecra ? 'page' : undefined}
              onClick={(e) => { e.preventDefault(); irPara(n.ecra); }}>
              {n.icone}<span>{n.nome}</span>
            </a>
          ))}
          <a href="#/definicoes" className={`nav-item nav-definicoes ${ecra === 'definicoes' ? 'ativo' : ''}`}
            aria-current={ecra === 'definicoes' ? 'page' : undefined}
            onClick={(e) => { e.preventDefault(); irPara('definicoes'); }}>
            {icone('M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z')}
            <span>Definições</span>
          </a>
        </nav>
        <main className="conteudo" key={ecra}>{ECRAS[ecra]()}</main>
      </div>
    </AvisosProvider>
  );
}

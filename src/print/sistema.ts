import type { ModeloTalao } from './modelo';

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** HTML do talão, usado na impressão pelo sistema (PC, ou "Guardar como PDF"). */
export function talaoHtml(m: ModeloTalao) {
  return `
    <div class="ti-titulo">${esc(m.titulo)}</div>
    ${m.cabecalho.map((l) => `<div class="ti-centro">${esc(l)}</div>`).join('')}
    <hr>
    <div class="ti-linha"><span>${esc(m.numero)}</span><span>${esc(m.hora)}</span></div>
    <div>${esc(m.data)}</div>
    ${m.cliente ? `<div>Cliente: ${esc(m.cliente)}</div>` : ''}
    ${m.anulado ? '<div class="ti-centro"><b>*** ANULADO ***</b></div>' : ''}
    <hr>
    ${m.itens.map((i) => `
      <div>${esc(i.nome)}</div>
      <div class="ti-linha ti-detalhe"><span>${esc(i.detalhe)}</span><span>${esc(i.total)}</span></div>`).join('')}
    <hr>
    <div class="ti-linha ti-total"><span>TOTAL</span><span>${esc(m.total)}</span></div>
    <hr>
    ${m.rodape.map((l) => `<div class="ti-centro">${esc(l)}</div>`).join('')}`;
}

export function imprimirPeloSistema(m: ModeloTalao, larguraPapel: 58 | 80) {
  document.getElementById('area-impressao')?.remove();
  const area = document.createElement('div');
  area.id = 'area-impressao';
  area.style.setProperty('--largura-papel', `${larguraPapel}mm`);
  area.innerHTML = talaoHtml(m);

  const pagina = document.createElement('style');
  pagina.id = 'pagina-impressao';
  pagina.textContent = `@page { size: ${larguraPapel}mm auto; margin: 0; }`;

  document.body.append(area, pagina);
  document.body.classList.add('a-imprimir');
  const limpar = () => {
    document.body.classList.remove('a-imprimir');
    area.remove();
    pagina.remove();
  };
  window.addEventListener('afterprint', limpar, { once: true });
  window.print();
}

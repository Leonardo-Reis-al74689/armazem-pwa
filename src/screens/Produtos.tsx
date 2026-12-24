import { useMemo, useState, type FormEvent } from 'react';
import { atualizarProduto, criarProduto, db, type Produto } from '../db';
import { euro, lerEuro, lerNumero, qtdUnidade, UNIDADES } from '../format';
import { normalizar, useProdutos, useStock } from '../hooks';
import { Campo, Modal, Pesquisa, useAviso } from '../components/ui';

export function Produtos() {
  const produtos = useProdutos();
  const stock = useStock();
  const [termo, setTermo] = useState('');
  const [verInativos, setVerInativos] = useState(false);
  const [aEditar, setAEditar] = useState<Produto | 'novo' | null>(null);

  const lista = useMemo(() => {
    const t = normalizar(termo.trim());
    return (produtos ?? []).filter((p) =>
      (verInativos || p.ativo) && (!t || normalizar(p.nome).includes(t) || p.codigoBarras === termo.trim()));
  }, [produtos, termo, verInativos]);

  return (
    <div className="ecra">
      <header className="ecra-topo">
        <h1 className="titulo-ecra">Produtos</h1>
        <button type="button" className="btn btn-primario" onClick={() => setAEditar('novo')}>Novo produto</button>
      </header>
      <Pesquisa valor={termo} aoMudar={setTermo} marcador="Procurar por nome ou código" />
      <label className="interruptor">
        <input type="checkbox" checked={verInativos} onChange={(e) => setVerInativos(e.target.checked)} />
        Mostrar produtos desativados
      </label>

      <ul className="lista">
        {lista.map((p) => {
          const s = stock.get(p.id) ?? 0;
          const baixo = s <= p.stockMinimo;
          return (
            <li key={p.id}>
              <button type="button" className={`linha-produto ${p.ativo ? '' : 'inativo'}`} onClick={() => setAEditar(p)}>
                <span className="lp-nome">{p.nome}{!p.ativo && <small> · desativado</small>}</span>
                <span className="lp-preco num">{euro(p.preco)}<small>/{p.unidade}</small></span>
                <span className={`lp-stock num ${baixo ? 'falta' : ''}`}>
                  {qtdUnidade(s, p.unidade)} em stock{baixo && p.stockMinimo > 0 && ` · mínimo ${qtdUnidade(p.stockMinimo, p.unidade)}`}
                </span>
                {p.codigoBarras && <span className="lp-codigo num">{p.codigoBarras}</span>}
              </button>
            </li>
          );
        })}
      </ul>
      {produtos && !produtos.length && (
        <p className="vazio">Ainda não há produtos. Carrega em <b>Novo produto</b> para criar o primeiro.</p>
      )}
      {produtos && !!produtos.length && !lista.length && <p className="vazio">Nenhum produto corresponde à pesquisa.</p>}

      <Modal aberto={!!aEditar} aoFechar={() => setAEditar(null)} titulo={aEditar === 'novo' ? 'Novo produto' : 'Editar produto'}>
        {aEditar && <FormProduto produto={aEditar === 'novo' ? null : aEditar} aoTerminar={() => setAEditar(null)} />}
      </Modal>
    </div>
  );
}

function FormProduto({ produto, aoTerminar }: { produto: Produto | null; aoTerminar: () => void }) {
  const avisar = useAviso();
  const [nome, setNome] = useState(produto?.nome ?? '');
  const [preco, setPreco] = useState(produto ? (produto.preco / 100).toFixed(2).replace('.', ',') : '');
  const [unidade, setUnidade] = useState(produto?.unidade ?? 'un');
  const [codigo, setCodigo] = useState(produto?.codigoBarras ?? '');
  const [minimo, setMinimo] = useState(produto ? String(produto.stockMinimo).replace('.', ',') : '0');
  const [inicial, setInicial] = useState('0');
  const [erro, setErro] = useState('');

  async function submeter(e: FormEvent) {
    e.preventDefault();
    const precoC = lerEuro(preco);
    const minimoN = lerNumero(minimo || '0');
    const inicialN = lerNumero(inicial || '0');
    if (!nome.trim()) return setErro('Escreve o nome do produto.');
    if (precoC === null) return setErro('Escreve o preço em euros, por exemplo 6,50.');
    if (minimoN === null || minimoN < 0) return setErro('O stock mínimo tem de ser um número igual ou maior que 0.');
    if (!produto && (inicialN === null || inicialN < 0)) return setErro('O stock inicial tem de ser um número igual ou maior que 0.');

    const codigoLimpo = codigo.trim() || undefined;
    if (codigoLimpo) {
      const outro = await db.produtos.where('codigoBarras').equals(codigoLimpo).first();
      if (outro && outro.id !== produto?.id) return setErro(`Este código já pertence a "${outro.nome}".`);
    }

    const dados = { nome: nome.trim(), preco: precoC, unidade, codigoBarras: codigoLimpo, stockMinimo: minimoN };
    if (produto) {
      await atualizarProduto(produto.id, dados);
      avisar('Produto atualizado');
    } else {
      await criarProduto(dados, inicialN!);
      avisar('Produto criado');
    }
    aoTerminar();
  }

  async function alternarAtivo() {
    if (!produto) return;
    await atualizarProduto(produto.id, { ativo: !produto.ativo });
    avisar(produto.ativo ? 'Produto desativado: deixa de aparecer nas vendas' : 'Produto reativado');
    aoTerminar();
  }

  return (
    <form className="formulario" onSubmit={submeter}>
      <Campo etiqueta="Nome">
        <input value={nome} onChange={(e) => setNome(e.target.value)} autoFocus required />
      </Campo>
      <div className="grelha-2">
        <Campo etiqueta="Preço (€)">
          <input value={preco} onChange={(e) => setPreco(e.target.value)} inputMode="decimal" placeholder="0,00" required />
        </Campo>
        <Campo etiqueta="Vendido ao/à">
          <select value={unidade} onChange={(e) => setUnidade(e.target.value)}>
            {UNIDADES.map((u) => <option key={u} value={u}>{u === 'un' ? 'unidade' : u}</option>)}
          </select>
        </Campo>
      </div>
      <Campo etiqueta="Código de barras" ajuda="Opcional. Com um leitor, clica aqui e lê o código.">
        <input value={codigo} onChange={(e) => setCodigo(e.target.value)} inputMode="numeric" />
      </Campo>
      <div className="grelha-2">
        <Campo etiqueta="Stock mínimo" ajuda="Avisa quando ficar igual ou abaixo.">
          <input value={minimo} onChange={(e) => setMinimo(e.target.value)} inputMode="decimal" />
        </Campo>
        {!produto && (
          <Campo etiqueta="Stock que já tens">
            <input value={inicial} onChange={(e) => setInicial(e.target.value)} inputMode="decimal" />
          </Campo>
        )}
      </div>
      {produto && <p className="campo-ajuda">Para mudar o stock, usa o ecrã Stock.</p>}
      {erro && <p className="erro" role="alert">{erro}</p>}
      <div className="acoes-coluna">
        <button type="submit" className="btn btn-primario">{produto ? 'Guardar alterações' : 'Criar produto'}</button>
        {produto && (
          <button type="button" className="btn btn-texto" onClick={alternarAtivo}>
            {produto.ativo ? 'Desativar produto' : 'Reativar produto'}
          </button>
        )}
      </div>
    </form>
  );
}

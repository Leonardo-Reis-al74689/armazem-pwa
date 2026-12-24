import { useEffect, useRef, useState, type FormEvent } from 'react';
import { exportarBackup, restaurarBackup } from '../backup';
import { guardarDefinicoes, type Definicoes as Def, type Ligacao } from '../db';
import { dataHora } from '../format';
import { useDefinicoes } from '../hooks';
import { Campo, useAviso } from '../components/ui';
import { useImpressao } from '../components/useImpressao';
import { esquecerImpressora } from '../print';
import { suportaBle, suportaSerial } from '../print/ligacoes';
import { TALAO_TESTE } from '../print/modelo';

const LIGACOES: { valor: Ligacao; nome: string; ajuda: string }[] = [
  { valor: 'serial', nome: 'Bluetooth clássico', ajuda: 'A maioria das impressoras térmicas. Emparelha-a primeiro nas definições de Bluetooth do telemóvel.' },
  { valor: 'ble', nome: 'Bluetooth BLE', ajuda: 'Para impressoras que só funcionam com BLE. Pode pedir para escolher a impressora sempre que abres a app.' },
  { valor: 'sistema', nome: 'Impressora do sistema', ajuda: 'Usa a janela de impressão do Android ou do PC. Também serve para guardar em PDF.' },
];

/** A data do último backup não vem do formulário, para não ser reposta por um valor antigo. */
const semBackup = ({ ultimoBackup, ...resto }: Def): Partial<Def> => (void ultimoBackup, resto);

export function Definicoes() {
  const guardadas = useDefinicoes();
  const avisar = useAviso();
  const { imprimir, aImprimir, modal } = useImpressao();
  const [form, setForm] = useState<Def>(guardadas);
  const [alterado, setAlterado] = useState(false);
  const [persistente, setPersistente] = useState<boolean | null>(null);
  const [confirmarRestauro, setConfirmarRestauro] = useState<File | null>(null);
  const ficheiroRef = useRef<HTMLInputElement>(null);

  // Quando as definições guardadas chegam da base de dados, preenche o formulário (se não houver alterações por guardar).
  useEffect(() => { if (!alterado) setForm(guardadas); }, [guardadas, alterado]);
  useEffect(() => { navigator.storage?.persisted?.().then(setPersistente); }, []);

  const mudar = <K extends keyof Def>(k: K, v: Def[K]) => { setForm((f) => ({ ...f, [k]: v })); setAlterado(true); };

  async function guardar(e?: FormEvent) {
    e?.preventDefault();
    await guardarDefinicoes(semBackup(form));
    setAlterado(false);
    avisar('Definições guardadas');
  }

  async function testar() {
    if (alterado) { await guardarDefinicoes(semBackup(form)); setAlterado(false); }
    await imprimir({ ...TALAO_TESTE, criadoEm: Date.now() });
  }

  async function esquecer() {
    await esquecerImpressora();
    avisar('Impressora esquecida. Na próxima impressão vais poder escolher outra.');
  }

  async function backup() {
    const r = await exportarBackup();
    if (r === 'descarregado') avisar('Backup guardado na pasta Transferências');
    if (r === 'partilhado') avisar('Backup partilhado');
  }

  async function restaurar() {
    if (!confirmarRestauro) return;
    try {
      const r = await restaurarBackup(confirmarRestauro);
      avisar(`Backup restaurado: ${r.produtos} produtos e ${r.vendas} talões`);
    } catch (e) {
      avisar((e as Error).message, 'erro');
    }
    setConfirmarRestauro(null);
    if (ficheiroRef.current) ficheiroRef.current.value = '';
  }

  const semBluetooth = form.ligacao === 'serial' ? !suportaSerial() : form.ligacao === 'ble' ? !suportaBle() : false;

  return (
    <div className="ecra definicoes">
      <h1 className="titulo-ecra">Definições</h1>

      <form className="cartao formulario" onSubmit={guardar}>
        <h2 className="subtitulo">Dados no talão</h2>
        <Campo etiqueta="Nome da loja">
          <input value={form.nomeLoja} onChange={(e) => mudar('nomeLoja', e.target.value)} />
        </Campo>
        <Campo etiqueta="Morada">
          <input value={form.morada} onChange={(e) => mudar('morada', e.target.value)} />
        </Campo>
        <div className="grelha-2">
          <Campo etiqueta="Telefone">
            <input value={form.telefone} onChange={(e) => mudar('telefone', e.target.value)} inputMode="tel" />
          </Campo>
          <Campo etiqueta="NIF" ajuda="Opcional.">
            <input value={form.nif} onChange={(e) => mudar('nif', e.target.value)} inputMode="numeric" />
          </Campo>
        </div>
        <Campo etiqueta="Mensagem no fim do talão">
          <input value={form.rodape} onChange={(e) => mudar('rodape', e.target.value)} />
        </Campo>

        <h2 className="subtitulo">Impressora</h2>
        <fieldset className="opcoes">
          <legend className="campo-etiqueta">Largura do papel</legend>
          {([58, 80] as const).map((l) => (
            <label key={l} className="opcao">
              <input type="radio" name="largura" checked={form.larguraPapel === l} onChange={() => mudar('larguraPapel', l)} />
              <span><b>{l} mm</b> <span className="suave">{l === 58 ? '(32 caracteres por linha)' : '(48 caracteres por linha)'}</span></span>
            </label>
          ))}
        </fieldset>
        <fieldset className="opcoes">
          <legend className="campo-etiqueta">Ligação</legend>
          {LIGACOES.map((o) => (
            <label key={o.valor} className="opcao">
              <input type="radio" name="ligacao" checked={form.ligacao === o.valor} onChange={() => mudar('ligacao', o.valor)} />
              <span><b>{o.nome}</b><br /><span className="suave">{o.ajuda}</span></span>
            </label>
          ))}
        </fieldset>
        {semBluetooth && (
          <p className="erro">Este browser não suporta esta ligação. Abre a app no Google Chrome atualizado.</p>
        )}
        <label className="interruptor">
          <input type="checkbox" checked={form.modoSimples} onChange={(e) => mudar('modoSimples', e.target.checked)} />
          <span>Sem acentos nem símbolo € <span className="suave">(liga se o talão sair com caracteres estranhos)</span></span>
        </label>

        <div className="acoes-linha">
          <button type="submit" className="btn btn-primario" disabled={!alterado}>Guardar definições</button>
          <button type="button" className="btn" disabled={aImprimir} onClick={testar}>{aImprimir ? 'A imprimir…' : 'Imprimir talão de teste'}</button>
          {form.ligacao !== 'sistema' && <button type="button" className="btn btn-texto" onClick={esquecer}>Esquecer impressora</button>}
        </div>
      </form>

      <section className="cartao">
        <h2 className="subtitulo">Backup</h2>
        <p>
          Os dados ficam guardados só neste dispositivo. Faz um backup todas as semanas e guarda-o no Google Drive ou envia-o por email.
        </p>
        <p className="suave">Último backup: {guardadas.ultimoBackup ? dataHora(guardadas.ultimoBackup) : 'nunca'}</p>
        {persistente === false && (
          <p className="suave">O browser ainda não garantiu que não apaga os dados quando falta espaço. Instala a app no ecrã principal para mais segurança.</p>
        )}
        <div className="acoes-linha">
          <button type="button" className="btn btn-primario" onClick={backup}>Fazer backup agora</button>
          <button type="button" className="btn" onClick={() => ficheiroRef.current?.click()}>Restaurar um backup</button>
          <input ref={ficheiroRef} type="file" accept="application/json,.json" hidden
            onChange={(e) => setConfirmarRestauro(e.target.files?.[0] ?? null)} />
        </div>
        {confirmarRestauro && (
          <div className="confirmar">
            <p>Restaurar <b>{confirmarRestauro.name}</b>? Todos os produtos, stock e talões deste dispositivo são substituídos pelos do backup.</p>
            <div className="acoes-linha">
              <button type="button" className="btn btn-perigo" onClick={restaurar}>Substituir dados</button>
              <button type="button" className="btn btn-texto" onClick={() => { setConfirmarRestauro(null); if (ficheiroRef.current) ficheiroRef.current.value = ''; }}>Cancelar</button>
            </div>
          </div>
        )}
      </section>
      {modal}
    </div>
  );
}

import { useState } from 'react';
import type { Venda } from '../db';
import { ErroImpressao, imprimirTalao } from '../print';
import { Modal, useAviso } from './ui';

/**
 * Imprime e, se falhar, mostra o motivo com as saídas possíveis.
 * "Tentar de novo" é um botão porque o Chrome só abre a lista de impressoras após um toque.
 */
export function useImpressao() {
  const avisar = useAviso();
  const [falha, setFalha] = useState<{ venda: Venda; mensagem: string } | null>(null);
  const [aImprimir, setAImprimir] = useState(false);

  async function imprimir(venda: Venda, forcarSistema = false): Promise<boolean> {
    setAImprimir(true);
    try {
      await imprimirTalao(venda, { forcarSistema });
      setFalha(null);
      if (!forcarSistema) avisar(venda.numero ? `Talão nº ${venda.numero} impresso` : 'Talão de teste enviado');
      return true;
    } catch (e) {
      const mensagem = e instanceof ErroImpressao ? e.message : `Erro inesperado: ${(e as Error).message}`;
      setFalha({ venda, mensagem });
      return false;
    } finally {
      setAImprimir(false);
    }
  }

  const modal = (
    <Modal aberto={!!falha} aoFechar={() => setFalha(null)} titulo="O talão não foi impresso">
      <p className="modal-texto">{falha?.mensagem}</p>
      {falha && falha.venda.numero > 0 && (
        <p className="modal-texto suave">O talão nº {falha.venda.numero} está guardado. Podes reimprimi-lo mais tarde em Talões.</p>
      )}
      <div className="acoes-coluna">
        <button type="button" className="btn btn-primario" disabled={aImprimir} onClick={() => falha && imprimir(falha.venda)}>
          {aImprimir ? 'A imprimir…' : 'Tentar de novo'}
        </button>
        <button type="button" className="btn" onClick={() => falha && imprimir(falha.venda, true)}>
          Imprimir pelo sistema ou guardar PDF
        </button>
        <button type="button" className="btn btn-texto" onClick={() => setFalha(null)}>Fechar</button>
      </div>
    </Modal>
  );

  return { imprimir, aImprimir, modal };
}

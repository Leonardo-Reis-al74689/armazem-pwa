import { lerDefinicoes, marcarImpressa, type Definicoes, type Venda } from '../db';
import { gerarEscPos } from './escpos';
import { enviarBle, enviarSerial, ErroImpressao, esquecerBle, esquecerSerial } from './ligacoes';
import { modeloTalao } from './modelo';
import { imprimirPeloSistema } from './sistema';

export { ErroImpressao } from './ligacoes';

/**
 * Imprime um talão com a ligação escolhida nas definições.
 * Tem de ser chamada a partir de um toque (clique), porque o Chrome só mostra
 * a lista de impressoras em resposta a uma ação do utilizador.
 */
export async function imprimirTalao(venda: Venda, opcoes: { forcarSistema?: boolean; def?: Definicoes } = {}) {
  const def = opcoes.def ?? (await lerDefinicoes());
  const modelo = modeloTalao(venda, def);

  if (opcoes.forcarSistema || def.ligacao === 'sistema') {
    imprimirPeloSistema(modelo, def.larguraPapel);
  } else {
    const bytes = gerarEscPos(modelo, def.larguraPapel, def.modoSimples);
    try {
      if (def.ligacao === 'ble') await enviarBle(bytes);
      else await enviarSerial(bytes);
    } catch (e) {
      if (e instanceof ErroImpressao) throw e;
      console.error(e);
      throw new ErroImpressao(`A impressão falhou (${(e as Error).message}). Confirma que a impressora está ligada e tenta de novo.`);
    }
  }

  if (venda.id !== 'teste') await marcarImpressa(venda.id);
}

export async function esquecerImpressora() {
  await esquecerSerial();
  esquecerBle();
}

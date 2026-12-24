/**
 * Envio dos bytes ESC/POS para a impressora.
 *  - serial: Bluetooth clássico (SPP) através da Web Serial API — a maioria das térmicas baratas.
 *  - ble:    Bluetooth Low Energy através da Web Bluetooth API.
 * Ambas exigem Chrome/Edge, HTTPS e um toque do utilizador para mostrar a lista de dispositivos.
 */

export class ErroImpressao extends Error {}

const SPP = '00001101-0000-1000-8000-00805f9b34fb';
const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));

export const suportaSerial = () => 'serial' in navigator;
export const suportaBle = () => 'bluetooth' in navigator;

/* ───────────── Bluetooth clássico (Web Serial) ───────────── */

async function portaMemorizada(): Promise<SerialPort | undefined> {
  const portas = await navigator.serial.getPorts();
  // Preferir uma porta Bluetooth, se houver também adaptadores USB autorizados.
  return portas.find((p) => (p.getInfo() as { bluetoothServiceClassId?: string }).bluetoothServiceClassId) ?? portas[0];
}

export async function enviarSerial(bytes: Uint8Array) {
  if (!suportaSerial()) {
    throw new ErroImpressao('Este browser não consegue ligar a impressoras Bluetooth. Abre a app no Google Chrome atualizado.');
  }

  let porta = await portaMemorizada();
  if (!porta) {
    try {
      porta = await navigator.serial.requestPort({ allowedBluetoothServiceClassIds: [SPP] } as SerialPortRequestOptions);
    } catch (e) {
      if ((e as DOMException).name === 'NotFoundError') {
        throw new ErroImpressao(
          'Nenhuma impressora escolhida. Se ela não aparece na lista, emparelha-a primeiro nas definições de Bluetooth do telemóvel.',
        );
      }
      throw e;
    }
  }

  try {
    await porta.open({ baudRate: 9600 });
  } catch (e) {
    if ((e as DOMException).name !== 'InvalidStateError') { // InvalidStateError = já estava aberta
      throw new ErroImpressao('Não foi possível ligar à impressora. Confirma que está ligada, com papel e perto do telemóvel.');
    }
  }

  const writer = porta.writable!.getWriter();
  try {
    for (let i = 0; i < bytes.length; i += 512) {
      await writer.write(bytes.subarray(i, i + 512));
    }
    await espera(300);
  } finally {
    writer.releaseLock();
    await porta.close().catch(() => {});
  }
}

export async function esquecerSerial() {
  if (!suportaSerial()) return;
  for (const p of await navigator.serial.getPorts()) await p.forget();
}

/* ───────────── Bluetooth Low Energy (Web Bluetooth) ───────────── */

// Serviços usados pelas impressoras térmicas BLE mais comuns.
const SERVICOS_BLE = [
  '000018f0-0000-1000-8000-00805f9b34fb',
  'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
  '49535343-fe7d-4ae5-8fa9-9fafd205e455',
  '0000ff00-0000-1000-8000-00805f9b34fb',
  '0000fee7-0000-1000-8000-00805f9b34fb',
];

let dispositivoBle: BluetoothDevice | null = null;

async function escolherBle(): Promise<BluetoothDevice> {
  // O Chrome pode ainda não lembrar a escolha entre sessões; dentro da sessão fica memorizada.
  if (dispositivoBle) return dispositivoBle;
  try {
    dispositivoBle = await navigator.bluetooth.requestDevice({ acceptAllDevices: true, optionalServices: SERVICOS_BLE });
    return dispositivoBle;
  } catch (e) {
    if ((e as DOMException).name === 'NotFoundError') throw new ErroImpressao('Nenhuma impressora escolhida.');
    throw e;
  }
}

async function caracteristicaEscrita(dispositivo: BluetoothDevice) {
  const servidor = await dispositivo.gatt!.connect();
  for (const servico of await servidor.getPrimaryServices()) {
    for (const c of await servico.getCharacteristics()) {
      if (c.properties.writeWithoutResponse || c.properties.write) return c;
    }
  }
  throw new ErroImpressao('A impressora escolhida não aceita dados por BLE. Experimenta a ligação "Bluetooth clássico".');
}

export async function enviarBle(bytes: Uint8Array) {
  if (!suportaBle()) {
    throw new ErroImpressao('Este browser não suporta Bluetooth. Abre a app no Google Chrome atualizado.');
  }
  const dispositivo = await escolherBle();
  let c: BluetoothRemoteGATTCharacteristic;
  try {
    c = await caracteristicaEscrita(dispositivo);
  } catch (e) {
    dispositivoBle = null;
    if (e instanceof ErroImpressao) throw e;
    throw new ErroImpressao('Não foi possível ligar à impressora. Confirma que está ligada e perto do telemóvel.');
  }
  try {
    const semResposta = c.properties.writeWithoutResponse;
    for (let i = 0; i < bytes.length; i += 100) {
      const bloco = bytes.slice(i, i + 100);
      if (semResposta) {
        await c.writeValueWithoutResponse(bloco);
        await espera(20);
      } else {
        await c.writeValueWithResponse(bloco);
      }
    }
  } finally {
    dispositivo.gatt?.disconnect();
  }
}

export function esquecerBle() {
  dispositivoBle?.gatt?.disconnect();
  dispositivoBle = null;
}

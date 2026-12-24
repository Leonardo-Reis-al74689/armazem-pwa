# Armazém — stock e talões

App (PWA) para gerir o stock de um armazém e imprimir talões de venda numa impressora térmica Bluetooth.
Funciona **sem internet**, instala-se no ecrã principal do Android e corre também no PC (Chrome ou Edge).
Custo: 0 €.

> O talão é informativo (preços e total) e diz "Documento sem valor fiscal".

## Desenvolver

```bash
npm install
npm run dev        # http://localhost:5173 (e no IP da rede, para abrir no telemóvel)
npm run build      # gera a pasta dist/
npm run preview    # serve a versão final em http://localhost:4173
```

> No telemóvel, o Bluetooth só funciona em **HTTPS** (ou em `localhost`). Para testar a impressão no telemóvel, publica primeiro no GitHub Pages.

## Publicar (grátis, GitHub Pages)

1. Cria um repositório no GitHub e faz push deste projeto para o ramo `main`.
2. No repositório: **Settings → Pages → Source: GitHub Actions**.
3. Cada push para `main` publica a app em `https://<utilizador>.github.io/<repositório>/`.

## Instalar no telemóvel

1. Abre o endereço no **Google Chrome**.
2. Menu ⋮ → **Adicionar ao ecrã principal** → **Instalar**.
3. Abre a app pelo ícone. A partir daqui funciona sem internet.

## Primeira impressão

1. Liga a impressora e emparelha-a em **Definições do Android → Bluetooth** (PIN costuma ser `0000` ou `1234`).
2. Na app: **Definições → Impressora** escolhe a largura do papel (58 ou 80 mm) e a ligação **Bluetooth clássico**.
3. Carrega em **Imprimir talão de teste**. O Chrome pede autorização para dispositivos próximos e mostra a lista: escolhe a impressora.
4. A escolha fica memorizada. A partir daí basta **Guardar e imprimir**.

Se o talão sair com caracteres estranhos nos acentos ou no €, liga **Sem acentos nem símbolo €**.
Se a impressora não aparecer na lista, experimenta a ligação **Bluetooth BLE**.

## Backup

Os dados ficam no browser do dispositivo. Em **Definições → Backup** faz-se um ficheiro `.json`
(partilhável para o Google Drive ou email) e restaura-se noutro dispositivo. A app lembra no Início quando passa uma semana sem backup.
**Não limpes os dados do Chrome nem desinstales a app sem ter um backup.**

## Estrutura

```
src/
  db.ts              Base de dados local (Dexie/IndexedDB): produtos, movimentos, vendas, definições
  backup.ts          Exportar/restaurar backup JSON
  format.ts          Euros, quantidades, datas (pt-PT)
  hooks.ts           Navegação e consultas reativas
  print/
    modelo.ts        Conteúdo do talão (o mesmo para ecrã, ESC/POS e sistema)
    escpos.ts        Gera os bytes ESC/POS
    ligacoes.ts      Web Serial (Bluetooth clássico) e Web Bluetooth (BLE)
    sistema.ts       Impressão pelo sistema / PDF
    index.ts         imprimirTalao()
  screens/           Início, Venda, Produtos, Stock, Talões, Definições
  components/        Talão em papel, modal, avisos, tratamento de erros de impressão
```

O stock de cada produto é a **soma dos movimentos** (entradas, saídas, contagens, vendas e anulações):
nunca se edita um número diretamente, por isso o histórico explica sempre o stock atual.

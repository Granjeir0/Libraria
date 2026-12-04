
import 'dotenv/config';

import {
  generateMnemonic,
  MeshWallet
} from '@meshsdk/core';

import { blockchainProvider } from './provider.js';

async function main() {
  const savedMnemonic = process.env.LIBRARY_WALLET_MNEMONIC;

  const isNewWallet = !savedMnemonic;

  // Gera ou recupera a frase mnemônica.
  const mnemonicResult = isNewWallet
    ? generateMnemonic(256)
    : savedMnemonic;

  // Normaliza o resultado para um array de palavras.
  const mnemonic = Array.isArray(mnemonicResult)
    ? mnemonicResult
    : mnemonicResult.trim().split(/\s+/);

  // Verifica a quantidade de palavras.
  if (mnemonic.length !== 24) {
    throw new Error(
      `Esperadas 24 palavras, mas foram encontradas ${mnemonic.length}.`
    );
  }

  // Inicializa a carteira na Cardano Preprod.
  const wallet = new MeshWallet({
    networkId: 0,
    fetcher: blockchainProvider,
    submitter: blockchainProvider,
    key: {
      type: 'mnemonic',
      words: mnemonic
    }
  });

  await wallet.init();

  const address = await wallet.getChangeAddress();

  console.log('\nCarteira da biblioteca inicializada!');
  console.log('Endereço:', address);

  if (isNewWallet) {
    console.log('\nNOVA FRASE MNEMÔNICA:');
    console.log(mnemonic.join(' '));

    console.log('\nCopie a frase para o arquivo .env.');
    console.log('Não compartilhe essa frase com ninguém.');
  }
}

main().catch((error) => {
  console.error('Erro ao criar carteira:', error.message);
});

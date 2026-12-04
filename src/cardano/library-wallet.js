
import 'dotenv/config';

import { MeshWallet } from '@meshsdk/core';
import { blockchainProvider } from './provider.js';

export async function getLibraryWallet() {
  const mnemonicText = process.env.LIBRARY_WALLET_MNEMONIC;

  if (!mnemonicText || !mnemonicText.trim()) {
    throw new Error('Frase mnemônica da biblioteca não configurada.');
  }

  const words = mnemonicText.trim().split(/\s+/);

  if (words.length !== 24) {
    throw new Error('A frase mnemônica deve conter 24 palavras.');
  }

  const wallet = new MeshWallet({
    networkId: 0,
    fetcher: blockchainProvider,
    submitter: blockchainProvider,
    key: {
      type: 'mnemonic',
      words
    }
  });

  await wallet.init();

  return wallet;
}

export async function getStudentTestWallet() {
  const mnemonicText = process.env.STUDENT_TEST_WALLET_MNEMONIC;

  if (!mnemonicText || !mnemonicText.trim()) {
    throw new Error('Carteira de estudante não configurada.');
  }

  const words = mnemonicText.trim().split(/\s+/);

  if (words.length !== 24) {
    throw new Error('A frase mnemônica deve conter 24 palavras.');
  }

  const wallet = new MeshWallet({
    networkId: 0,
    fetcher: blockchainProvider,
    submitter: blockchainProvider,
    key: {
      type: 'mnemonic',
      words
    }
  });

  await wallet.init();

  return wallet;
}

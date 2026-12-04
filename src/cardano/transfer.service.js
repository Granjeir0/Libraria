
import { MeshTxBuilder } from '@meshsdk/core';

import { blockchainProvider } from './provider.js';
import { getLibraryWallet } from './library-wallet.js';

// Converte ADA em lovelace sem erros de precisão.
function adaToLovelace(amountAda) {
  const amount = String(amountAda).trim();

  if (!/^\d+(\.\d{1,6})?$/.test(amount)) {
    throw new Error('Valor de ADA inválido.');
  }

  const [integerPart, decimalPart = ''] = amount.split('.');

  const lovelace =
    BigInt(integerPart) * 1000000n +
    BigInt(decimalPart.padEnd(6, '0'));

  if (lovelace <= 0n) {
    throw new Error('O valor deve ser maior que zero.');
  }

  return lovelace.toString();
}

// Realiza uma transferência de ADA a partir da biblioteca.
export async function transferAda({ recipientAddress, amountAda }) {
  if (
    typeof recipientAddress !== 'string' ||
    !recipientAddress.startsWith('addr_test1')
  ) {
    throw new Error('Endereço destinatário inválido para Preprod.');
  }

  const quantity = adaToLovelace(amountAda);

  // Recupera a carteira administrativa.
  const wallet = await getLibraryWallet();

  const senderAddress = await wallet.getChangeAddress();

  if (senderAddress === recipientAddress) {
    throw new Error('Remetente e destinatário são iguais.');
  }

  // Consulta os UTxOs disponíveis.
  const utxos = await wallet.getUtxos();

  if (utxos.length === 0) {
    throw new Error('A carteira da biblioteca não possui UTxOs.');
  }

  // Inicializa o construtor.
  const txBuilder = new MeshTxBuilder({
    fetcher: blockchainProvider
  });

  // Constrói a transação.
  const unsignedTx = await txBuilder
    .txOut(recipientAddress, [
      {
        unit: 'lovelace',
        quantity
      }
    ])
    .changeAddress(senderAddress)
    .selectUtxosFrom(utxos)
    .complete();

  // Assina a transação.
  const signedTx = await wallet.signTx(unsignedTx);

  // Submete à Cardano.
  const txHash = await wallet.submitTx(signedTx);

  return {
    txHash,
    senderAddress,
    recipientAddress,
    amountAda: String(amountAda)
  };
}

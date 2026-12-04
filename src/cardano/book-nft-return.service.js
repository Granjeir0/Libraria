
import { MeshTxBuilder } from '@meshsdk/core';

import { blockchainProvider } from './provider.js';
import { getLibraryWallet } from './library-wallet.js';

import {
  getStudentWallet
} from '../services/student-wallet.service.js';

export async function transferBookNftBack({
  studentId,
  assetUnit,
  expectedStudentAddress
}) {
  // 1. Recupera as duas carteiras.
  const studentWallet = await getStudentWallet(studentId);
  const libraryWallet = await getLibraryWallet();

  const studentAddress = await studentWallet.getChangeAddress();
  const libraryAddress = await libraryWallet.getChangeAddress();

  if (studentAddress !== expectedStudentAddress) {
    throw new Error(
      'A carteira recuperada não corresponde ao cadastro do estudante.'
    );
  }

  // 2. Verifica a propriedade atual do NFT.
  const holders = await blockchainProvider.fetchAssetAddresses(
    assetUnit
  );

  const studentHolding = holders.find(
    (holder) => holder.address === studentAddress
  );

  if (BigInt(studentHolding?.quantity ?? '0') !== 1n) {
    throw new Error(
      'O estudante não possui exatamente uma unidade do NFT.'
    );
  }

  // 3. Recupera os UTxOs do estudante.
  const studentUtxos = await studentWallet.getUtxos();

  const nftUtxo = studentUtxos.find((utxo) =>
    utxo.output.amount.some(
      (asset) =>
        asset.unit === assetUnit &&
        BigInt(asset.quantity) === 1n
    )
  );

  if (!nftUtxo) {
    throw new Error('UTxO contendo o NFT não encontrado.');
  }

  // 4. Recupera os UTxOs da biblioteca.
  // Eles serão utilizados para pagar a taxa.
  const libraryUtxos = await libraryWallet.getUtxos();

  if (libraryUtxos.length === 0) {
    throw new Error(
      'A carteira da biblioteca não possui fundos para pagar a taxa.'
    );
  }

  console.log('Preparando devolução...');
  console.log('Estudante:', studentAddress);
  console.log('Biblioteca:', libraryAddress);
  console.log('NFT:', assetUnit);

  // 5. Constrói a transação.
  const txBuilder = new MeshTxBuilder({
    fetcher: blockchainProvider,
    verbose: true
  });

  const unsignedTx = await txBuilder

    // Entrada: NFT pertencente ao estudante.
    .txIn(
      nftUtxo.input.txHash,
      nftUtxo.input.outputIndex,
      nftUtxo.output.amount,
      nftUtxo.output.address
    )

    // Saída: NFT e 2 ADA retornam à biblioteca.
    .txOut(libraryAddress, [
      {
        unit: 'lovelace',
        quantity: '2000000'
      },
      {
        unit: assetUnit,
        quantity: '1'
      }
    ])

    // A biblioteca paga a taxa e recebe o troco.
    .changeAddress(libraryAddress)
    .selectUtxosFrom(libraryUtxos)
    .complete();

  console.log('\nTransação construída!');

  // Primeiro: o estudante assina a transação.
const studentSignedTx = await studentWallet.signTx(
  unsignedTx,
  true,
  true
);

console.log('Assinatura do estudante concluída!');

// Segundo: a biblioteca adiciona sua assinatura.
const fullySignedTx = await libraryWallet.signTx(
  studentSignedTx,
  true,
  true
);

console.log('Assinatura da biblioteca concluída!');

// Terceiro: a biblioteca envia a transação.
const txHash = await libraryWallet.submitTx(fullySignedTx);

console.log('Transação enviada:', txHash);

  return {
    txHash,
    assetUnit,
    studentAddress,
    libraryAddress
  };
}

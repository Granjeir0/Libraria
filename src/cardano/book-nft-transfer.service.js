
import { MeshTxBuilder } from '@meshsdk/core';

import { blockchainProvider } from './provider.js';
import { getLibraryWallet } from './library-wallet.js';

// Transfere um NFT da biblioteca para qualquer endereço Preprod.
export async function transferBookNft({
  assetUnit,
  recipientAddress
}) {
  if (
    typeof assetUnit !== 'string' ||
    !/^[0-9a-f]{56,}$/i.test(assetUnit)
  ) {
    throw new Error('Identificador do NFT inválido.');
  }

  if (
    typeof recipientAddress !== 'string' ||
    !recipientAddress.startsWith('addr_test1')
  ) {
    throw new Error('Endereço destinatário inválido para Preprod.');
  }

  // Recupera a carteira administrativa.
  const wallet = await getLibraryWallet();

  const libraryAddress = await wallet.getChangeAddress();

  if (libraryAddress === recipientAddress) {
    throw new Error('Remetente e destinatário são iguais.');
  }

  // Confirma que a biblioteca possui uma unidade do NFT.
  const holders = await blockchainProvider.fetchAssetAddresses(
    assetUnit
  );

  const libraryHolding = holders.find(
    (holder) => holder.address === libraryAddress
  );

  if (BigInt(libraryHolding?.quantity ?? '0') !== 1n) {
    throw new Error(
      'A biblioteca não possui exatamente uma unidade deste NFT.'
    );
  }

  // Recupera os UTxOs da biblioteca.
  const utxos = await wallet.getUtxos();

  const hasAsset = utxos.some((utxo) =>
    utxo.output.amount.some(
      (asset) =>
        asset.unit === assetUnit &&
        BigInt(asset.quantity) >= 1n
    )
  );

  if (!hasAsset) {
    throw new Error('NFT não encontrado nos UTxOs da biblioteca.');
  }

  // Constrói a transação.
  const txBuilder = new MeshTxBuilder({
    fetcher: blockchainProvider
  });

  const unsignedTx = await txBuilder
    .txOut(recipientAddress, [
      {
        unit: 'lovelace',
        quantity: '2000000'
      },
      {
        unit: assetUnit,
        quantity: '1'
      }
    ])
    .changeAddress(libraryAddress)
    .selectUtxosFrom(utxos)
    .complete();

  // Assina e submete a transação.
  const signedTx = await wallet.signTx(unsignedTx);

  const txHash = await wallet.submitTx(signedTx);

  return {
    txHash,
    senderAddress: libraryAddress,
    recipientAddress,
    assetUnit
  };
}

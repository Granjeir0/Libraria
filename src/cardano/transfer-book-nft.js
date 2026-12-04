
import 'dotenv/config';

import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';

import { MeshTxBuilder } from '@meshsdk/core';

import { blockchainProvider } from './provider.js';
import { getLibraryWallet } from './library-wallet.js';

import { readBooks } from '../storage/books.storage.js';
import { readStudents } from '../storage/students.storage.js';

// Dados do nosso teste.
const INVENTORY_CODE = 'LBR-TESTE-0002';
const STUDENT_REGISTRATION = '2026001';

// ADA que acompanhará o NFT no endereço do estudante.
const NFT_OUTPUT_ADA = '2000000';

async function main() {
  // 1. Recupera os registros.
  const books = await readBooks();
  const students = await readStudents();

  const book = books.find(
    (item) => item.inventoryCode === INVENTORY_CODE
  );

  const student = students.find(
    (item) =>
      item.registrationNumber === STUDENT_REGISTRATION
  );

  if (!book) {
    throw new Error('Exemplar não encontrado.');
  }

  if (!student) {
    throw new Error('Estudante não encontrado.');
  }

  // 2. Verifica as condições do empréstimo.
  if (book.status !== 'available') {
    throw new Error('O exemplar não está disponível.');
  }

  if (
    !book.nft?.minted ||
    book.nft.status !== 'confirmed' ||
    !book.nft.assetUnit
  ) {
    throw new Error('O NFT ainda não foi confirmado.');
  }

  if (student.status !== 'active') {
    throw new Error('O estudante não está ativo.');
  }

  if (!student.wallet?.configured) {
    throw new Error('O estudante não possui carteira associada.');
  }

  const recipientAddress = student.wallet.address;

  if (!recipientAddress?.startsWith('addr_test1')) {
    throw new Error('Endereço inválido para a rede Preprod.');
  }

  // 3. Recupera a carteira da biblioteca.
  const wallet = await getLibraryWallet();

  const libraryAddress = await wallet.getChangeAddress();

  if (recipientAddress === libraryAddress) {
    throw new Error('As carteiras são iguais.');
  }

  // 4. Consulta os UTxOs.
  const utxos = await wallet.getUtxos();

  // Localiza especificamente o UTxO que contém o NFT.
  const nftUtxo = utxos.find((utxo) =>
    utxo.output.amount.some(
      (asset) =>
        asset.unit === book.nft.assetUnit &&
        BigInt(asset.quantity) === 1n
    )
  );

  if (!nftUtxo) {
    throw new Error(
      'NFT não encontrado na carteira da biblioteca.'
    );
  }

  console.log('\nPreparando transferência de NFT...');
  console.log('Livro:', book.title);
  console.log('Patrimônio:', book.inventoryCode);
  console.log('Estudante:', student.name);
  console.log('Carteira de destino:', recipientAddress);
  console.log('Asset Unit:', book.nft.assetUnit);

  // 5. Constrói a transação.
  const txBuilder = new MeshTxBuilder({
    fetcher: blockchainProvider,
    verbose: true
  });

  const unsignedTx = await txBuilder
    // Consome o UTxO que contém o NFT.
    .txIn(
      nftUtxo.input.txHash,
      nftUtxo.input.outputIndex,
      nftUtxo.output.amount,
      libraryAddress
    )

    // Envia o NFT e 2 ADA para o estudante.
    .txOut(recipientAddress, [
      {
        unit: 'lovelace',
        quantity: NFT_OUTPUT_ADA
      },
      {
        unit: book.nft.assetUnit,
        quantity: '1'
      }
    ])

    // O restante retorna à biblioteca.
    .changeAddress(libraryAddress)
    .complete();

  console.log('\nTransação construída com sucesso!');

  // 6. Solicita confirmação.
  const rl = createInterface({
    input: stdin,
    output: stdout
  });

  const answer = await rl.question(
    '\nPara assinar e enviar a transferência, digite TRANSFERIR: '
  );

  rl.close();

  if (answer.trim() !== 'TRANSFERIR') {
    console.log('Operação cancelada. Nenhuma transação enviada.');
    return;
  }

  // 7. Assina a transação.
  const signedTx = await wallet.signTx(unsignedTx);

  console.log('\nTransação assinada com sucesso!');

  // 8. Envia para a Cardano.
  const txHash = await wallet.submitTx(signedTx);

  console.log('\nNFT transferido! Submissão realizada.');
  console.log('Transaction Hash:', txHash);
  console.log('Exemplar:', book.title);
  console.log('Destinatário:', student.name);

  console.log('\nAguardando confirmação na blockchain.');
}

main().catch((error) => {
  console.error('\nErro na transferência:', error.message);
  process.exitCode = 1;
});

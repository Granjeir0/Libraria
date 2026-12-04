
import 'dotenv/config';

import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';

import { MeshTxBuilder } from '@meshsdk/core';

import { blockchainProvider } from './provider.js';

import {
  getLibraryWallet,
  getStudentTestWallet
} from './library-wallet.js';

import { readBooks } from '../storage/books.storage.js';
import { readStudents } from '../storage/students.storage.js';

import {
  readLoans,
  writeLoans
} from '../storage/loans.storage.js';

// Dados do nosso teste.
const INVENTORY_CODE = 'LBR-TESTE-0002';
const STUDENT_REGISTRATION = '2026001';

// ADA que acompanhará o NFT na biblioteca.
const NFT_OUTPUT_ADA = '2000000';

async function main() {
  // 1. Recupera os registros.
  const books = await readBooks();
  const students = await readStudents();
  const loans = await readLoans();

  const book = books.find(
    (item) => item.inventoryCode === INVENTORY_CODE
  );

  const student = students.find(
    (item) =>
      item.registrationNumber === STUDENT_REGISTRATION
  );

  if (!book || !student) {
    throw new Error('Livro ou estudante não encontrado.');
  }

  // 2. Localiza o empréstimo ativo.
  const loanIndex = loans.findIndex(
    (loan) =>
      loan.bookId === book.id &&
      loan.studentId === student.id &&
      loan.status === 'active'
  );

  if (loanIndex === -1) {
    throw new Error('Empréstimo ativo não encontrado.');
  }

  const loan = loans[loanIndex];

  // Impede enviar a mesma devolução duas vezes.
  if (loan.blockchain?.returnTxHash) {
    throw new Error(
      'Já existe uma transação de devolução submetida para este empréstimo.'
    );
  }

  if (book.status !== 'loaned') {
    throw new Error('O exemplar não está marcado como emprestado.');
  }

  if (!student.wallet?.configured) {
    throw new Error('Carteira do estudante não configurada.');
  }

  if (!book.nft?.assetUnit) {
    throw new Error('Identificador do NFT não encontrado.');
  }

  // 3. Recupera as duas carteiras.
  const studentWallet = await getStudentTestWallet();
  const libraryWallet = await getLibraryWallet();

  const studentAddress = await studentWallet.getChangeAddress();
  const libraryAddress = await libraryWallet.getChangeAddress();

  if (studentAddress !== student.wallet.address) {
    throw new Error('Endereço da carteira do estudante não corresponde ao cadastro.');
  }

  // 4. Consulta os UTxOs do estudante.
  const utxos = await studentWallet.getUtxos();

  // Localiza o UTxO que contém o NFT.
  const nftUtxo = utxos.find((utxo) =>
    utxo.output.amount.some(
      (asset) =>
        asset.unit === book.nft.assetUnit &&
        BigInt(asset.quantity) === 1n
    )
  );

  if (!nftUtxo) {
    throw new Error('NFT não encontrado na carteira do estudante.');
  }

  // Separa os UTxOs adicionais que pagarão a taxa.
  const feeUtxos = utxos.filter(
    (utxo) =>
      utxo.input.txHash !== nftUtxo.input.txHash ||
      utxo.input.outputIndex !== nftUtxo.input.outputIndex
  );

  // Confere se existem ADA adicionais para pagar a taxa.
  const availableFeeLovelace = feeUtxos.reduce(
    (total, utxo) => {
      const lovelace = utxo.output.amount.find(
        (asset) => asset.unit === 'lovelace'
      );

      return total + BigInt(lovelace?.quantity ?? '0');
    },
    0n
  );

  if (availableFeeLovelace < 1000000n) {
    throw new Error(
      'Saldo adicional insuficiente para custear a taxa.'
    );
  }

  console.log('\nPreparando devolução...');
  console.log('Livro:', book.title);
  console.log('Estudante:', student.name);
  console.log('Remetente:', studentAddress);
  console.log('Destinatário:', libraryAddress);
  console.log('NFT:', book.nft.assetUnit);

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
      nftUtxo.output.address
    )

    // Devolve o NFT e os 2 ADA à biblioteca.
    .txOut(libraryAddress, [
      {
        unit: 'lovelace',
        quantity: NFT_OUTPUT_ADA
      },
      {
        unit: book.nft.assetUnit,
        quantity: '1'
      }
    ])

    // Utiliza outros UTxOs do estudante para pagar a taxa.
    .changeAddress(studentAddress)
    .selectUtxosFrom(feeUtxos)
    .complete();

  console.log('\nTransação construída com sucesso!');

  // 6. Solicita confirmação.
  const rl = createInterface({
    input: stdin,
    output: stdout
  });

  const answer = await rl.question(
    '\nPara assinar e enviar a devolução, digite DEVOLVER: '
  );

  rl.close();

  if (answer.trim() !== 'DEVOLVER') {
    console.log('Operação cancelada. Nenhuma transação enviada.');
    return;
  }

  // 7. Assina com a carteira do estudante.
  const signedTx = await studentWallet.signTx(unsignedTx);

  console.log('\nTransação assinada pelo estudante!');

  // 8. Envia para a Cardano.
  const txHash = await studentWallet.submitTx(signedTx);

  // 9. Registra a submissão sem marcar a devolução como concluída.
  loans[loanIndex] = {
    ...loan,
    blockchain: {
      ...loan.blockchain,
      returnTxHash: txHash
    },
    returnSubmittedAt: new Date().toISOString()
  };

  await writeLoans(loans);

  console.log('\nDevolução submetida com sucesso!');
  console.log('Livro:', book.title);
  console.log('Estudante:', student.name);
  console.log('Transaction Hash:', txHash);

  console.log('\nAguardando confirmação na blockchain.');
}

main().catch((error) => {
  console.error('\nErro na devolução:', error.message);
  process.exitCode = 1;
});


import { blockchainProvider } from './provider.js';

import { readBooks } from '../storage/books.storage.js';
import { readStudents } from '../storage/students.storage.js';

const INVENTORY_CODE = 'LBR-TESTE-0002';
const STUDENT_REGISTRATION = '2026001';

const TX_HASH =
  '0b8712b65b087e0bf43fe49cdfa01b22d38e743e07dfd7f12ab906605dee4ac0';

async function main() {
  const books = await readBooks();
  const students = await readStudents();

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

  if (!student.wallet?.configured) {
    throw new Error('Estudante sem carteira configurada.');
  }

  if (!book.nft?.assetUnit) {
    throw new Error('Identificador do NFT não encontrado.');
  }

  console.log('Consultando transação...');
  console.log('Transaction Hash:', TX_HASH);

  // Verifica se a transação já foi incluída na blockchain.
  try {
    const txInfo = await blockchainProvider.fetchTxInfo(TX_HASH);

    console.log('\nTransação encontrada na blockchain!');

  } catch (error) {
    console.log('\nTransação ainda não localizada.');
    console.log('Detalhe:', error.message);
    console.log('Execute a verificação novamente depois.');
    return;
  }

  // Consulta os endereços que possuem o NFT.
  const holders = await blockchainProvider.fetchAssetAddresses(
    book.nft.assetUnit
  );

  console.log('\nProprietários atuais do NFT:');
  console.log(holders);

  // Verifica a propriedade na carteira do estudante.
  const studentHolding = holders.find(
    (holder) =>
      holder.address === student.wallet.address &&
      BigInt(holder.quantity) === 1n
  );

  if (!studentHolding) {
    console.log('\nO NFT ainda não foi localizado na carteira do estudante.');
    console.log('Não atualize o empréstimo ainda.');
    return;
  }

  console.log('\nTRANSFERÊNCIA CONFIRMADA!');

  console.log('Livro:', book.title);
  console.log('Estudante:', student.name);
  console.log('Patrimônio:', book.inventoryCode);
  console.log('Quantidade recebida:', studentHolding.quantity);

  console.log('\nO estudante agora possui o NFT.');
  console.log('A biblioteca não deve mais possuir esse exemplar.');
}

main().catch((error) => {
  console.error('\nErro na verificação:', error.message);
  process.exitCode = 1;
});

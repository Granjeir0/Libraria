
import { blockchainProvider } from './provider.js';
import { getLibraryWallet } from './library-wallet.js';

import {
  readBooks,
  writeBooks
} from '../storage/books.storage.js';

import {
  readStudents
} from '../storage/students.storage.js';

import {
  readLoans,
  writeLoans
} from '../storage/loans.storage.js';

// Hash da transação de devolução.
const RETURN_TX_HASH =
  '53d441d45e3be21b864e4d647fc33e8be11b2a85cf95215cbcb867d513ed7f78';

async function main() {
  // 1. Recupera os registros.
  const books = await readBooks();
  const students = await readStudents();
  const loans = await readLoans();

  // 2. Localiza o empréstimo correspondente.
  const loanIndex = loans.findIndex(
    (loan) =>
      loan.blockchain?.returnTxHash === RETURN_TX_HASH
  );

  if (loanIndex === -1) {
    throw new Error(
      'Empréstimo com essa transação de devolução não encontrado.'
    );
  }

  const loan = loans[loanIndex];

  if (loan.status === 'returned') {
    console.log('Esta devolução já foi confirmada anteriormente.');
    return;
  }

  const bookIndex = books.findIndex(
    (book) => book.id === loan.bookId
  );

  const student = students.find(
    (student) => student.id === loan.studentId
  );

  if (bookIndex === -1 || !student) {
    throw new Error('Livro ou estudante não encontrado.');
  }

  const book = books[bookIndex];

  if (!book.nft?.assetUnit) {
    throw new Error('Identificador do NFT não encontrado.');
  }

  // 3. Recupera o endereço da biblioteca.
  const libraryWallet = await getLibraryWallet();

  const libraryAddress = await libraryWallet.getChangeAddress();

  // 4. Consulta a transação na blockchain.
  console.log('Consultando transação na Cardano...');
  console.log('Transaction Hash:', RETURN_TX_HASH);

  try {
    await blockchainProvider.fetchTxInfo(RETURN_TX_HASH);
  } catch (error) {
    console.log('\nTransação ainda não localizada.');
    console.log('Detalhe:', error.message);
    console.log('Não envie a devolução novamente.');
    return;
  }

  console.log('\nTransação encontrada na blockchain!');

  // 5. Consulta os proprietários atuais do NFT.
  const holders = await blockchainProvider.fetchAssetAddresses(
    book.nft.assetUnit
  );

  console.log('\nProprietários atuais do NFT:');
  console.log(holders);

  const libraryHolding = holders.find(
    (holder) =>
      holder.address === libraryAddress &&
      BigInt(holder.quantity) === 1n
  );

  const studentHolding = holders.find(
    (holder) =>
      holder.address === student.wallet.address &&
      BigInt(holder.quantity) > 0n
  );

  const totalQuantity = holders.reduce(
    (total, holder) => total + BigInt(holder.quantity),
    0n
  );

  // 6. Confirma a propriedade na carteira da biblioteca.
  if (!libraryHolding || studentHolding || totalQuantity !== 1n) {
    console.log('\nA devolução ainda não foi confirmada.');
    console.log('O NFT não está exclusivamente na carteira da biblioteca.');
    console.log('Os registros locais permanecerão inalterados.');
    return;
  }

  console.log('\nDEVOLUÇÃO CONFIRMADA!');

  // 7. Atualiza o registro do exemplar.
  books[bookIndex] = {
    ...book,
    status: 'available',

    nft: {
      ...book.nft,
      currentOwnerAddress: libraryAddress,
      lastTransferTxHash: RETURN_TX_HASH
    },

    updatedAt: new Date().toISOString()
  };

  // 8. Atualiza o histórico do empréstimo.
  loans[loanIndex] = {
    ...loan,
    status: 'returned',
    returnedAt: new Date().toISOString()
  };

  // 9. Salva os registros.
  await writeBooks(books);
  await writeLoans(loans);

  console.log('\nRegistros atualizados com sucesso!');
  console.log('Livro:', book.title);
  console.log('Estudante:', student.name);
  console.log('Status do livro: available');
  console.log('Status do empréstimo: returned');
  console.log('Proprietário atual: biblioteca');
}

main().catch((error) => {
  console.error('\nErro ao verificar devolução:', error.message);
  process.exitCode = 1;
});

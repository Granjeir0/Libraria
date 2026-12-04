
import { randomUUID } from 'node:crypto';

import { blockchainProvider } from './provider.js';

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

// Dados da transferência que já realizamos.
const INVENTORY_CODE = 'LBR-TESTE-0002';
const STUDENT_REGISTRATION = '2026001';

const TRANSFER_TX_HASH =
  '0b8712b65b087e0bf43fe49cdfa01b22d38e743e07dfd7f12ab906605dee4ac0';

const LOAN_DURATION_DAYS = 7;

async function main() {
  // 1. Recupera os registros locais.
  const books = await readBooks();
  const students = await readStudents();
  const loans = await readLoans();

  const bookIndex = books.findIndex(
    (book) => book.inventoryCode === INVENTORY_CODE
  );

  const student = students.find(
    (student) =>
      student.registrationNumber === STUDENT_REGISTRATION
  );

  if (bookIndex === -1 || !student) {
    throw new Error('Livro ou estudante não encontrado.');
  }

  const book = books[bookIndex];

  // 2. Evita registrar a mesma transferência duas vezes.
  const existingLoan = loans.find(
    (loan) =>
      loan.blockchain?.outgoingTxHash === TRANSFER_TX_HASH
  );

  if (existingLoan) {
    console.log('Esta transferência já possui um empréstimo registrado.');
    console.log('Loan ID:', existingLoan.id);
    return;
  }

  // 3. Verifica as condições dos registros.
  if (book.status !== 'available') {
    throw new Error('O exemplar não está disponível no catálogo.');
  }

  if (!book.nft?.minted || !book.nft?.assetUnit) {
    throw new Error('O exemplar não possui NFT confirmado.');
  }

  if (student.status !== 'active' || !student.wallet?.configured) {
    throw new Error('Estudante inativo ou sem carteira configurada.');
  }

  const activeLoanExists = loans.some(
    (loan) =>
      loan.bookId === book.id &&
      loan.status === 'active'
  );

  if (activeLoanExists) {
    throw new Error('Este exemplar já possui um empréstimo ativo.');
  }

  // 4. Confirma que a transação está na blockchain.
  console.log('Verificando transação na Cardano...');

  await blockchainProvider.fetchTxInfo(TRANSFER_TX_HASH);

  // 5. Consulta os proprietários atuais do NFT.
  const holders = await blockchainProvider.fetchAssetAddresses(
    book.nft.assetUnit
  );

  const studentHolding = holders.find(
    (holder) =>
      holder.address === student.wallet.address &&
      BigInt(holder.quantity) === 1n
  );

  if (!studentHolding) {
    throw new Error(
      'Não foi possível confirmar o NFT na carteira do estudante.'
    );
  }

  // 6. Calcula o prazo de devolução.
  const loanDate = new Date();

  const dueDate = new Date(
    loanDate.getTime() +
    LOAN_DURATION_DAYS * 24 * 60 * 60 * 1000
  );

  // 7. Cria o registro do empréstimo.
  const newLoan = {
    id: randomUUID(),

    bookId: book.id,
    studentId: student.id,

    status: 'active',

    loanDate: loanDate.toISOString(),
    dueDate: dueDate.toISOString(),
    returnedAt: null,

    blockchain: {
      outgoingTxHash: TRANSFER_TX_HASH,
      returnTxHash: null,
      assetUnit: book.nft.assetUnit
    }
  };

  // 8. Atualiza a situação do exemplar.
  const updatedBook = {
    ...book,
    status: 'loaned',

    nft: {
      ...book.nft,
      currentOwnerAddress: student.wallet.address,
      lastTransferTxHash: TRANSFER_TX_HASH
    },

    updatedAt: new Date().toISOString()
  };

  // 9. Persiste as informações.
  books[bookIndex] = updatedBook;

  await writeBooks(books);

  loans.push(newLoan);

  await writeLoans(loans);

  console.log('\nEmpréstimo registrado com sucesso!');
  console.log('Livro:', book.title);
  console.log('Estudante:', student.name);
  console.log('Loan ID:', newLoan.id);
  console.log('Data do empréstimo:', newLoan.loanDate);
  console.log('Prazo de devolução:', newLoan.dueDate);
  console.log('Transaction Hash:', TRANSFER_TX_HASH);
}

main().catch((error) => {
  console.error('\nErro ao registrar empréstimo:', error.message);
  process.exitCode = 1;
});

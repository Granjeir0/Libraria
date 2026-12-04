
import { randomUUID } from 'node:crypto';

import {
  readLoans,
  writeLoans
} from '../storage/loans.storage.js';

import {
  readBooks,
  writeBooks
} from '../storage/books.storage.js';

import {
  readStudents
} from '../storage/students.storage.js';

import { blockchainProvider } from '../cardano/provider.js';
import { getLibraryWallet } from '../cardano/library-wallet.js';

import {
  transferBookNft
} from '../cardano/book-nft-transfer.service.js';

import {
  transferBookNftBack
} from '../cardano/book-nft-return.service.js';

// Lista todos os empréstimos.
export async function listLoans() {
  return await readLoans();
}

// Consulta um empréstimo específico.
export async function getLoanById(id) {
  const loans = await readLoans();

  const loan = loans.find(
    (loan) => loan.id === id
  );

  if (!loan) {
    const error = new Error('Empréstimo não encontrado.');
    error.statusCode = 404;
    throw error;
  }

  return loan;
}

// Solicita um empréstimo genérico.
export async function createLoan({
  bookId,
  studentId,
  durationDays = 7
}) {
  if (
    typeof bookId !== 'string' ||
    typeof studentId !== 'string'
  ) {
    const error = new Error(
      'ID do livro e ID do estudante são obrigatórios.'
    );

    error.statusCode = 400;
    throw error;
  }

  if (
    !Number.isInteger(durationDays) ||
    durationDays < 1 ||
    durationDays > 30
  ) {
    const error = new Error(
      'O prazo deve ser entre 1 e 30 dias.'
    );

    error.statusCode = 400;
    throw error;
  }

  const books = await readBooks();
  const students = await readStudents();
  const loans = await readLoans();

  const bookIndex = books.findIndex(
    (book) => book.id === bookId
  );

  const student = students.find(
    (student) => student.id === studentId
  );

  if (bookIndex === -1 || !student) {
    const error = new Error('Livro ou estudante não encontrado.');
    error.statusCode = 404;
    throw error;
  }

  const book = books[bookIndex];

  if (book.status !== 'available') {
    const error = new Error('Exemplar indisponível.');
    error.statusCode = 409;
    throw error;
  }

  if (
    !book.nft?.minted ||
    book.nft.status !== 'confirmed' ||
    !book.nft.assetUnit
  ) {
    const error = new Error('Exemplar sem NFT confirmado.');
    error.statusCode = 409;
    throw error;
  }

  if (student.status !== 'active') {
    const error = new Error('Estudante inativo.');
    error.statusCode = 409;
    throw error;
  }

  if (!student.wallet?.configured) {
    const error = new Error('Estudante sem carteira configurada.');
    error.statusCode = 409;
    throw error;
  }

  // Impede dois empréstimos ativos ou pendentes para o mesmo livro.
  const alreadyBorrowed = loans.some(
    (loan) =>
      loan.bookId === bookId &&
      ['pending', 'active'].includes(loan.status)
  );

  if (alreadyBorrowed) {
    const error = new Error(
      'Este exemplar já possui um empréstimo pendente ou ativo.'
    );

    error.statusCode = 409;
    throw error;
  }

  // Transfere o NFT para o estudante.
  const transfer = await transferBookNft({
    assetUnit: book.nft.assetUnit,
    recipientAddress: student.wallet.address
  });

  const loanDate = new Date();

  const dueDate = new Date(
    loanDate.getTime() +
    durationDays * 24 * 60 * 60 * 1000
  );

  // Cria o registro pendente.
  const newLoan = {
    id: randomUUID(),
    bookId,
    studentId,
    status: 'pending',
    loanDate: loanDate.toISOString(),
    dueDate: dueDate.toISOString(),
    returnedAt: null,

    blockchain: {
      outgoingTxHash: transfer.txHash,
      returnTxHash: null,
      assetUnit: book.nft.assetUnit,
      confirmedAt: null
    }
  };

  // Reserva o exemplar até a confirmação.
  books[bookIndex] = {
    ...book,
    status: 'loan_pending',

    nft: {
      ...book.nft,
      pendingOwnerAddress: student.wallet.address
    },

    updatedAt: new Date().toISOString()
  };

  loans.push(newLoan);

  await writeLoans(loans);
  await writeBooks(books);

  return newLoan;
}

// Confirma o empréstimo depois da verificação na Cardano.
export async function confirmLoan(loanId) {
  const loans = await readLoans();
  const books = await readBooks();
  const students = await readStudents();

  const loanIndex = loans.findIndex(
    (loan) => loan.id === loanId
  );

  if (loanIndex === -1) {
    const error = new Error('Empréstimo não encontrado.');
    error.statusCode = 404;
    throw error;
  }

  const loan = loans[loanIndex];

  if (loan.status === 'active') {
    return loan;
  }

  if (loan.status !== 'pending') {
    const error = new Error(
      'Este empréstimo não está aguardando confirmação.'
    );

    error.statusCode = 409;
    throw error;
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

  // Consulta a transação na blockchain.
  await blockchainProvider.fetchTxInfo(
    loan.blockchain.outgoingTxHash
  );

  // Consulta os proprietários atuais do NFT.
  const holders = await blockchainProvider.fetchAssetAddresses(
    loan.blockchain.assetUnit
  );

  const libraryWallet = await getLibraryWallet();
  const libraryAddress = await libraryWallet.getChangeAddress();

  const studentHolding = holders.find(
    (holder) =>
      holder.address === student.wallet.address &&
      BigInt(holder.quantity) === 1n
  );

  const totalQuantity = holders.reduce(
    (total, holder) => total + BigInt(holder.quantity),
    0n
  );

  if (
    !studentHolding ||
    totalQuantity !== 1n ||
    holders.some((holder) => holder.address === libraryAddress)
  ) {
    const error = new Error(
      'O NFT ainda não está confirmado na carteira do estudante.'
    );

    error.statusCode = 409;
    throw error;
  }

  // Atualiza o empréstimo.
  const confirmedLoan = {
    ...loan,
    status: 'active',
    blockchain: {
      ...loan.blockchain,
      confirmedAt: new Date().toISOString()
    }
  };

  loans[loanIndex] = confirmedLoan;

  // Atualiza o exemplar.
  const {
    pendingOwnerAddress,
    ...nftData
  } = book.nft;

  books[bookIndex] = {
    ...book,
    status: 'loaned',

    nft: {
      ...nftData,
      currentOwnerAddress: student.wallet.address
    },

    updatedAt: new Date().toISOString()
  };

  await writeLoans(loans);
  await writeBooks(books);

  return confirmedLoan;
}


export async function requestLoanReturn(loanId) {
  const loans = await readLoans();
  const books = await readBooks();
  const students = await readStudents();

  // Localiza o empréstimo.
  const loanIndex = loans.findIndex(
    (loan) => loan.id === loanId
  );

  if (loanIndex === -1) {
    const error = new Error('Empréstimo não encontrado.');
    error.statusCode = 404;
    throw error;
  }

  const loan = loans[loanIndex];

  if (loan.status !== 'active') {
    const error = new Error(
      'Somente empréstimos ativos podem ser devolvidos.'
    );

    error.statusCode = 409;
    throw error;
  }

  if (loan.blockchain?.returnTxHash) {
    const error = new Error(
      'Já existe uma devolução submetida para este empréstimo.'
    );

    error.statusCode = 409;
    throw error;
  }

  const book = books.find(
    (item) => item.id === loan.bookId
  );

  const student = students.find(
    (item) => item.id === loan.studentId
  );

  if (!book || !student) {
    throw new Error('Livro ou estudante não encontrado.');
  }

  if (book.status !== 'loaned') {
    throw new Error('Exemplar não está marcado como emprestado.');
  }

  if (!student.wallet?.configured) {
    throw new Error('Estudante sem carteira configurada.');
  }

  // Submete a devolução utilizando a carteira individual.
  const transfer = await transferBookNftBack({
    studentId: student.id,
    assetUnit: loan.blockchain.assetUnit,
    expectedStudentAddress: student.wallet.address
  });

  // Registra a submissão sem confirmar a devolução.
  const updatedLoan = {
    ...loan,
    status: 'return_pending',

    blockchain: {
      ...loan.blockchain,
      returnTxHash: transfer.txHash
    },

    returnSubmittedAt: new Date().toISOString()
  };

  loans[loanIndex] = updatedLoan;

  await writeLoans(loans);

  return updatedLoan;
}


export async function confirmLoanReturn(loanId) {
  const loans = await readLoans();
  const books = await readBooks();
  const students = await readStudents();

  const loanIndex = loans.findIndex(
    (loan) => loan.id === loanId
  );

  if (loanIndex === -1) {
    const error = new Error('Empréstimo não encontrado.');
    error.statusCode = 404;
    throw error;
  }

  const loan = loans[loanIndex];

  if (loan.status === 'returned') {
    return loan;
  }

  if (loan.status !== 'return_pending') {
    const error = new Error(
      'Não existe devolução aguardando confirmação.'
    );

    error.statusCode = 409;
    throw error;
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

  // Consulta a transação.
  await blockchainProvider.fetchTxInfo(
    loan.blockchain.returnTxHash
  );

  // Consulta os proprietários atuais do NFT.
  const holders = await blockchainProvider.fetchAssetAddresses(
    loan.blockchain.assetUnit
  );

  const libraryWallet = await getLibraryWallet();

  const libraryAddress = await libraryWallet.getChangeAddress();

  const libraryHolding = holders.find(
    (holder) => holder.address === libraryAddress
  );

  const studentHolding = holders.find(
    (holder) => holder.address === student.wallet.address
  );

  const totalQuantity = holders.reduce(
    (total, holder) => total + BigInt(holder.quantity),
    0n
  );

  if (
    BigInt(libraryHolding?.quantity ?? '0') !== 1n ||
    studentHolding ||
    totalQuantity !== 1n
  ) {
    const error = new Error(
      'O NFT ainda não está confirmado na carteira da biblioteca.'
    );

    error.statusCode = 409;
    throw error;
  }

  // Atualiza o empréstimo.
  const updatedLoan = {
    ...loan,
    status: 'returned',
    returnedAt: new Date().toISOString()
  };

  loans[loanIndex] = updatedLoan;

  // Atualiza a situação do exemplar.
  books[bookIndex] = {
    ...book,
    status: 'available',

    nft: {
      ...book.nft,
      currentOwnerAddress: libraryAddress,
      lastTransferTxHash: loan.blockchain.returnTxHash
    },

    updatedAt: new Date().toISOString()
  };

  await writeLoans(loans);
  await writeBooks(books);

  return updatedLoan;
}

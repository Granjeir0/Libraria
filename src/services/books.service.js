
import { randomUUID } from 'node:crypto';

import {
  readBooks,
  writeBooks
} from '../storage/books.storage.js';

// Recupera todos os livros.
export async function listBooks() {
  return await readBooks();
}


export async function getBookById(id) {
  const books = await readBooks();

  const book = books.find((book) => book.id === id);

  if (!book) {
    const error = new Error('Exemplar não encontrado.');
    error.statusCode = 404;
    throw error;
  }

  return book;
}


export async function updateBook(id, data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    const error = new Error('Dados para atualização inválidos.');
    error.statusCode = 400;
    throw error;
  }

  const allowedFields = [
    'title',
    'author',
    'isbn',
    'publisher',
    'publicationYear',
    'imageUri'
  ];

  const receivedFields = Object.keys(data);

  if (receivedFields.length === 0) {
    const error = new Error('Informe pelo menos um campo para atualizar.');
    error.statusCode = 400;
    throw error;
  }

  const invalidField = receivedFields.find(
    (field) => !allowedFields.includes(field)
  );

  if (invalidField) {
    const error = new Error(
      `O campo ${invalidField} não pode ser atualizado por esta operação.`
    );

    error.statusCode = 400;
    throw error;
  }

  const books = await readBooks();

  const index = books.findIndex((book) => book.id === id);

  if (index === -1) {
    const error = new Error('Exemplar não encontrado.');
    error.statusCode = 404;
    throw error;
  }

  // Cria uma cópia do registro atual.
  const updatedBook = { ...books[index] };

  // Atualiza o título, caso tenha sido informado.
  if (Object.hasOwn(data, 'title')) {
    if (typeof data.title !== 'string' || !data.title.trim()) {
      const error = new Error('Título inválido.');
      error.statusCode = 400;
      throw error;
    }

    updatedBook.title = data.title.trim();
  }

  // Atualiza o autor.
  if (Object.hasOwn(data, 'author')) {
    if (typeof data.author !== 'string' || !data.author.trim()) {
      const error = new Error('Autor inválido.');
      error.statusCode = 400;
      throw error;
    }

    updatedBook.author = data.author.trim();
  }

  // Atualiza o ISBN.
  if (Object.hasOwn(data, 'isbn')) {
    if (data.isbn !== null && typeof data.isbn !== 'string') {
      const error = new Error('ISBN inválido.');
      error.statusCode = 400;
      throw error;
    }

    updatedBook.isbn = data.isbn?.trim() || null;
  }

  // Atualiza a editora.
  if (Object.hasOwn(data, 'publisher')) {
    if (data.publisher !== null && typeof data.publisher !== 'string') {
      const error = new Error('Editora inválida.');
      error.statusCode = 400;
      throw error;
    }

    updatedBook.publisher = data.publisher?.trim() || null;
  }

  // Atualiza o ano de publicação.
  if (Object.hasOwn(data, 'publicationYear')) {
    if (data.publicationYear === null || data.publicationYear === '') {
      updatedBook.publicationYear = null;
    } else {
      const year = Number(data.publicationYear);

      if (!Number.isSafeInteger(year) || year <= 0) {
        const error = new Error('Ano de publicação inválido.');
        error.statusCode = 400;
        throw error;
      }

      updatedBook.publicationYear = year;
    }
  }

    // Atualiza o endereço da imagem.
    if (Object.hasOwn(data, 'imageUri')) {
        if (data.imageUri === null || data.imageUri === '') {
            updatedBook.imageUri = null;
        } else if (
            typeof data.imageUri !== 'string' ||
            !/^(https:\/\/|ipfs:\/\/|ar:\/\/)\S+$/i.test(data.imageUri.trim())
        ) {
            const error = new Error('Endereço da imagem inválido.');
            error.statusCode = 400;
            throw error;
        } else {
            updatedBook.imageUri = data.imageUri.trim();
        }
    }

  updatedBook.updatedAt = new Date().toISOString();

  books[index] = updatedBook;

  await writeBooks(books);

  return updatedBook;
}


// Cadastra um novo exemplar.
export async function createBook(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    const error = new Error('Dados do livro inválidos.');
    error.statusCode = 400;
    throw error;
  }

  const {
    inventoryCode,
    title,
    author,
    isbn,
    publisher,
    publicationYear,
    imageUri
  } = data;

  // Valida os campos obrigatórios.
  if (
    typeof inventoryCode !== 'string' ||
    typeof title !== 'string' ||
    typeof author !== 'string' ||
    !inventoryCode.trim() ||
    !title.trim() ||
    !author.trim()
  ) {
    const error = new Error(
      'Código de patrimônio, título e autor são obrigatórios.'
    );

    error.statusCode = 400;
    throw error;
  }

  const books = await readBooks();

  const normalizedCode = inventoryCode.trim().toUpperCase();

  // Impede cadastrar duas vezes o mesmo exemplar.
  const alreadyExists = books.some(
    (book) => book.inventoryCode === normalizedCode
  );

  if (alreadyExists) {
    const error = new Error(
      'Já existe um exemplar com esse código de patrimônio.'
    );

    error.statusCode = 409;
    throw error;
  }

  // Valida o ano de publicação, quando informado.
  let year = null;

  if (
    publicationYear !== undefined &&
    publicationYear !== null &&
    publicationYear !== ''
  ) {
    year = Number(publicationYear);

    if (!Number.isSafeInteger(year) || year <= 0) {
      const error = new Error('Ano de publicação inválido.');
      error.statusCode = 400;
      throw error;
    }
  }

// Valida o endereço da imagem, caso tenha sido informado.
    if (
        imageUri !== undefined &&
        imageUri !== null &&
        imageUri !== ''
    ) {
        if (
            typeof imageUri !== 'string' ||
            !/^(https:\/\/|ipfs:\/\/|ar:\/\/)\S+$/i.test(imageUri.trim())
        ) {
            const error = new Error('Endereço da imagem inválido.');
            error.statusCode = 400;
            throw error;
        }
    }

  // Cria o registro do exemplar.
  const newBook = {
    id: randomUUID(),
    inventoryCode: normalizedCode,
    title: title.trim(),
    author: author.trim(),
    isbn: typeof isbn === 'string' ? isbn.trim() || null : null,
    publisher: typeof publisher === 'string'
      ? publisher.trim() || null
      : null,
    publicationYear: year,
    status: 'available',
    imageUri: imageUri?.trim() || null,

    // Informações que serão preenchidas na futura integração NFT.
    nft: {
      minted: false,
      policyId: null,
      assetName: null
    },

    createdAt: new Date().toISOString()
  };

  books.push(newBook);

  await writeBooks(books);

  return newBook;
}


export async function archiveBook(id) {
  const books = await readBooks();

  const index = books.findIndex((book) => book.id === id);

  if (index === -1) {
    const error = new Error('Exemplar não encontrado.');
    error.statusCode = 404;
    throw error;
  }

  const book = books[index];

  // Não permite desativar um exemplar emprestado.
  if (book.status === 'loaned') {
    const error = new Error(
      'Não é possível desativar um exemplar emprestado.'
    );

    error.statusCode = 409;
    throw error;
  }

  // Não permite desativar novamente.
  if (book.status === 'inactive') {
    const error = new Error('Este exemplar já está desativado.');
    error.statusCode = 409;
    throw error;
  }

  const updatedBook = {
    ...book,
    status: 'inactive',
    archivedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  books[index] = updatedBook;

  await writeBooks(books);

  return updatedBook;
}

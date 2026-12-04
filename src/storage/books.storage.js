
import {
  mkdir,
  readFile,
  writeFile
} from 'node:fs/promises';

import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

// Caminho do arquivo books.json.
const filePath = fileURLToPath(
  new URL('../../data/books.json', import.meta.url)
);

// Lê os livros cadastrados.
export async function readBooks() {
  await mkdir(dirname(filePath), { recursive: true });

  try {
    const content = await readFile(filePath, 'utf8');
    const books = JSON.parse(content);

    if (!Array.isArray(books)) {
      throw new Error('O arquivo books.json precisa conter uma lista.');
    }

    return books;

  } catch (error) {
    if (error.code === 'ENOENT') {
      await writeFile(filePath, '[]\n', 'utf8');
      return [];
    }

    throw error;
  }
}

// Salva a lista atualizada de livros.
export async function writeBooks(books) {
  await mkdir(dirname(filePath), { recursive: true });

  await writeFile(
    filePath,
    JSON.stringify(books, null, 2) + '\n',
    'utf8'
  );
}

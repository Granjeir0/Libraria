
import {
  mkdir,
  readFile,
  writeFile
} from 'node:fs/promises';

import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const filePath = fileURLToPath(
  new URL('../../data/loans.json', import.meta.url)
);

// Recupera os empréstimos registrados.
export async function readLoans() {
  await mkdir(dirname(filePath), { recursive: true });

  try {
    const content = await readFile(filePath, 'utf8');
    const loans = JSON.parse(content);

    if (!Array.isArray(loans)) {
      throw new Error(
        'O arquivo loans.json precisa conter uma lista.'
      );
    }

    return loans;

  } catch (error) {
    if (error.code === 'ENOENT') {
      await writeFile(filePath, '[]\n', 'utf8');
      return [];
    }

    throw error;
  }
}

// Salva os empréstimos atualizados.
export async function writeLoans(loans) {
  await mkdir(dirname(filePath), { recursive: true });

  await writeFile(
    filePath,
    JSON.stringify(loans, null, 2) + '\n',
    'utf8'
  );
}

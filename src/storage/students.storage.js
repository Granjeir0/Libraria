
import {
  mkdir,
  readFile,
  writeFile
} from 'node:fs/promises';

import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const filePath = fileURLToPath(
  new URL('../../data/students.json', import.meta.url)
);

// Recupera os estudantes cadastrados.
export async function readStudents() {
  await mkdir(dirname(filePath), { recursive: true });

  try {
    const content = await readFile(filePath, 'utf8');
    const students = JSON.parse(content);

    if (!Array.isArray(students)) {
      throw new Error(
        'O arquivo students.json precisa conter uma lista.'
      );
    }

    return students;

  } catch (error) {
    if (error.code === 'ENOENT') {
      await writeFile(filePath, '[]\n', 'utf8');
      return [];
    }

    throw error;
  }
}

// Salva a lista atualizada.
export async function writeStudents(students) {
  await mkdir(dirname(filePath), { recursive: true });

  await writeFile(
    filePath,
    JSON.stringify(students, null, 2) + '\n',
    'utf8'
  );
}

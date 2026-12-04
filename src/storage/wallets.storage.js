
import {
  mkdir,
  readFile,
  writeFile,
  unlink
} from 'node:fs/promises';

import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const walletsDirectory = fileURLToPath(
  new URL('../../wallets/', import.meta.url)
);

// Valida o identificador e constrói o caminho do arquivo.
function getWalletFilePath(studentId) {
  const uuidPattern =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  if (
    typeof studentId !== 'string' ||
    !uuidPattern.test(studentId)
  ) {
    throw new Error('ID de estudante inválido.');
  }

  return join(walletsDirectory, `${studentId}.json`);
}

// Valida a estrutura dos dados criptografados.
function validateEncryptedWallet(data) {
  if (
    !data ||
    typeof data !== 'object' ||
    Array.isArray(data) ||
    data.version !== 1 ||
    data.algorithm !== 'aes-256-gcm' ||
    typeof data.iv !== 'string' ||
    !/^[0-9a-f]{24}$/i.test(data.iv) ||
    typeof data.authTag !== 'string' ||
    !/^[0-9a-f]{32}$/i.test(data.authTag) ||
    typeof data.ciphertext !== 'string' ||
    !/^(?:[0-9a-f]{2})+$/i.test(data.ciphertext)
  ) {
    throw new Error('Dados da carteira criptografada inválidos.');
  }
}

// Armazena uma carteira criptografada.
export async function saveStudentWallet(studentId, encryptedData) {
  const filePath = getWalletFilePath(studentId);

  validateEncryptedWallet(encryptedData);

  await mkdir(walletsDirectory, { recursive: true });

  await writeFile(
    filePath,
    JSON.stringify(encryptedData, null, 2) + '\n',
    {
      encoding: 'utf8',
      flag: 'wx',
      mode: 0o600
    }
  );

  return true;
}

// Recupera uma carteira criptografada.
export async function readStudentWallet(studentId) {
  const filePath = getWalletFilePath(studentId);

  try {
    const content = await readFile(filePath, 'utf8');

    const encryptedData = JSON.parse(content);

    validateEncryptedWallet(encryptedData);

    return encryptedData;

  } catch (error) {
    if (error.code === 'ENOENT') {
      return null;
    }

    throw error;
  }
}

// Remove um arquivo de carteira.
export async function deleteStudentWallet(studentId) {
  const filePath = getWalletFilePath(studentId);

  try {
    await unlink(filePath);
    return true;

  } catch (error) {
    if (error.code === 'ENOENT') {
      return false;
    }

    throw error;
  }
}
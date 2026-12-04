
import 'dotenv/config';

import {
  createCipheriv,
  createDecipheriv,
  randomBytes
} from 'node:crypto';

// Algoritmo utilizado.
const ALGORITHM = 'aes-256-gcm';

// Vetor de inicialização: 12 bytes.
const IV_LENGTH = 12;

// Verifica e recupera a chave mestra.
function getEncryptionKey() {
  const keyHex = process.env.WALLET_ENCRYPTION_KEY;

  if (!keyHex || !/^[0-9a-fA-F]{64}$/.test(keyHex)) {
    throw new Error(
      'WALLET_ENCRYPTION_KEY deve conter exatamente 64 caracteres hexadecimais.'
    );
  }

  return Buffer.from(keyHex, 'hex');
}

// Criptografa uma frase mnemônica.
export function encryptMnemonic(mnemonic) {
  if (typeof mnemonic !== 'string' || !mnemonic.trim()) {
    throw new Error('Frase mnemônica inválida.');
  }

  const words = mnemonic.trim().split(/\s+/);

  if (words.length !== 24) {
    throw new Error('A frase mnemônica deve conter 24 palavras.');
  }

  const key = getEncryptionKey();

  // Cada criptografia utiliza um IV diferente.
  const iv = randomBytes(IV_LENGTH);

  const cipher = createCipheriv(
    ALGORITHM,
    key,
    iv
  );

  const encrypted = Buffer.concat([
    cipher.update(mnemonic.trim(), 'utf8'),
    cipher.final()
  ]);

  // Tag utilizada para verificar a integridade.
  const authTag = cipher.getAuthTag();

  return {
    version: 1,
    algorithm: ALGORITHM,
    iv: iv.toString('hex'),
    authTag: authTag.toString('hex'),
    ciphertext: encrypted.toString('hex')
  };
}

// Descriptografa uma frase mnemônica.
export function decryptMnemonic(encryptedData) {
  if (
    !encryptedData ||
    encryptedData.version !== 1 ||
    encryptedData.algorithm !== ALGORITHM
  ) {
    throw new Error('Formato de carteira criptografada inválido.');
  }

  const key = getEncryptionKey();

  const iv = Buffer.from(encryptedData.iv, 'hex');
  const authTag = Buffer.from(encryptedData.authTag, 'hex');
  const ciphertext = Buffer.from(encryptedData.ciphertext, 'hex');

  if (
    iv.length !== IV_LENGTH ||
    authTag.length !== 16 ||
    ciphertext.length === 0
  ) {
    throw new Error('Dados criptografados inválidos.');
  }

  try {
    const decipher = createDecipheriv(
      ALGORITHM,
      key,
      iv
    );

    decipher.setAuthTag(authTag);

    const decrypted = Buffer.concat([
      decipher.update(ciphertext),
      decipher.final()
    ]);

    const mnemonic = decrypted.toString('utf8');

    if (mnemonic.trim().split(/\s+/).length !== 24) {
      throw new Error('Quantidade de palavras inválida.');
    }

    return mnemonic;

  } catch {
    throw new Error(
      'Não foi possível descriptografar a carteira. Verifique a chave mestra e a integridade dos dados.'
    );
  }
}

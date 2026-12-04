import { randomBytes } from 'node:crypto';

import {
  generateMnemonic,
  MeshWallet
} from '@meshsdk/core';

import { config as loadEnv, parse } from 'dotenv';

import { constants as fsConstants } from 'node:fs';

import {
  access,
  copyFile,
  readFile,
  readdir,
  writeFile
} from 'node:fs/promises';

import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '../..'
);

const envPath = resolve(projectRoot, '.env');
const envExamplePath = resolve(projectRoot, '.env.example');

// Cria o .env a partir do modelo, caso ainda não exista.
async function ensureEnvFile() {
  try {
    await access(envPath);
    return;
  } catch (error) {
    if (error.code !== 'ENOENT') {
      throw error;
    }
  }

  try {
    await copyFile(
      envExamplePath,
      envPath,
      fsConstants.COPYFILE_EXCL
    );

    console.log('Arquivo .env criado a partir de .env.example.');
  } catch (error) {
    if (error.code === 'EEXIST') {
      return;
    }

    if (error.code === 'ENOENT') {
      throw new Error(
        'Não foi possível encontrar o arquivo .env.example na raiz do projeto.'
      );
    }

    throw error;
  }
}


async function ensureWalletEncryptionKey() {
  const envContent = await readFile(envPath, 'utf8');

  const lines = envContent.split(/\r?\n/);

  const declarations = lines
    .filter((line) =>
      /^\s*(?:export\s+)?WALLET_ENCRYPTION_KEY\s*=/.test(line)
    );

  const values = declarations.map(
    (line) => parse(line).WALLET_ENCRYPTION_KEY?.trim() || ''
  );

  const existingKey =
    process.env.WALLET_ENCRYPTION_KEY?.trim() ||
    values.filter(Boolean).at(-1) ||
    '';

  let encryptionKey = existingKey;

  if (encryptionKey) {
    if (!/^[0-9a-fA-F]{64}$/.test(encryptionKey)) {
      throw new Error(
        'WALLET_ENCRYPTION_KEY inválida. Ela deve conter exatamente 64 caracteres hexadecimais.'
      );
    }
  } else {
    // Não gera outra chave se já existirem carteiras criptografadas.
    const walletsDir = resolve(projectRoot, 'wallets');

    let existingWalletFiles = [];

    try {
      const files = await readdir(walletsDir);

      existingWalletFiles = files.filter(
        (file) => file.toLowerCase().endsWith('.json')
      );
    } catch (error) {
      if (error.code !== 'ENOENT') {
        throw error;
      }
    }

    if (existingWalletFiles.length > 0) {
      throw new Error(
        'Existem carteiras armazenadas, mas WALLET_ENCRYPTION_KEY não está configurada. Restaure a chave original antes de continuar.'
      );
    }

    encryptionKey = randomBytes(32).toString('hex');

    console.log('Nova chave de criptografia gerada.');
  }

  // Atualiza ou insere a variável no .env.
  const eol = envContent.includes('\r\n') ? '\r\n' : '\n';

  const updatedLines = [];
  let inserted = false;

  for (const line of lines) {
    if (
      /^\s*(?:export\s+)?WALLET_ENCRYPTION_KEY\s*=/.test(line)
    ) {
      if (!inserted) {
        updatedLines.push(
          `WALLET_ENCRYPTION_KEY="${encryptionKey}"`
        );

        inserted = true;
      }

      continue;
    }

    updatedLines.push(line);
  }

  if (!inserted) {
    while (
      updatedLines.length > 0 &&
      updatedLines.at(-1) === ''
    ) {
      updatedLines.pop();
    }

    if (updatedLines.length > 0) {
      updatedLines.push('');
    }

    updatedLines.push(
      `WALLET_ENCRYPTION_KEY="${encryptionKey}"`
    );
  }

  const updatedContent =
    `${updatedLines.join(eol).replace(/(?:\r?\n)*$/, '')}${eol}`;

  await writeFile(envPath, updatedContent, {
    encoding: 'utf8',
    mode: 0o600
  });

  process.env.WALLET_ENCRYPTION_KEY = encryptionKey;

  console.log('Chave de criptografia configurada no .env.');
}


// Salva a frase sem sobrescrever uma frase já existente.
async function saveMnemonicToEnv(mnemonicWords) {
  const envContent = await readFile(envPath, 'utf8');

  const declarations = envContent
    .split(/\r?\n/)
    .filter((line) =>
      /^\s*(?:export\s+)?LIBRARY_WALLET_MNEMONIC\s*=/.test(line)
    );

  const existingValues = declarations.map(
    (line) => parse(line).LIBRARY_WALLET_MNEMONIC?.trim()
  );

  if (existingValues.some(Boolean)) {
    throw new Error(
      'O .env já contém uma frase de carteira. Por segurança, ela não será sobrescrita.'
    );
  }

  const eol = envContent.includes('\r\n') ? '\r\n' : '\n';
  const lines = envContent.split(/\r?\n/);
  const updatedLines = [];

  let inserted = false;

  for (const line of lines) {
    if (
      /^\s*(?:export\s+)?LIBRARY_WALLET_MNEMONIC\s*=/.test(line)
    ) {
      if (!inserted) {
        updatedLines.push(
          `LIBRARY_WALLET_MNEMONIC="${mnemonicWords.join(' ')}"`
        );

        inserted = true;
      }

      continue;
    }

    updatedLines.push(line);
  }

  if (!inserted) {
    while (
      updatedLines.length > 0 &&
      updatedLines.at(-1) === ''
    ) {
      updatedLines.pop();
    }

    if (updatedLines.length > 0) {
      updatedLines.push('');
    }

    updatedLines.push(
      `LIBRARY_WALLET_MNEMONIC="${mnemonicWords.join(' ')}"`
    );
  }

  const updatedContent =
    `${updatedLines.join(eol).replace(/(?:\r?\n)*$/, '')}${eol}`;

  await writeFile(envPath, updatedContent, {
    encoding: 'utf8',
    mode: 0o600
  });
}

async function main() {
  // Primeiro garante que o .env existe.
  await ensureEnvFile();

  // Depois carrega as configurações.
  loadEnv({ path: envPath });

  await ensureWalletEncryptionKey();

  const savedMnemonic =
    process.env.LIBRARY_WALLET_MNEMONIC?.trim() || '';

  const isNewWallet = savedMnemonic.length === 0;

  // Gera uma frase nova ou recupera a frase existente.
  const mnemonicResult = isNewWallet
    ? generateMnemonic(256)
    : savedMnemonic;

  const mnemonic = Array.isArray(mnemonicResult)
    ? mnemonicResult
    : mnemonicResult.trim().split(/\s+/);

  if (mnemonic.length !== 24) {
    throw new Error(
      `Esperadas 24 palavras, mas foram encontradas ${mnemonic.length}.`
    );
  }

  // Persiste a nova frase antes de qualquer acesso à rede.
  if (isNewWallet) {
    await saveMnemonicToEnv(mnemonic);

    process.env.LIBRARY_WALLET_MNEMONIC = mnemonic.join(' ');

    console.log('\nNova frase mnemônica salva automaticamente no .env.');
    console.log('Faça uma cópia de segurança offline das 24 palavras.');
    console.log('A frase não será exibida neste terminal.');
  }

  // Verifica a configuração do Blockfrost antes de carregar o provedor.
  const projectId = process.env.BLOCKFROST_PROJECT_ID?.trim();

  if (
    !projectId ||
    projectId === 'COLOQUE_SUA_CHAVE_PREPROD'
  ) {
    throw new Error(
      'A carteira foi salva no .env, mas BLOCKFROST_PROJECT_ID ainda não foi configurado. Preencha sua chave Preprod no .env e execute novamente.'
    );
  }

  // O provedor só é importado depois que o .env está pronto.
  const { blockchainProvider } = await import('./provider.js');

  const wallet = new MeshWallet({
    networkId: 0,
    fetcher: blockchainProvider,
    submitter: blockchainProvider,
    key: {
      type: 'mnemonic',
      words: mnemonic
    }
  });

  await wallet.init();

  const address = await wallet.getChangeAddress();

  console.log('\nCarteira da biblioteca inicializada!');
  console.log('Endereço:', address);

  if (!isNewWallet) {
    console.log('Carteira existente recuperada a partir do .env.');
  }
}

main().catch((error) => {
  console.error(
    '\nErro ao inicializar a carteira da biblioteca:',
    error.message
  );

  process.exitCode = 1;
});

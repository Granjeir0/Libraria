import 'dotenv/config';

import {
  generateMnemonic,
  MeshWallet
} from '@meshsdk/core';
import { parse } from 'dotenv';
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { blockchainProvider } from './provider.js';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const envPath = resolve(projectRoot, '.env');

// Persiste a frase somente quando ainda não existe uma carteira configurada.
// Nunca substitui uma frase já salva no arquivo .env.
async function saveMnemonicToEnv(mnemonicWords) {
  let envContent = '';

  try {
    envContent = await readFile(envPath, 'utf8');
  } catch (error) {
    if (error.code !== 'ENOENT') {
      throw error;
    }
  }

  const mnemonicDeclarations = envContent
    .split(/\r?\n/)
    .filter((line) => /^\s*(?:export\s+)?LIBRARY_WALLET_MNEMONIC\s*=/.test(line))
    .map((line) => parse(line).LIBRARY_WALLET_MNEMONIC?.trim());

  if (mnemonicDeclarations.some(Boolean)) {
    throw new Error(
      'O .env já contém LIBRARY_WALLET_MNEMONIC. Por segurança, a frase existente não será sobrescrita.'
    );
  }

  const eol = envContent.includes('\r\n') ? '\r\n' : '\n';
  const lines = envContent.split(/\r?\n/);
  const updatedLines = [];
  let variableInserted = false;

  for (const line of lines) {
    if (/^\s*(?:export\s+)?LIBRARY_WALLET_MNEMONIC\s*=/.test(line)) {
      if (!variableInserted) {
        updatedLines.push(
          `LIBRARY_WALLET_MNEMONIC="${mnemonicWords.join(' ')}"`
        );
        variableInserted = true;
      }
      // Remove possíveis declarações duplicadas da mesma variável.
      continue;
    }

    updatedLines.push(line);
  }

  if (!variableInserted) {
    while (updatedLines.length > 0 && updatedLines.at(-1) === '') {
      updatedLines.pop();
    }

    if (updatedLines.length > 0) {
      updatedLines.push('');
    }

    updatedLines.push(
      `LIBRARY_WALLET_MNEMONIC="${mnemonicWords.join(' ')}"`
    );
  }

  const updatedContent = `${updatedLines.join(eol).replace(/(?:\r?\n)*$/, '')}${eol}`;

  await writeFile(envPath, updatedContent, {
    encoding: 'utf8',
    mode: 0o600
  });
}

async function main() {
  const savedMnemonic = process.env.LIBRARY_WALLET_MNEMONIC?.trim() || '';
  const isNewWallet = savedMnemonic.length === 0;

  // Gera uma frase nova ou recupera a frase já configurada.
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

  // Salva a nova frase antes de inicializar a carteira, para evitar perdê-la
  // caso ocorra uma falha durante a inicialização ou uma consulta à rede.
  if (isNewWallet) {
    await saveMnemonicToEnv(mnemonic);
    process.env.LIBRARY_WALLET_MNEMONIC = mnemonic.join(' ');
    console.log('\nNova frase mnemônica salva automaticamente no .env.');
    console.log('Faça também uma cópia de segurança offline das 24 palavras.');
    console.log('A frase não será exibida neste terminal.');
  }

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
  console.error('Erro ao inicializar a carteira da biblioteca:', error.message);
  process.exitCode = 1;
});

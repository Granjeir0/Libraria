
import { generateMnemonic, MeshWallet } from '@meshsdk/core';

import { blockchainProvider } from '../cardano/provider.js';

import {
  encryptMnemonic,
  decryptMnemonic
} from './wallet-crypto.service.js';

import {
  saveStudentWallet,
  readStudentWallet,
  deleteStudentWallet
} from '../storage/wallets.storage.js';

import {
  readStudents,
  writeStudents
} from '../storage/students.storage.js';

import {
    getStudentTestWallet
} from '../cardano/library-wallet.js';

// Cria uma carteira exclusiva para um estudante.
export async function createStudentWallet(studentId) {
  const students = await readStudents();

  const index = students.findIndex(
    (student) => student.id === studentId
  );

  if (index === -1) {
    const error = new Error('Estudante não encontrado.');
    error.statusCode = 404;
    throw error;
  }

  const student = students[index];

  if (student.status !== 'active') {
    const error = new Error('Estudante não está ativo.');
    error.statusCode = 409;
    throw error;
  }

  if (student.wallet?.configured) {
    const error = new Error(
      'Este estudante já possui uma carteira configurada.'
    );

    error.statusCode = 409;
    throw error;
  }

  // Evita substituir uma carteira eventualmente já armazenada.
  const existingWallet = await readStudentWallet(studentId);

  if (existingWallet) {
    const error = new Error(
      'Já existe um arquivo de carteira para este estudante.'
    );

    error.statusCode = 409;
    throw error;
  }

  // Gera uma frase mnemônica exclusiva.
  const generated = generateMnemonic(256);

  const words = Array.isArray(generated)
    ? generated
    : generated.trim().split(/\s+/);

  if (words.length !== 24) {
    throw new Error('Não foi possível gerar 24 palavras.');
  }

  // Inicializa a carteira na Cardano Preprod.
  const wallet = new MeshWallet({
    networkId: 0,
    fetcher: blockchainProvider,
    submitter: blockchainProvider,
    key: {
      type: 'mnemonic',
      words
    }
  });

  await wallet.init();

  const address = await wallet.getChangeAddress();

  // Criptografa a frase antes de armazená-la.
  const encryptedData = encryptMnemonic(words.join(' '));

  // Salva a carteira criptografada.
  await saveStudentWallet(studentId, encryptedData);

  try {
    // Atualiza somente os dados públicos do estudante.
    students[index] = {
      ...student,
      wallet: {
        address,
        configured: true,
        network: 'preprod'
      },
      updatedAt: new Date().toISOString()
    };

    await writeStudents(students);

  } catch (error) {
    // Evita deixar um arquivo órfão em caso de falha.
    await deleteStudentWallet(studentId).catch(() => {});
    throw error;
  }

  return {
    studentId,
    studentName: student.name,
    address,
    network: 'preprod'
  };
}

// Recupera e inicializa a carteira de um estudante.
export async function getStudentWallet(studentId) {
    const encryptedData = await readStudentWallet(studentId);

    // Caminho normal: carteira individual criptografada.
    if (encryptedData) {
        const mnemonic = decryptMnemonic(encryptedData);
        const words = mnemonic.split(/\s+/);

        const wallet = new MeshWallet({
            networkId: 0,
            fetcher: blockchainProvider,
            submitter: blockchainProvider,
            key: {
                type: 'mnemonic',
                words
            }
        });

        await wallet.init();

        return wallet;
    }

    // Compatibilidade com estudantes associados à carteira de teste.
    const students = await readStudents();

    const student = students.find(
        (item) => item.id === studentId
    );

    if (!student) {
        throw new Error('Estudante não encontrado.');
    }

    const testWallet = await getStudentTestWallet();

    const testAddress = await testWallet.getChangeAddress();

    // Nunca utiliza a carteira de teste se os endereços forem diferentes.
    if (student.wallet?.address !== testAddress) {
        throw new Error(
            'Carteira criptografada não encontrada e endereço da carteira de teste incompatível.'
        );
    }

    console.log(
        `Carteira de teste recuperada para o estudante ${student.registrationNumber}.`
    );

    return testWallet;
}

import { randomUUID } from 'node:crypto';

import {
  readStudents,
  writeStudents
} from '../storage/students.storage.js';

// Lista todos os estudantes.
export async function listStudents() {
  return await readStudents();
}

// Consulta um estudante pelo ID.
export async function getStudentById(id) {
  const students = await readStudents();

  const student = students.find(
    (student) => student.id === id
  );

  if (!student) {
    const error = new Error('Estudante não encontrado.');
    error.statusCode = 404;
    throw error;
  }

  return student;
}

// Cadastra um novo estudante.
export async function createStudent(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    const error = new Error('Dados do estudante inválidos.');
    error.statusCode = 400;
    throw error;
  }

  const {
    registrationNumber,
    name,
    classroom
  } = data;

  // Valida os campos obrigatórios.
  if (
    typeof registrationNumber !== 'string' ||
    typeof name !== 'string' ||
    !registrationNumber.trim() ||
    !name.trim()
  ) {
    const error = new Error(
      'Matrícula e nome são obrigatórios.'
    );

    error.statusCode = 400;
    throw error;
  }

  const students = await readStudents();

  const normalizedRegistration =
    registrationNumber.trim().toUpperCase();

  // Impede matrículas duplicadas.
  const alreadyExists = students.some(
    (student) =>
      student.registrationNumber === normalizedRegistration
  );

  if (alreadyExists) {
    const error = new Error(
      'Já existe um estudante com essa matrícula.'
    );

    error.statusCode = 409;
    throw error;
  }

  // Valida a turma, quando informada.
  if (
    classroom !== undefined &&
    classroom !== null &&
    typeof classroom !== 'string'
  ) {
    const error = new Error('Turma inválida.');
    error.statusCode = 400;
    throw error;
  }

  const newStudent = {
    id: randomUUID(),

    registrationNumber: normalizedRegistration,
    name: name.trim(),

    classroom:
      typeof classroom === 'string'
        ? classroom.trim() || null
        : null,

    status: 'active',

    // A carteira será associada em uma etapa posterior.
    wallet: {
      address: null,
      configured: false
    },

    createdAt: new Date().toISOString()
  };

  students.push(newStudent);

  await writeStudents(students);

  return newStudent;
}


export async function assignStudentWallet(id, address) {
  if (
    typeof address !== 'string' ||
    !address.startsWith('addr_test1')
  ) {
    const error = new Error(
      'Endereço de carteira inválido para a Preprod.'
    );

    error.statusCode = 400;
    throw error;
  }

  const students = await readStudents();

  const index = students.findIndex(
    (student) => student.id === id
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

  if (student.wallet.configured) {
    const error = new Error(
      'Este estudante já possui uma carteira associada.'
    );

    error.statusCode = 409;
    throw error;
  }

  // Impede associar a mesma carteira a dois estudantes.
  const addressAlreadyUsed = students.some(
    (item) => item.wallet?.address === address
  );

  if (addressAlreadyUsed) {
    const error = new Error(
      'Esta carteira já está associada a outro estudante.'
    );

    error.statusCode = 409;
    throw error;
  }

  const updatedStudent = {
    ...student,
    wallet: {
      address,
      configured: true,
      network: 'preprod'
    },
    updatedAt: new Date().toISOString()
  };

  students[index] = updatedStudent;

  await writeStudents(students);

  return updatedStudent;
}

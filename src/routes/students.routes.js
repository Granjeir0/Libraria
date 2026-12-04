
import { Router } from 'express';

import {
  listStudents,
  getStudentById,
  createStudent,
  assignStudentWallet
} from '../services/students.service.js';

import { getStudentTestWallet } from '../cardano/library-wallet.js';

import {
  createStudentWallet
} from '../services/student-wallet.service.js';

const router = Router();

// GET /api/students
// Lista todos os estudantes.
router.get('/', async (req, res) => {
  try {
    const students = await listStudents();

    return res.status(200).json({
      status: 'success',
      count: students.length,
      students
    });

  } catch (error) {
    console.error('Erro ao consultar estudantes:', error);

    return res.status(500).json({
      status: 'error',
      message: 'Não foi possível consultar os estudantes.'
    });
  }
});

// POST /api/students
// Cadastra um estudante.
router.post('/', async (req, res) => {
  try {
    const student = await createStudent(req.body);

    return res.status(201).json({
      status: 'success',
      message: 'Estudante cadastrado com sucesso.',
      student
    });

  } catch (error) {
    console.error('Erro ao cadastrar estudante:', error);

    return res.status(error.statusCode || 500).json({
      status: 'error',
      message: error.statusCode
        ? error.message
        : 'Não foi possível cadastrar o estudante.'
    });
  }
});

// GET /api/students/:id
// Consulta um estudante específico.
router.get('/:id', async (req, res) => {
  try {
    const student = await getStudentById(req.params.id);

    return res.status(200).json({
      status: 'success',
      student
    });

  } catch (error) {
    return res.status(error.statusCode || 500).json({
      status: 'error',
      message: error.statusCode
        ? error.message
        : 'Não foi possível consultar o estudante.'
    });
  }
});


router.post('/:id/test-wallet', async (req, res) => {
  try {
    // Recupera a carteira de teste do estudante.
    const wallet = await getStudentTestWallet();

    // Obtém seu endereço público.
    const address = await wallet.getChangeAddress();

    // Associa o endereço ao cadastro.
    const student = await assignStudentWallet(
      req.params.id,
      address
    );

    return res.status(200).json({
      status: 'success',
      message: 'Carteira associada ao estudante.',
      student
    });

  } catch (error) {
    console.error('Erro ao associar carteira:', error);

    return res.status(error.statusCode || 500).json({
      status: 'error',
      message: error.statusCode
        ? error.message
        : 'Não foi possível associar a carteira.'
    });
  }
});


router.post('/:id/wallet', async (req, res) => {
  try {
    const wallet = await createStudentWallet(req.params.id);

    return res.status(201).json({
      status: 'success',
      message: 'Carteira individual criada com sucesso.',
      wallet
    });

  } catch (error) {
    console.error('Erro ao criar carteira individual:', error);

    return res.status(error.statusCode || 500).json({
      status: 'error',
      message: error.statusCode
        ? error.message
        : 'Não foi possível criar a carteira.'
    });
  }
});


export default router;

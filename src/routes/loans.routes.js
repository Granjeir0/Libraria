
import { Router } from 'express';

import {
  listLoans,
  getLoanById,
  createLoan,
  confirmLoan,
  requestLoanReturn,
  confirmLoanReturn
} from '../services/loans.service.js';

const router = Router();

// GET /api/loans
// Lista todos os empréstimos.
router.get('/', async (req, res) => {
  try {
    const loans = await listLoans();

    return res.status(200).json({
      status: 'success',
      count: loans.length,
      loans
    });

  } catch (error) {
    console.error('Erro ao consultar empréstimos:', error);

    return res.status(500).json({
      status: 'error',
      message: 'Não foi possível consultar os empréstimos.'
    });
  }
});

// GET /api/loans/:id
// Consulta um empréstimo específico.
router.get('/:id', async (req, res) => {
  try {
    const loan = await getLoanById(req.params.id);

    return res.status(200).json({
      status: 'success',
      loan
    });

  } catch (error) {
    return res.status(error.statusCode || 500).json({
      status: 'error',
      message: error.statusCode
        ? error.message
        : 'Não foi possível consultar o empréstimo.'
    });
  }
});


// POST /api/loans
// Solicita um novo empréstimo.
router.post('/', async (req, res) => {
  try {
    const loan = await createLoan(req.body);

    return res.status(202).json({
      status: 'pending',
      message: 'Transferência submetida. Aguardando confirmação.',
      loan
    });

  } catch (error) {
    console.error('Erro ao solicitar empréstimo:', error);

    return res.status(error.statusCode || 500).json({
      status: 'error',
      message: error.statusCode
        ? error.message
        : 'Não foi possível solicitar o empréstimo.'
    });
  }
});

// POST /api/loans/:id/confirm
// Confirma a transferência na blockchain.
router.post('/:id/confirm', async (req, res) => {
  try {
    const loan = await confirmLoan(req.params.id);

    return res.status(200).json({
      status: 'success',
      message: 'Empréstimo confirmado na Cardano.',
      loan
    });

  } catch (error) {
    console.error('Erro ao confirmar empréstimo:', error);

    return res.status(error.statusCode || 500).json({
      status: 'error',
      message: error.statusCode
        ? error.message
        : 'Não foi possível confirmar o empréstimo.'
    });
  }
});


// POST /api/loans/:id/return
// Solicita a devolução de um exemplar.
router.post('/:id/return', async (req, res) => {
  try {
    const loan = await requestLoanReturn(req.params.id);

    return res.status(202).json({
      status: 'return_pending',
      message: 'Devolução submetida. Aguardando confirmação.',
      loan
    });

  } catch (error) {
    console.error('Erro ao solicitar devolução:', error);

    return res.status(error.statusCode || 500).json({
      status: 'error',
      message: error.statusCode
        ? error.message
        : 'Não foi possível solicitar a devolução.'
    });
  }
});

// POST /api/loans/:id/confirm-return
// Confirma a devolução na blockchain.
router.post('/:id/confirm-return', async (req, res) => {
  try {
    const loan = await confirmLoanReturn(req.params.id);

    return res.status(200).json({
      status: 'success',
      message: 'Devolução confirmada na Cardano.',
      loan
    });

  } catch (error) {
    console.error('Erro ao confirmar devolução:', error);

    return res.status(error.statusCode || 500).json({
      status: 'error',
      message: error.statusCode
        ? error.message
        : 'Não foi possível confirmar a devolução.'
    });
  }
});

export default router;

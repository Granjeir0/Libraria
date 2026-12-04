import { Router } from 'express';

import {
  listBooks,
  createBook,
  getBookById,
  updateBook,
  archiveBook
} from '../services/books.service.js';

import { mintBook } from '../cardano/mint-book.js';

import {
    verifyBookMint
} from '../cardano/verify-book-mint.js';

const router = Router();

// GET /api/books
// Lista todos os exemplares cadastrados.
router.get('/', async (req, res) => {
  try {
    const books = await listBooks();

    return res.status(200).json({
      status: 'success',
      count: books.length,
      books
    });

  } catch (error) {
    console.error('Erro ao consultar livros:', error);

    return res.status(500).json({
      status: 'error',
      message: 'Não foi possível consultar os livros.'
    });
  }
});


router.get('/:id', async (req, res) => {
  try {
    const book = await getBookById(req.params.id);

    return res.status(200).json({
      status: 'success',
      book
    });

  } catch (error) {
    return res.status(error.statusCode || 500).json({
      status: 'error',
      message: error.statusCode
        ? error.message
        : 'Não foi possível consultar o exemplar.'
    });
  }
});


// POST /api/books
// Cadastra um novo exemplar.
router.post('/', async (req, res) => {
  try {
    const book = await createBook(req.body);

    return res.status(201).json({
      status: 'success',
      message: 'Exemplar cadastrado com sucesso.',
      book
    });

  } catch (error) {
    console.error('Erro ao cadastrar livro:', error);

    return res.status(error.statusCode || 500).json({
      status: 'error',
      message: error.statusCode
        ? error.message
        : 'Não foi possível cadastrar o exemplar.'
    });
  }
});


router.put('/:id', async (req, res) => {
  try {
    const book = await updateBook(req.params.id, req.body);

    return res.status(200).json({
      status: 'success',
      message: 'Exemplar atualizado com sucesso.',
      book
    });

  } catch (error) {
    console.error('Erro ao atualizar exemplar:', error);

    return res.status(error.statusCode || 500).json({
      status: 'error',
      message: error.statusCode
        ? error.message
        : 'Não foi possível atualizar o exemplar.'
    });
  }
});


router.delete('/:id', async (req, res) => {
  try {
    const book = await archiveBook(req.params.id);

    return res.status(200).json({
      status: 'success',
      message: 'Exemplar desativado com sucesso.',
      book
    });

  } catch (error) {
    console.error('Erro ao desativar exemplar:', error);

    return res.status(error.statusCode || 500).json({
      status: 'error',
      message: error.statusCode
        ? error.message
        : 'Não foi possível desativar o exemplar.'
    });
  }
});

// POST /api/books/:id/mint
// Solicita a mintagem de um exemplar.
router.post('/:id/mint', async (req, res) => {
    try {
        const result = await mintBook(req.params.id);

        return res.status(202).json({
            status: 'submitted',
            message: 'Mintagem submetida. Aguardando confirmação na Cardano.',
            book: result.book,
            policyId: result.policyId,
            assetName: result.assetName,
            assetUnit: result.assetUnit,
            txHash: result.txHash
        });

    } catch (error) {
        console.error('Erro ao realizar mintagem:', error);

        return res.status(error.statusCode || 500).json({
            status: 'error',
            message: error.message || 'Não foi possível realizar a mintagem.'
        });
    }
});


// POST /api/books/:id/confirm-mint
// Verifica a mintagem na blockchain.
router.post('/:id/confirm-mint', async (req, res) => {
    try {
        const result = await verifyBookMint(req.params.id);

        return res.status(200).json({
            status: 'success',
            message: 'NFT confirmado na carteira da biblioteca.',
            book: result.book
        });

    } catch (error) {
        console.error('Erro ao confirmar mintagem:', error);

        return res.status(error.statusCode || 500).json({
            status: 'error',
            message: error.message || 'Não foi possível confirmar a mintagem.'
        });
    }
});

export default router;

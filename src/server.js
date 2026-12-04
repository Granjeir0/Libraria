
import 'dotenv/config';

import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import cardanoRoutes from './routes/cardano.routes.js';
import booksRoutes from './routes/books.routes.js';
import studentsRoutes from './routes/students.routes.js';
import loansRoutes from './routes/loans.routes.js';

const app = express();

// Localização do diretório atual.
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Caminho absoluto da pasta public.
const publicPath = path.join(__dirname, '../public');

app.use(express.json());

// Disponibiliza HTML, CSS e JavaScript para o navegador.
app.use(express.static(publicPath));

app.get('/api/health', (req, res) => {
    res.status(200).json({
        status: 'ok',
        application: 'biblioteca-cardano',
        message: 'Servidor funcionando corretamente'
    });
});

// Rotas da API.
app.use('/api/cardano', cardanoRoutes);
app.use('/api/books', booksRoutes);
app.use('/api/students', studentsRoutes);
app.use('/api/loans', loansRoutes);

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
    console.log(`Servidor executando em http://localhost:${PORT}`);
});

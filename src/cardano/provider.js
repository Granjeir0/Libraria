import 'dotenv/config';

import { BlockfrostProvider } from '@meshsdk/core';

// Recupera a chave do Blockfrost
const projectId = process.env.BLOCKFROST_PROJECT_ID;

// Verifica se existe uma chave configurada
if (!projectId) {
    throw new Error(
        'BLOCKFROST_PROJECT_ID não foi configurado no arquivo .env'
    );
}

// Inicializa o provedor da Cardano
export const blockchainProvider = new BlockfrostProvider(projectId);
import { blockchainProvider } from './provider.js';
import { getLibraryWallet } from './library-wallet.js';

import {
    readBooks,
    writeBooks
} from '../storage/books.storage.js';

// Verifica a mintagem de um exemplar específico.
export async function verifyBookMint(bookId) {

    // 1. Localiza o exemplar.
    const books = await readBooks();

    const index = books.findIndex(
        (book) => book.id === bookId
    );

    if (index === -1) {
        const error = new Error('Exemplar não encontrado.');
        error.statusCode = 404;
        throw error;
    }

    const book = books[index];

    // 2. Verifica se existem dados da mintagem.
    if (!book.nft?.txHash || !book.nft?.assetUnit) {
        const error = new Error(
            'Dados da mintagem não encontrados.'
        );

        error.statusCode = 409;
        throw error;
    }

    // 3. Evita confirmar novamente um NFT já confirmado.
    if (book.nft.status === 'confirmed') {
        return {
            confirmed: true,
            book
        };
    }

    if (book.nft.status !== 'submitted') {
        const error = new Error(
            'Não existe uma mintagem aguardando confirmação.'
        );

        error.statusCode = 409;
        throw error;
    }

    console.log('Consultando transação na Cardano...');
    console.log('Transaction Hash:', book.nft.txHash);

    // 4. Consulta a transação na blockchain.
    try {
        await blockchainProvider.fetchTxInfo(
            book.nft.txHash
        );
    } catch (error) {
        const verificationError = new Error(
            'Transação ainda não localizada na Cardano. ' +
            'Tente novamente mais tarde. Não envie outra mintagem.'
        );

        verificationError.statusCode = 409;
        throw verificationError;
    }

    // 5. Recupera o endereço da biblioteca.
    const wallet = await getLibraryWallet();

    const libraryAddress = await wallet.getChangeAddress();

    // 6. Consulta os proprietários atuais do NFT.
    const holders = await blockchainProvider.fetchAssetAddresses(
        book.nft.assetUnit
    );

    // Localiza o NFT na carteira da biblioteca.
    const libraryHolding = holders.find(
        (holder) => holder.address === libraryAddress
    );

    // Soma a quantidade total existente.
    const totalQuantity = holders.reduce(
        (total, holder) => total + BigInt(holder.quantity),
        0n
    );

    // 7. Confirma que existe exatamente uma unidade.
    if (
        BigInt(libraryHolding?.quantity ?? '0') !== 1n ||
        totalQuantity !== 1n
    ) {
        const error = new Error(
            'A transação foi encontrada, mas o NFT ainda não ' +
            'foi confirmado na carteira da biblioteca.'
        );

        error.statusCode = 409;
        throw error;
    }

    // 8. Atualiza o catálogo.
    const updatedBook = {
        ...book,

        nft: {
            ...book.nft,
            minted: true,
            status: 'confirmed',
            confirmedAt: new Date().toISOString()
        }
    };

    books[index] = updatedBook;

    await writeBooks(books);

    console.log('Mintagem confirmada!');
    console.log('Livro:', book.title);
    console.log('Patrimônio:', book.inventoryCode);

    return {
        confirmed: true,
        book: updatedBook
    };
}
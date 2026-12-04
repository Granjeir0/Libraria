import {
    MeshTxBuilder,
    stringToHex
} from '@meshsdk/core';

import { blockchainProvider } from './provider.js';
import { getLibraryWallet } from './library-wallet.js';
import { getLibraryMintingPolicy } from './library-policy.js';

import {
    readBooks,
    writeBooks
} from '../storage/books.storage.js';

// Divide textos em fragmentos de até 64 bytes.
function splitMetadataString(value) {
    const chunks = [];
    let current = '';

    for (const character of value) {
        if (Buffer.byteLength(current + character, 'utf8') > 64) {
            chunks.push(current);
            current = character;
        } else {
            current += character;
        }
    }

    if (current) {
        chunks.push(current);
    }

    return chunks.length === 1 ? chunks[0] : chunks;
}

// Identifica o tipo de imagem pela extensão.
function getMediaType(imageUri) {
    const path = imageUri.split(/[?#]/)[0].toLowerCase();

    if (path.endsWith('.jpg') || path.endsWith('.jpeg')) {
        return 'image/jpeg';
    }

    if (path.endsWith('.webp')) {
        return 'image/webp';
    }

    if (path.endsWith('.gif')) {
        return 'image/gif';
    }

    return 'image/png';
}

// Realiza a mintagem de um exemplar específico.
export async function mintBook(bookId) {

    // 1. Localiza o exemplar.
    const books = await readBooks();

    const index = books.findIndex(
        (book) => book.id === bookId
    );

    if (index === -1) {
        throw new Error('Exemplar não encontrado.');
    }

    const book = books[index];

    if (book.status !== 'available') {
        throw new Error('O exemplar não está disponível.');
    }

    if (!book.imageUri) {
        throw new Error('O exemplar não possui imagem cadastrada.');
    }

    if (
        book.nft?.minted ||
        book.nft?.status === 'submitted'
    ) {
        throw new Error(
            'Este exemplar já possui uma mintagem registrada.'
        );
    }

    // 2. Valida o nome do ativo.
    const assetName = book.inventoryCode;

    if (Buffer.byteLength(assetName, 'utf8') > 32) {
        throw new Error(
            'O nome do ativo ultrapassa 32 bytes.'
        );
    }

    const tokenNameHex = stringToHex(assetName);

    // 3. Recupera a carteira da biblioteca.
    const wallet = await getLibraryWallet();

    const libraryAddress = await wallet.getChangeAddress();
    const utxos = await wallet.getUtxos();

    if (utxos.length === 0) {
        throw new Error(
            'A carteira da biblioteca não possui UTxOs.'
        );
    }

    // 4. Recupera a política de mintagem.
    const {
        forgingScript,
        policyId
    } = await getLibraryMintingPolicy();

    const assetUnit = policyId + tokenNameHex;

    // 5. Prepara os metadados CIP-25.
    const nftMetadata = {
        name: book.title,
        image: splitMetadataString(book.imageUri),
        mediaType: getMediaType(book.imageUri),

        description: splitMetadataString(
            `Exemplar da biblioteca Libraria. ` +
            `Autor: ${book.author}. ` +
            `Patrimônio: ${book.inventoryCode}.`
        ),

        author: book.author,
        inventoryCode: book.inventoryCode
    };

    if (book.publisher) {
        nftMetadata.publisher = book.publisher;
    }

    if (book.publicationYear) {
        nftMetadata.publicationYear = book.publicationYear;
    }

    const metadata = {
        [policyId]: {
            [assetName]: nftMetadata
        }
    };

    console.log('\nPreparando mintagem...');
    console.log('Livro:', book.title);
    console.log('Patrimônio:', book.inventoryCode);
    console.log('Policy ID:', policyId);
    console.log('Asset Name:', assetName);

    // 6. Constrói a transação.
    const txBuilder = new MeshTxBuilder({
        fetcher: blockchainProvider,
        verbose: true
    });

    const unsignedTx = await txBuilder
        .mint('1', policyId, tokenNameHex)
        .mintingScript(forgingScript)
        .metadataValue(721, metadata)
        .changeAddress(libraryAddress)
        .selectUtxosFrom(utxos)
        .complete();

    console.log('\nTransação construída com sucesso!');

    // 7. Assina a transação.
    const signedTx = await wallet.signTx(unsignedTx);

    console.log('\nTransação assinada com sucesso!');

    // 8. Envia à Cardano.
    const txHash = await wallet.submitTx(signedTx);

    // 9. Atualiza o catálogo.
    const updatedBook = {
        ...book,

        nft: {
            ...(book.nft || {}),
            minted: false,
            status: 'submitted',
            policyId,
            assetName,
            assetUnit,
            txHash,
            submittedAt: new Date().toISOString()
        }
    };

    books[index] = updatedBook;

    await writeBooks(books);

    console.log('\nMintagem submetida com sucesso!');
    console.log('Transaction Hash:', txHash);

    return {
        book: updatedBook,
        policyId,
        assetName,
        assetUnit,
        txHash
    };
}
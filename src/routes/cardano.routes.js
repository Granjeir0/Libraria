
import { Router } from 'express';
import { blockchainProvider } from '../cardano/provider.js';
import { getLibraryWallet } from '../cardano/library-wallet.js';
import { getStudentTestWallet } from '../cardano/library-wallet.js';


const router = Router();

// Consulta informações do último bloco
router.get('/status', async (req, res) => {
    try {
        const latestBlock = await blockchainProvider.fetchLatestBlock();

        return res.status(200).json({
            status: 'connected',
            network: 'preprod',
            latestBlock: {
                height: latestBlock.height,
                epoch: latestBlock.epoch,
                slot: latestBlock.slot,
                hash: latestBlock.hash
            }
        });

    } catch (error) {
        console.error('Erro ao consultar Cardano:', error);

        return res.status(502).json({
            status: 'error',
            network: 'preprod',
            message: 'Não foi possível consultar a blockchain',
            details: error.message
        });
    }
});

router.get('/protocol-parameters', async (req, res) => {
  try {
    const parameters = await blockchainProvider.fetchProtocolParameters();

    return res.status(200).json({
      status: 'success',
      network: 'preprod',
      protocolParameters: {
        epoch: parameters.epoch,
        minFeeA: parameters.minFeeA,
        minFeeB: parameters.minFeeB,
        maxTxSize: parameters.maxTxSize,
        maxBlockSize: parameters.maxBlockSize,
        coinsPerUtxoSize: parameters.coinsPerUtxoSize,
        keyDeposit: parameters.keyDeposit,
        poolDeposit: parameters.poolDeposit,
        collateralPercent: parameters.collateralPercent,
        maxCollateralInputs: parameters.maxCollateralInputs
      }
    });

  } catch (error) {
    console.error('Erro ao consultar parâmetros:', error);

    return res.status(502).json({
      status: 'error',
      message: 'Não foi possível consultar os parâmetros do protocolo',
      details: error.message
    });
  }
});


router.get('/wallet', async (req, res) => {
  try {
    const wallet = await getLibraryWallet();

    // Consulta o endereço e os UTxOs da carteira.
    const address = await wallet.getChangeAddress();
    const utxos = await wallet.getUtxos();

    // Calcula o saldo somando os ativos de todos os UTxOs.
    const assetTotals = new Map();

    for (const utxo of utxos) {
      for (const asset of utxo.output.amount) {
        const current = BigInt(
          assetTotals.get(asset.unit) ?? '0'
        );

        const quantity = BigInt(asset.quantity);

        assetTotals.set(
          asset.unit,
          (current + quantity).toString()
        );
      }
    }

    const balance = Array.from(
      assetTotals,
      ([unit, quantity]) => ({ unit, quantity })
    );

    // Converte lovelace para ADA sem perder precisão.
    const lovelace = BigInt(assetTotals.get('lovelace') ?? '0');

    const adaBalance =
      `${lovelace / 1000000n}.` +
      `${(lovelace % 1000000n).toString().padStart(6, '0')}`;

    return res.status(200).json({
      status: 'success',
      network: 'preprod',
      wallet: {
        address,
        adaBalance,
        balance,
        utxoCount: utxos.length,
        utxos: utxos.map((utxo) => ({
          txHash: utxo.input.txHash,
          outputIndex: utxo.input.outputIndex,
          assets: utxo.output.amount
        }))
      }
    });

  } catch (error) {
    console.error('Erro ao consultar carteira:', error);

    return res.status(500).json({
      status: 'error',
      message: 'Não foi possível consultar a carteira.',
      details: error.message
    });
  }
});

router.get('/student-wallet', async (req, res) => {
  try {
    const wallet = await getStudentTestWallet();

    const address = await wallet.getChangeAddress();
    const utxos = await wallet.getUtxos();

    return res.status(200).json({
      status: 'success',
      network: 'preprod',
      wallet: {
        address,
        utxoCount: utxos.length,
        utxos
      }
    });

  } catch (error) {
    console.error('Erro ao consultar carteira do estudante:', error);

    return res.status(500).json({
      status: 'error',
      message: error.message
    });
  }
});

// Exportação padrão do roteador
export default router;

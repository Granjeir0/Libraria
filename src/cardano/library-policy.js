
import {
  ForgeScript,
  resolveScriptHash
} from '@meshsdk/core';

import { getLibraryWallet } from './library-wallet.js';

export async function getLibraryMintingPolicy() {
  // Recupera a carteira administrativa.
  const wallet = await getLibraryWallet();

  const libraryAddress = await wallet.getChangeAddress();

  // Cria a política que exige a assinatura da biblioteca.
  const forgingScript = ForgeScript.withOneSignature(
    libraryAddress
  );

  // Calcula o identificador único da política.
  const policyId = resolveScriptHash(forgingScript);

  return {
    libraryAddress,
    forgingScript,
    policyId
  };
}

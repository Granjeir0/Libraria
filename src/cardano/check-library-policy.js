
import { getLibraryMintingPolicy } from './library-policy.js';

async function main() {
  const {
    libraryAddress,
    policyId
  } = await getLibraryMintingPolicy();

  console.log('\nPolítica de mintagem do Libraria');
  console.log('Rede: Preprod');
  console.log('Carteira administrativa:', libraryAddress);
  console.log('Policy ID:', policyId);
}

main().catch((error) => {
  console.error('Erro ao criar política:', error);
  process.exitCode = 1;
});

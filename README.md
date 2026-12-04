# Libraria

**Disciplina:** Projetos Transversais de Redes 1  2026/2
**Trabalho:** Projeto final da disciplina  
**Nome:** Henrique Granjeiro dos Santos  
**Matrícula:** 222034118

## 1. Sobre o projeto

A **Libraria** é um sistema de gerenciamento de biblioteca escolar que utiliza a blockchain Cardano para representar os exemplares dos livros por meio de NFTs.

O sistema permite cadastrar livros e alunos, criar carteiras digitais de teste, registrar empréstimos e devoluções e acompanhar as transações realizadas na blockchain. Os NFTs são transferidos entre a carteira da biblioteca e as carteiras dos alunos.

## 2. Requisitos

- Windows 10 ou superior (testado no Windows 10 Enterprise LTSC 2021).
- Node.js 24.21.0 e npm 11.19.0.
- Git, para clonar o projeto.
- Conta no [Blockfrost](https://blockfrost.io/) e Project ID da rede **Cardano Preprod**.
- ADA de teste (tADA) na carteira da biblioteca para pagar as taxas das transações.
- Navegador de internet.

O arquivo principal do servidor é `src/server.js`. As pastas principais são `public/` (interface), `src/cardano/` (integração com a Cardano), `src/routes/` (rotas da aplicação), `src/services/` (funcionalidades), `data/` (dados locais) e `wallets/` (carteiras dos alunos).

## 3. Clonar o repositório

No PowerShell, execute:

```powershell
git clone https://github.com/Granjeir0/Libraria.git
cd Libraria
```

## 4. Instalar as dependências

Com o terminal aberto na pasta do projeto, execute:

```powershell
npm ci
```

Como o projeto foi desenvolvido em JavaScript/Node.js, ele não utiliza `requirements.txt` (arquivo comum em projetos Python). As dependências e suas versões estão registradas em `package.json` e `package-lock.json`. Entre as principais estão:

- `@meshsdk/core` 1.9.1
- `@meshsdk/wallet` 1.9.1
- `dotenv` 18.0.10
- `express` 5.3.0
- `nodemon` 3.1.14

## 5. Configurar o programa

Crie o arquivo `.env` a partir do modelo:

```powershell
Copy-Item .env.example .env
```

Abra o `.env` e informe seu Project ID do Blockfrost para Preprod. O arquivo deve seguir este modelo:

```env
PORT=3000
BLOCKFROST_PROJECT_ID=SEU_PROJECT_ID_PREPROD
LIBRARY_WALLET_MNEMONIC=
WALLET_ENCRYPTION_KEY=
NODE_ENV=development
```

As variáveis `LIBRARY_WALLET_MNEMONIC` e `WALLET_ENCRYPTION_KEY` podem ficar vazias na primeira configuração: o comando de preparação da carteira gera os valores necessários. Em instalações já existentes, mantenha os valores originais. **Não compartilhe nem publique o arquivo `.env`**, pois ele contém informações secretas das carteiras.

Depois de preencher o Project ID, prepare a carteira da biblioteca:

```powershell
npm run setup:library-wallet
```

A carteira precisa ter tADA na rede Cardano Preprod para realizar operações. Utilize apenas a rede de testes; não configure credenciais ou fundos da Mainnet.

## 6. Executar e utilizar

Inicie o servidor com:

```powershell
npm run dev
```

Quando o servidor estiver ativo, abra no navegador:

```text
http://localhost:3000
```

Na interface, é possível cadastrar livros e alunos, realizar a mintagem dos NFTs e registrar empréstimos e devoluções. Para verificar se o servidor está respondendo, acesse `http://localhost:3000/api/health`.

Para encerrar o servidor, pressione `Ctrl + C` no terminal.

---

**Observação:** os dados administrativos e as carteiras ficam armazenados localmente nas pastas `data/` e `wallets/`. Ao instalar o projeto em outro computador, esses dados não são copiados automaticamente. Faça backup seguro das informações necessárias antes de trocar de máquina.

<!-- BLOCKFROST_PROJECT_ID=preprodcV0lWM5RgkDOsYAnkshNWCIyeFvKfrHA
NODE_ENV=development
LIBRARY_WALLET_MNEMONIC=flame spoil teach slush pond key push million heavy cart amazing snow neither join yellow economy lottery repair mouse shield raven urge icon explain -->
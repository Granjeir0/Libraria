# Libraria

Sistema de gerenciamento de biblioteca escolar integrado à blockchain Cardano. Cada exemplar do acervo pode ser representado por um **NFT (Native Asset)**, permitindo registrar na blockchain a emissão e as transferências relacionadas aos empréstimos e às devoluções.

> **Status do projeto:** protótipo acadêmico funcional em Cardano Preprod. Não utilize este projeto com fundos reais ou em produção.

## Sumário

- [Sobre o projeto](#sobre-o-projeto)
- [Funcionalidades](#funcionalidades)
- [Tecnologias](#tecnologias)
- [Como funciona](#como-funciona)
- [Arquitetura](#arquitetura)
- [Pré-requisitos](#pré-requisitos)
- [Instalação e execução](#instalação-e-execução)
- [Configuração do ambiente](#configuração-do-ambiente)
- [Estrutura de diretórios](#estrutura-de-diretórios)
- [Imagens e metadados dos NFTs](#imagens-e-metadados-dos-nfts)
- [Segurança e limitações](#segurança-e-limitações)
- [Próximas melhorias](#próximas-melhorias)

## Sobre o projeto

A Libraria foi desenvolvida como projeto acadêmico para demonstrar a integração entre uma aplicação web e a blockchain Cardano. O sistema organiza livros e alunos e utiliza carteiras Cardano para representar digitalmente a posse de cada exemplar.

A proposta é que cada exemplar físico tenha um ativo digital próprio. Assim, exemplares diferentes de um mesmo título podem possuir NFTs diferentes, identificados por seus respectivos códigos patrimoniais.

A blockchain registra a movimentação do NFT. O controle bibliotecário — como cadastro, situação do exemplar, aluno responsável e prazo — é mantido pela aplicação.

## Funcionalidades

- Cadastro e consulta de livros/exemplares.
- Cadastro e consulta de alunos.
- Geração e gerenciamento de carteiras de teste para os alunos.
- Associação de imagem ao cadastro do exemplar.
- Mintagem de NFTs na Cardano Preprod, com metadados do livro.
- Verificação da confirmação da mintagem e da carteira que possui o ativo.
- Empréstimo: transferência do NFT da carteira da biblioteca para a carteira do aluno.
- Confirmação do empréstimo após consulta à blockchain.
- Devolução: transferência do NFT da carteira do aluno de volta para a carteira da biblioteca.
- Confirmação da devolução e atualização da disponibilidade do exemplar.
- Registro local do histórico e dos hashes das transações.

## Tecnologias

- **JavaScript / Node.js** — ambiente de execução do backend.
- **Express** — servidor HTTP e API REST.
- **Mesh SDK** (`@meshsdk/core` e `@meshsdk/wallet`) — integração com carteiras e transações Cardano.
- **Blockfrost** — acesso à rede Cardano Preprod.
- **HTML, CSS e JavaScript** — interface web.
- **Arquivos JSON** — persistência local do catálogo, alunos e empréstimos.
- **IPFS** — armazenamento endereçável de imagens utilizadas nos metadados dos NFTs.

## Como funciona

### Cadastro e mintagem

1. O bibliotecário cadastra o exemplar e informa seus dados bibliográficos e código patrimonial.
2. Uma imagem é associada ao exemplar por meio do campo `imageUri`.
3. A aplicação valida se o exemplar está disponível e ainda não possui NFT.
4. O backend monta a transação de mintagem e inclui os metadados do ativo.
5. A carteira da biblioteca assina e envia a transação à Cardano Preprod.
6. Após a confirmação na rede, a aplicação registra os identificadores e o hash da transação.

### Empréstimo

1. O bibliotecário seleciona um exemplar disponível e um aluno ativo com carteira configurada.
2. O backend valida a situação do exemplar, a existência de um NFT confirmado e a disponibilidade do aluno.
3. A carteira da biblioteca assina e envia a transferência do NFT para a carteira do aluno.
4. O empréstimo fica pendente até que a aplicação confirme na blockchain que o aluno recebeu o ativo.
5. Após a confirmação, o empréstimo passa a ativo e o exemplar fica marcado como emprestado.

### Devolução

1. A biblioteca registra a solicitação de devolução do empréstimo ativo.
2. O backend verifica os dados do empréstimo e utiliza a carteira do aluno para assinar a transferência do NFT de volta à biblioteca.
3. A devolução fica pendente até a confirmação na Cardano.
4. Após verificar que a carteira da biblioteca voltou a possuir o NFT, a aplicação encerra o empréstimo e marca o exemplar como disponível.

## Arquitetura

A aplicação separa a interface, as rotas HTTP, as regras de negócio, a persistência local e a integração com a Cardano.

- **Frontend:** apresenta o acervo, alunos e operações de empréstimo/devolução.
- **Rotas:** recebem as requisições HTTP e chamam os serviços correspondentes.
- **Serviços:** implementam as regras de negócio de livros, alunos, carteiras e empréstimos.
- **Serviços Cardano:** conectam ao provedor, constroem, assinam e submetem transações e verificam ativos.
- **Armazenamento local:** mantém os dados administrativos em arquivos JSON.

## Pré-requisitos

- Windows, Linux ou macOS.
- Node.js e npm instalados. O projeto foi desenvolvido e testado com Node.js 24 e npm 11.
- Uma conta no [Blockfrost](https://blockfrost.io/) e um Project ID para a rede **Cardano Preprod**.
- Saldo de tADA na carteira da biblioteca para taxas de transação e valores mínimos necessários nas saídas que carregam ativos.
- Carteiras de teste de alunos configuradas na aplicação. Para a devolução, a carteira do aluno também precisa ter os fundos necessários para a transação, conforme a implementação.

## Instalação e execução

### 1. Clonar o repositório

```bash
git clone https://github.com/Granjeir0/Libraria.git
cd Libraria
```

### 2. Instalar as dependências

```bash
npm install
```

### 3. Criar o arquivo de ambiente

No PowerShell do Windows:

```powershell
Copy-Item .env.example .env
```

Em Linux ou macOS:

```bash
cp .env.example .env
```

### 4. Configurar o `.env`

Abra o arquivo `.env` e preencha o Project ID do Blockfrost para Cardano Preprod:

```env
PORT=3000
BLOCKFROST_PROJECT_ID=SEU_PROJECT_ID_PREPROD
LIBRARY_WALLET_MNEMONIC=
NODE_ENV=development
```

Use o Project ID correspondente à rede **Preprod**. A variável `LIBRARY_WALLET_MNEMONIC` será preenchida no procedimento de inicialização da carteira, descrito abaixo. Não compartilhe o conteúdo do `.env` e não o envie ao Git.

### 5. Inicializar ou recuperar a carteira da biblioteca

Depois de configurar o `BLOCKFROST_PROJECT_ID`, execute:

```bash
npm run setup:library-wallet
```

O comando verifica a variável `LIBRARY_WALLET_MNEMONIC`:

- **Instalação nova:** se a variável estiver vazia, o script gera uma nova frase mnemônica de 24 palavras e exibe a frase no terminal. Copie-a para um local seguro e, em seguida, cole-a no campo `LIBRARY_WALLET_MNEMONIC` do arquivo `.env`. Execute o comando novamente para conferir que a carteira recuperada apresenta o mesmo endereço.
- **Recuperação de uma instalação existente:** se a variável já contiver as 24 palavras da carteira original, o script recupera essa carteira e exibe seu endereço. Não deixe a variável vazia ao restaurar uma instalação que já possui NFTs: isso geraria uma carteira diferente, que não controla os ativos existentes.

**A frase mnemônica é a chave de acesso à carteira.** Não a compartilhe, não a coloque no README ou no `.env.example`, não a envie ao GitHub e não a cole em conversas ou capturas de tela. Mantenha uma cópia de segurança protegida. A equipe deve conseguir recuperar a carteira a partir dessa cópia, mesmo que o computador seja perdido.

Depois de inicializar a carteira, solicite tADA na rede Preprod para o endereço exibido, para cobrir taxas e valores mínimos exigidos nas transações. Utilize apenas a rede de testes.

### 6. Iniciar a aplicação

Modo de desenvolvimento, com reinicialização automática:

```bash
npm run dev
```

Execução normal:

```bash
npm start
```

Com o servidor iniciado, abra no navegador o endereço local informado pelo servidor. Na configuração padrão, normalmente será `http://localhost:3000`.

## Configuração do ambiente

O arquivo `.env.example` serve apenas como modelo. As variáveis locais ficam no arquivo `.env`, que é ignorado pelo Git.

| Variável | Finalidade | Exemplo |
|---|---|---|
| `PORT` | Porta HTTP do servidor | `3000` |
| `BLOCKFROST_PROJECT_ID` | Credencial do projeto Blockfrost para Preprod | `SEU_PROJECT_ID_PREPROD` |
| `NODE_ENV` | Ambiente de execução | `development` |

As carteiras e os dados gerados localmente são armazenados nas pastas `wallets/` e `data/`. Essas pastas são ignoradas pelo Git para evitar a publicação de dados e material sensível.

## Estrutura de diretórios

```text
Libraria/
├── data/                       # Dados locais em JSON (não versionados)
├── public/
│   ├── css/
│   │   └── style.css            # Estilos da interface
│   ├── js/
│   │   └── app.js               # Lógica da interface
│   └── index.html               # Página principal
├── src/
│   ├── cardano/                 # Integração, carteiras e transações Cardano
│   ├── routes/                  # Rotas da API
│   ├── services/                # Regras de negócio
│   ├── storage/                 # Leitura e gravação dos arquivos locais
│   └── server.js                # Inicialização do servidor Express
├── wallets/                     # Arquivos locais de carteiras (não versionados)
├── .env.example                 # Modelo de configuração
├── .gitignore
├── package-lock.json
└── package.json
```

## Imagens e metadados dos NFTs

As imagens dos exemplares precisam estar acessíveis por um endereço que possa ser resolvido por quem consultar o NFT. No protótipo, imagens podem ser armazenadas no IPFS e referenciadas nos metadados por um endereço `ipfs://...`.

Os metadados de mintagem seguem o padrão CIP-25 utilizado pelo projeto e podem incluir informações como:

- `name`: título do exemplar.
- `image`: endereço da imagem no IPFS.
- `mediaType`: tipo MIME da imagem, por exemplo `image/png` ou `image/jpeg`.
- `description`: descrição do exemplar.
- `author`: autor da obra.
- `inventoryCode`: código patrimonial do exemplar.
- `publicationYear` e `publisher`, quando informados no cadastro.

Antes de publicar uma imagem, verifique se você tem direito de utilizá-la. Imagens e metadados publicados na blockchain são acessíveis publicamente.

## Segurança e limitações

- **Use somente Cardano Preprod.** O projeto é um protótipo acadêmico; não foi preparado para operar com fundos reais ou em Mainnet.
- **Proteja as credenciais.** Nunca publique `.env`, Project IDs privados, frases-semente, chaves privadas ou arquivos de carteira.
- **Não versionar dados locais.** Os arquivos dentro de `data/` e `wallets/` são ignorados pelo `.gitignore`.
- **Carteiras sob custódia da aplicação.** No modelo atual, o backend administra as carteiras de teste e pode assinar operações em nome delas. Isso simplifica a demonstração, mas exige proteção adequada das chaves.
- **Persistência em JSON.** Os dados administrativos são mantidos em arquivos locais, sem os recursos de concorrência, integridade e recuperação de um banco de dados.
- **O NFT representa o registro digital.** A transferência do NFT não substitui a conferência física do livro pela biblioteca.


Projeto acadêmico desenvolvido para fins de estudo e demonstração da integração entre aplicações JavaScript e a blockchain Cardano.

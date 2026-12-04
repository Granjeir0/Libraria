
// Elemento responsável por exibir o estado da API.
const apiStatus = document.querySelector('#api-status');

// Consulta a disponibilidade do backend.
async function checkApiConnection() {
    try {
        const response = await fetch('/api/health');

        if (!response.ok) {
            throw new Error('Servidor respondeu com erro.');
        }

        const data = await response.json();

        apiStatus.textContent =
            `Servidor conectado: ${data.message}`;

        apiStatus.classList.remove('api-offline');
        apiStatus.classList.add('api-online');

        console.log('Conexão com a API estabelecida:', data);

    } catch (error) {
        apiStatus.textContent =
            'Não foi possível conectar ao servidor.';

        apiStatus.classList.remove('api-online');
        apiStatus.classList.add('api-offline');

        console.error('Erro de conexão:', error);
    }
}

// Executa a verificação ao carregar a página.
checkApiConnection();


// Converte caracteres especiais para evitar inserir HTML indevido.
function escapeHTML(value) {
    return String(value ?? '').replace(/[&<>"']/g, (character) => {
        const entities = {
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;'
        };

        return entities[character];
    });
}

// Traduz os estados dos exemplares.
function translateBookStatus(status) {
    const statuses = {
        available: 'Disponível',
        loaned: 'Emprestado',
        loan_pending: 'Empréstimo pendente',
        inactive: 'Inativo'
    };

    return statuses[status] || status || 'Não informado';
}

// Consulta e apresenta os livros cadastrados.
async function loadBooks() {
    const booksList = document.querySelector('#books-list');
    const booksCount = document.querySelector('#books-count');

    try {
        const response = await fetch('/api/books');

        if (!response.ok) {
            throw new Error('Falha ao consultar o acervo.');
        }

        const data = await response.json();

        if (!Array.isArray(data.books)) {
            throw new Error('Formato de resposta inválido.');
        }

        const books = data.books;

        // Atualiza a quantidade de exemplares.
        booksCount.textContent =
            `${books.length} exemplar(es) cadastrado(s)`;

        // Trata o acervo vazio.
        if (books.length === 0) {
            booksList.innerHTML = `
                <tr>
                    <td colspan="5">Nenhum exemplar cadastrado.</td>
                </tr>
            `;

            return;
        }

        // Gera uma linha para cada exemplar.
        booksList.innerHTML = books.map((book) => {
            const status = translateBookStatus(book.status);

            const nftStatus = book.nft?.status === 'submitted'
                ? 'Aguardando confirmação'
                : book.nft?.minted
                    ? 'Criado'
                    : 'Não criado';

            let actionType = '';
            let actionLabel = '';

            if (book.nft?.status === 'submitted') {
                actionType = 'confirm-mint';
                actionLabel = 'Confirmar NFT';

            } else if (book.nft?.minted === true) {
                actionType = '';

            } else if (book.status === 'available' && book.imageUri) {
                actionType = 'mint';
                actionLabel = 'Criar NFT';
            }

            const actionButton = actionType
                ? `<button
                        type="button"
                        class="book-action-button"
                        data-book-action="${actionType}"
                        data-book-id="${escapeHTML(book.id)}">
                        ${actionLabel}
                </button>`
                : book.status === 'available' && !book.imageUri && !book.nft?.minted
                    ? 'Cadastre uma imagem'
        : '—';

            return `
                <tr>
                    <td>${escapeHTML(book.inventoryCode)}</td>
                    <td>${escapeHTML(book.title)}</td>
                    <td>${escapeHTML(book.author)}</td>
                    <td>${escapeHTML(status)}</td>
                    <td>${nftStatus}</td>
                    <td>${actionButton}</td>
                </tr>
            `;
        }).join('');

        console.log('Acervo carregado:', books);

    } catch (error) {
        console.error('Erro ao carregar acervo:', error);

        booksCount.textContent = 'Erro ao consultar o acervo.';

        booksList.innerHTML = `
            <tr>
                <td colspan="5">
                    Não foi possível carregar os exemplares.
                </td>
            </tr>
        `;
    }
}

// Carrega o acervo ao iniciar a página.
loadBooks();

function translateStudentStatus(status) {
    const statuses = {
        active: 'Ativo',
        inactive: 'Inativo'
    };

    return statuses[status] || status || 'Não informado';
}

async function loadStudents() {
    const studentsList = document.querySelector('#students-list');
    const studentsCount = document.querySelector('#students-count');

    try {
        const response = await fetch('/api/students');

        if (!response.ok) {
            throw new Error('Falha ao consultar os alunos.');
        }

        const data = await response.json();

        if (!Array.isArray(data.students)) {
            throw new Error('Formato de resposta inválido.');
        }

        const students = data.students;

        studentsCount.textContent =
            `${students.length} aluno(s) cadastrado(s)`;

        if (students.length === 0) {
            studentsList.innerHTML = `
                <tr>
                    <td colspan="5">Nenhum aluno cadastrado.</td>
                </tr>
            `;
            return;
        }

        studentsList.innerHTML = students.map((student) => {
            const status = translateStudentStatus(student.status);

            const walletConfigured = student.wallet?.configured === true;

            const walletStatus = walletConfigured
                ? 'Configurada'
                : 'Não configurada';

            const actionButton = walletConfigured
                ? '—'
                : `<button
                        type="button"
                        class="student-wallet-button"
                        data-student-action="create-wallet"
                        data-student-id="${escapeHTML(student.id)}">
                        Criar carteira
                </button>`;

            return `
                <tr>
                    <td>${escapeHTML(student.registrationNumber)}</td>
                    <td>${escapeHTML(student.name)}</td>
                    <td>${escapeHTML(student.classroom)}</td>
                    <td>${escapeHTML(status)}</td>
                    <td>${escapeHTML(walletStatus)}</td>
                    <td>${actionButton}</td>
                </tr>
            `;
                    }).join('');
        console.log('Alunos carregados:', students);

    } catch (error) {
        console.error('Erro ao carregar alunos:', error);

        studentsCount.textContent = 'Erro ao consultar alunos.';

        studentsList.innerHTML = `
            <tr>
                <td colspan="5">
                    Não foi possível carregar os alunos.
                </td>
            </tr>
        `;
    }
}

loadStudents();

function translateLoanStatus(status) {
    const statuses = {
        pending: 'Pendente',
        active: 'Em andamento',
        return_pending: 'Devolução pendente',
        returned: 'Devolvido'
    };

    return statuses[status] || status || 'Não informado';
}

function formatLoanDate(date) {
    if (!date) {
        return '—';
    }

    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) {
        return 'Data inválida';
    }

    return parsedDate.toLocaleDateString('pt-BR');
}

async function loadLoans() {
    const loansList = document.querySelector('#loans-list');
    const loansCount = document.querySelector('#loans-count');

    try {
        // Consultamos as três APIs simultaneamente.
        const [loansResponse, booksResponse, studentsResponse] =
            await Promise.all([
                fetch('/api/loans'),
                fetch('/api/books'),
                fetch('/api/students')
            ]);

        if (!loansResponse.ok ||
            !booksResponse.ok ||
            !studentsResponse.ok) {
            throw new Error('Falha ao consultar os dados.');
        }

        const loansData = await loansResponse.json();
        const booksData = await booksResponse.json();
        const studentsData = await studentsResponse.json();

        if (!Array.isArray(loansData.loans) ||
            !Array.isArray(booksData.books) ||
            !Array.isArray(studentsData.students)) {
            throw new Error('Formato de resposta inválido.');
        }

        const loans = loansData.loans;
        const books = booksData.books;
        const students = studentsData.students;

        // Criamos mapas para localizar livros e alunos pelos seus IDs.
        const booksMap = new Map(
            books.map(book => [book.id, book])
        );

        const studentsMap = new Map(
            students.map(student => [student.id, student])
        );

        loansCount.textContent =
            `${loans.length} empréstimo(s) registrado(s)`;

        if (loans.length === 0) {
            loansList.innerHTML = `
                <tr>
                    <td colspan="6">Nenhum empréstimo registrado.</td>
                </tr>
            `;
            return;
        }

        loansList.innerHTML = loans.map(loan => {
            const book = booksMap.get(loan.bookId);
            const student = studentsMap.get(loan.studentId);

            const bookTitle = book
                ? book.title
                : 'Livro não encontrado';

            const studentName = student
                ? student.name
                : 'Aluno não encontrado';

            const status = translateLoanStatus(loan.status);

            let actionType = '';
            let actionLabel = '';

            if (loan.status === 'pending') {
                actionType = 'confirm';
                actionLabel = 'Confirmar empréstimo';

            } else if (loan.status === 'active') {
                actionType = 'return';
                actionLabel = 'Solicitar devolução';

            } else if (loan.status === 'return_pending') {
                actionType = 'confirm-return';
                actionLabel = 'Confirmar devolução';
            }

            const actionButton = actionType
                ? `<button
                        type="button"
                        class="loan-action-button"
                        data-loan-action="${actionType}"
                        data-loan-id="${escapeHTML(loan.id)}">
                        ${actionLabel}
                </button>`
                : '—';

            return `
                <tr>
                    <td>${escapeHTML(bookTitle)}</td>
                    <td>${escapeHTML(studentName)}</td>
                    <td>${formatLoanDate(loan.loanDate)}</td>
                    <td>${formatLoanDate(loan.dueDate)}</td>
                    <td>${formatLoanDate(loan.returnedAt)}</td>
                    <td>${escapeHTML(status)}</td>
                    <td>${actionButton}</td>
                </tr>
            `;
        }).join('');

        console.log('Empréstimos carregados:', loans);

    } catch (error) {
        console.error('Erro ao carregar empréstimos:', error);

        loansCount.textContent = 'Erro ao consultar empréstimos.';

        loansList.innerHTML = `
            <tr>
                <td colspan="6">
                    Não foi possível carregar os empréstimos.
                </td>
            </tr>
        `;
    }
}

loadLoans();

async function loadLoanFormOptions() {
    const bookSelect = document.querySelector('#loan-book');
    const studentSelect = document.querySelector('#loan-student');
    const message = document.querySelector('#loan-form-message');

    try {
        const [booksResponse, studentsResponse] = await Promise.all([
            fetch('/api/books'),
            fetch('/api/students')
        ]);

        if (!booksResponse.ok || !studentsResponse.ok) {
            throw new Error('Falha ao consultar livros ou alunos.');
        }

        const booksData = await booksResponse.json();
        const studentsData = await studentsResponse.json();

        const availableBooks = booksData.books.filter(book =>
            book.status === 'available' &&
            book.nft?.minted === true &&
            book.nft?.status === 'confirmed' &&
            book.nft?.assetUnit
        );

        const eligibleStudents = studentsData.students.filter(student =>
            student.status === 'active' &&
            student.wallet?.configured === true
        );

        bookSelect.innerHTML = `
            <option value="">Selecione um livro</option>
            ${availableBooks.map(book => `
                <option value="${escapeHTML(book.id)}">
                    ${escapeHTML(book.inventoryCode)} — ${escapeHTML(book.title)}
                </option>
            `).join('')}
        `;

        studentSelect.innerHTML = `
            <option value="">Selecione um aluno</option>
            ${eligibleStudents.map(student => `
                <option value="${escapeHTML(student.id)}">
                    ${escapeHTML(student.registrationNumber)} — ${escapeHTML(student.name)}
                </option>
            `).join('')}
        `;

        if (availableBooks.length === 0) {
            message.textContent = 'Não há exemplares disponíveis com NFT confirmado.';
        } else if (eligibleStudents.length === 0) {
            message.textContent = 'Não há alunos ativos com carteira configurada.';
        } else {
            message.textContent = '';
        }

        console.log('Opções do formulário carregadas.');

    } catch (error) {
        console.error('Erro ao carregar opções do empréstimo:', error);
        message.textContent = 'Não foi possível carregar livros e alunos.';
    }
}

loadLoanFormOptions();

const loanForm = document.querySelector('#loan-form');

loanForm.addEventListener('submit', async (event) => {
    event.preventDefault();

    const bookId = document.querySelector('#loan-book').value;
    const studentId = document.querySelector('#loan-student').value;
    const durationDays = Number(
        document.querySelector('#loan-duration').value
    );

    const message = document.querySelector('#loan-form-message');
    const submitButton = loanForm.querySelector('button[type="submit"]');

    if (!bookId || !studentId) {
        message.textContent = 'Selecione um livro e um aluno.';
        return;
    }

    if (!Number.isInteger(durationDays) ||
        durationDays < 1 ||
        durationDays > 30) {
        message.textContent = 'O prazo deve ser entre 1 e 30 dias.';
        return;
    }

    try {
        submitButton.disabled = true;
        submitButton.textContent = 'Enviando solicitação...';

        message.textContent = 'Solicitando empréstimo...';

        const response = await fetch('/api/loans', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                bookId,
                studentId,
                durationDays
            })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.message || 'Não foi possível solicitar o empréstimo.'
            );
        }

        message.textContent =
            `${data.message} ID: ${data.loan.id}`;

        console.log('Empréstimo solicitado:', data.loan);

        // Atualiza as informações apresentadas na interface.
        await loadLoans();
        await loadBooks();
        await loadLoanFormOptions();

    } catch (error) {
        console.error('Erro ao solicitar empréstimo:', error);
        message.textContent = error.message;

    } finally {
        submitButton.disabled = false;
        submitButton.textContent = 'Solicitar empréstimo';
    }
});

const loansList = document.querySelector('#loans-list');

loansList.addEventListener('click', async (event) => {

    const button = event.target.closest('[data-loan-action]');

    if (!button) {
        return;
    }

    const action = button.dataset.loanAction;
    const loanId = button.dataset.loanId;

    const message = document.querySelector('#loan-form-message');

    const originalText = button.textContent.trim();

    try {
        button.disabled = true;
        button.textContent = 'Processando...';

        message.textContent = 'Executando operação na Cardano...';

        const response = await fetch(
            `/api/loans/${encodeURIComponent(loanId)}/${action}`,
            {
                method: 'POST'
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.message || 'Não foi possível executar a operação.'
            );
        }

        message.textContent = data.message;

        console.log('Operação do empréstimo concluída:', data);

        // Atualiza as informações da interface.
        await Promise.all([
            loadLoans(),
            loadBooks(),
            loadLoanFormOptions()
        ]);

    } catch (error) {
        console.error('Erro na operação do empréstimo:', error);

        message.textContent = error.message;

    } finally {
        if (button.isConnected) {
            button.disabled = false;
            button.textContent = originalText;
        }
    }
});

const bookForm = document.querySelector('#book-form');

bookForm.addEventListener('submit', async (event) => {
    event.preventDefault();

    const inventoryCode = document
        .querySelector('#book-inventory-code').value.trim();

    const title = document
        .querySelector('#book-title').value.trim();

    const author = document
        .querySelector('#book-author').value.trim();

    const isbn = document
        .querySelector('#book-isbn').value.trim();

    const publisher = document
        .querySelector('#book-publisher').value.trim();

    const yearValue = document
        .querySelector('#book-year').value.trim();

    const publicationYear = yearValue
        ? Number(yearValue)
        : null;
    const imageUri = document
        .querySelector('#book-image-uri').value.trim();

    const message = document.querySelector('#book-form-message');

    const submitButton = bookForm.querySelector(
        'button[type="submit"]'
    );

    if (!inventoryCode || !title || !author) {
        message.textContent =
            'Preencha o código patrimonial, título e autor.';
        return;
    }

    if (
        yearValue &&
        (!Number.isInteger(publicationYear) || publicationYear < 1)
    ) {
        message.textContent = 'Informe um ano de publicação válido.';
        return;
    }

    const bookData = {
        inventoryCode,
        title,
        author,
        isbn: isbn || null,
        publisher: publisher || null,
        publicationYear,
        imageUri: imageUri || null
    };

    try {
        submitButton.disabled = true;
        submitButton.textContent = 'Cadastrando...';

        message.textContent = 'Enviando cadastro...';

        const response = await fetch('/api/books', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(bookData)
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.message || 'Não foi possível cadastrar o exemplar.'
            );
        }

        message.textContent =
            data.message || 'Exemplar cadastrado com sucesso!';

        console.log('Exemplar cadastrado:', data.book);

        bookForm.reset();

        await loadBooks();
        await loadLoanFormOptions();

    } catch (error) {
        console.error('Erro ao cadastrar exemplar:', error);

        message.textContent = error.message;

    } finally {
        submitButton.disabled = false;
        submitButton.textContent = 'Cadastrar exemplar';
    }
});

const studentForm = document.querySelector('#student-form');

studentForm.addEventListener('submit', async (event) => {
    event.preventDefault();

    const registrationNumber = document
        .querySelector('#student-registration').value.trim();

    const name = document
        .querySelector('#student-name').value.trim();

    const classroom = document
        .querySelector('#student-classroom').value.trim();

    const message = document.querySelector('#student-form-message');

    const submitButton = studentForm.querySelector(
        'button[type="submit"]'
    );

    if (!registrationNumber || !name || !classroom) {
        message.textContent = 'Preencha todos os campos.';
        return;
    }

    const studentData = {
        registrationNumber,
        name,
        classroom
    };

    try {
        submitButton.disabled = true;
        submitButton.textContent = 'Cadastrando...';

        message.textContent = 'Enviando cadastro...';

        const response = await fetch('/api/students', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(studentData)
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.message || 'Não foi possível cadastrar o aluno.'
            );
        }

        message.textContent =
            data.message || 'Aluno cadastrado com sucesso!';

        console.log('Aluno cadastrado:', data.student);

        studentForm.reset();

        await loadStudents();
        await loadLoanFormOptions();

    } catch (error) {
        console.error('Erro ao cadastrar aluno:', error);

        message.textContent = error.message;

    } finally {
        submitButton.disabled = false;
        submitButton.textContent = 'Cadastrar aluno';
    }
});

const studentsTableBody = document.querySelector('#students-list');

studentsTableBody.addEventListener('click', async (event) => {

    const button = event.target.closest('[data-student-action]');

    if (!button) {
        return;
    }

    const studentId = button.dataset.studentId;

    const message = document.querySelector('#student-form-message');

    try {
        button.disabled = true;
        button.textContent = 'Criando carteira...';

        message.textContent = 'Gerando carteira individual...';

        const response = await fetch(
            `/api/students/${encodeURIComponent(studentId)}/wallet`,
            {
                method: 'POST'
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.message || 'Não foi possível criar a carteira.'
            );
        }

        message.textContent = data.message;

        console.log('Carteira individual criada:', data.wallet);

        await loadStudents();
        await loadLoanFormOptions();

    } catch (error) {
        console.error('Erro ao criar carteira:', error);

        message.textContent = error.message;

    } finally {
        if (button.isConnected) {
            button.disabled = false;
            button.textContent = 'Criar carteira';
        }
    }
});

const booksTableBody = document.querySelector('#books-list');

booksTableBody.addEventListener('click', async (event) => {

    const button = event.target.closest('[data-book-action]');

    if (!button) {
        return;
    }

    const action = button.dataset.bookAction;
    const bookId = button.dataset.bookId;

    const message = document.querySelector('#book-form-message');

    const originalText = button.textContent.trim();

    // Evita mintagens acidentais.
    if (
        action === 'mint' &&
        !window.confirm(
            'Deseja realmente criar o NFT deste exemplar na Cardano Preprod?'
        )
    ) {
        return;
    }

    try {
        button.disabled = true;
        button.textContent = 'Processando...';

        message.textContent = action === 'mint'
            ? 'Enviando mintagem para a Cardano...'
            : 'Verificando NFT na blockchain...';

        const response = await fetch(
            `/api/books/${encodeURIComponent(bookId)}/${action}`,
            {
                method: 'POST'
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.message || 'Não foi possível executar a operação.'
            );
        }

        message.textContent = data.message;

        if (data.txHash) {
            message.textContent += ` Hash: ${data.txHash}`;
        }

        console.log('Operação do NFT:', data);

        await loadBooks();
        await loadLoanFormOptions();

    } catch (error) {
        console.error('Erro na operação do NFT:', error);

        message.textContent = error.message;

    } finally {
        if (button.isConnected) {
            button.disabled = false;
            button.textContent = originalText;
        }
    }
});
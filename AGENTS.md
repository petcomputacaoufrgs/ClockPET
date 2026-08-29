# AGENTS.md — ClockPET

## Projeto

ClockPET é uma aplicação de controle de horas para equipes pequenas.

* Frontend: Next.js + React + TypeScript + Tailwind CSS
* Backend: ASP.NET Core + Identity + EF Core
* Banco: PostgreSQL
* Infra: Docker Compose + Nginx

Funcionalidades principais:

* Registro de horas por projeto
* Um único timer ativo por usuário
* Gestão de usuários e projetos por Admin
* Projetos podem ser inativados sem perder histórico
* Autenticação por cookie HttpOnly

## Estrutura

```text
ClockPET/
├── backend/
│   ├── Program.cs
│   ├── Controllers/   # API endpoints
│   ├── Models/        # Entidades
│   ├── Services/      # Regras de negócio
│   └── Data/          # DbContext e migrations
├── frontend/
│   ├── pages/         # Páginas/rotas
│   ├── components/    # Componentes reutilizáveis
│   ├── styles/        # Estilos
│   └── lib/           # Utilitários e API client
├── nginx/
└── docker-compose.yml
```

## Regras obrigatórias

### Segurança

* Nunca armazene senhas em texto puro.
* Nunca confie em IDs de usuário enviados pelo cliente; obtenha o usuário autenticado pelo `User`/claims no backend.
* Use cookies HttpOnly para autenticação.
* Autorização deve ser validada no backend; frontend não é mecanismo de segurança.
* Use RBAC (`Admin`/`User`) quando aplicável.
* Registre e compare horários em UTC.
* Nunca exponha ou versione secrets, senhas ou `.env`.

### Backend

* Siga `Controller → Service → Data`.
* Use dependency injection.
* Controllers devem permanecer finos; regras de negócio ficam nos Services.
* Proteja endpoints com `[Authorize]` e roles quando necessário.
* Valide entrada e trate erros no backend.
* Use EF Core migrations para alterações de banco.
* Use DTOs quando necessário para evitar expor entidades diretamente.
* Documente endpoints públicos com XML comments quando aplicável.

### Frontend

* Use componentes funcionais e hooks.
* Use TypeScript; evite `any`.
* Centralize comunicação com a API em `frontend/lib/`.
* Use Tailwind CSS; não adicione CSS separado sem necessidade.
* Mantenha componentes reutilizáveis e responsabilidades bem definidas.
* Middleware pode controlar acesso à UI, mas nunca substitui autorização no backend.

### Geral

* Prefira alterações pequenas e focadas.
* Não introduza dependências sem necessidade.
* Preserve comportamento existente fora do escopo da tarefa.
* Adicione/atualize testes para mudanças críticas.
* Não faça commits, push ou alterações destrutivas sem solicitação explícita.

## Banco de dados

Ao alterar o schema:

1. Atualize o modelo em `backend/Models/`.
2. Atualize o `DbContext` se necessário.
3. Crie uma migration:
   `dotnet ef migrations add <Nome>`
4. Verifique a migration e compatibilidade com dados existentes.
5. O projeto aplica migrations conforme configurado em `Program.cs`.

Não altere o banco manualmente quando a mudança puder ser representada por uma migration.

## Docker

Serviços:

* `postgres`: PostgreSQL — `5432`
* `backend`: ASP.NET Core — `5000`
* `frontend`: Next.js — `3000`
* `nginx`: reverse proxy — `80`

Volume persistente: `postgres_data`.

Comandos principais:

```bash
docker compose up --build
docker compose down
docker compose logs -f backend
```

Antes de executar comandos destrutivos, confirme se dados persistidos serão afetados.

## Ambiente

Variáveis são configuradas em `.env`, baseado em `.env.example`.

Principais variáveis:

```text
POSTGRES_PASSWORD
SEED_ADMIN_USERNAME
SEED_ADMIN_PASSWORD
ConnectionStrings__DefaultConnection
```

Nunca versione `.env` ou secrets reais.

## Desenvolvimento

Para qualquer tarefa:

1. Entenda a implementação existente antes de modificar.
2. Identifique as camadas afetadas.
3. Faça a menor alteração necessária.
4. Preserve APIs e comportamento existentes, salvo quando a tarefa exigir mudança.
5. Teste as partes afetadas.
6. Verifique segurança, validação e tratamento de erros.
7. Não altere arquivos fora do escopo sem necessidade.

Para novas funcionalidades que envolvam backend e frontend, implemente e valide o fluxo completo.

## Autenticação

Login:
`Frontend → /api/auth/login → Identity → cookie HttpOnly`

Nas requisições autenticadas, o backend identifica o usuário pelo contexto de autenticação/claims, nunca por um `userId` fornecido pelo cliente.

Operações administrativas devem exigir a role `Admin`.

## Prioridades

Em caso de conflito, siga esta ordem:

1. Segurança
2. Correção e integridade dos dados
3. Requisitos da tarefa
4. Compatibilidade com o código existente
5. Simplicidade e manutenção
6. Performance

Não faça refatorações ou melhorias não relacionadas à tarefa sem justificativa.

## Git

* Não faça commit ou push sem solicitação explícita.
* Mantenha alterações atômicas e relacionadas à tarefa.
* Não reescreva histórico.
* Não descarte alterações existentes do usuário.

## Verificação

Após alterações relevantes, execute os testes/lint/build disponíveis no projeto. Se algum comando não puder ser executado, informe o motivo e não presuma que a alteração está validada.
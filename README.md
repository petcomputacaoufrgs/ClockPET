# ClockPET — Controle de Horas

Aplicação simples para equipes pequenas registrarem horas por projeto. O frontend é Next.js/React/Tailwind e a API é ASP.NET Core com Identity, EF Core e PostgreSQL.

## Executar com Docker

1. Copie `.env.example` para `.env` e defina senhas fortes para `POSTGRES_PASSWORD` e `SEED_ADMIN_PASSWORD`.
2. Execute `docker compose up --build`.
3. Abra `http://localhost` e entre com `SEED_ADMIN_USERNAME` / `SEED_ADMIN_PASSWORD`.

O banco é persistido no volume `postgres_data`. Na inicialização a API aplica as migrations e cria as roles `Admin` e `User`; o administrador inicial é criado somente se ainda não existir.

## Segurança e regras

- Cookies HttpOnly são usados para a sessão; não há senha armazenada em texto puro.
- A API obtém o usuário da sessão, não de IDs enviados pelo cliente.
- Somente Admin gerencia usuários, projetos e lançamentos de terceiros.
- Cada usuário pode manter somente um timer ativo. O horário é definido no backend em UTC.
- Usuários podem participar de atividades em andamento já iniciadas por outros colaboradores; quando mais de uma pessoa participa da mesma atividade, a duração é somada ao projeto geral e também ao total do usuário que a registrou.
- Projetos inativos preservam o histórico e não aceitam novos lançamentos.

## Desenvolvimento local

Configure `ConnectionStrings__DefaultConnection`, `SEED_ADMIN_USERNAME` e `SEED_ADMIN_PASSWORD`, então use `dotnet run` em `backend/` e `npm install && npm run dev` em `frontend/`. Para uso local sem Nginx, configure um proxy de desenvolvimento ou acesse a API no mesmo host.

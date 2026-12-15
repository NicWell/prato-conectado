# Backend de autenticação — Prato Conectado

API FastAPI para **login/cadastro local, autenticação Google e aprovação administrativa**, com credenciais Argon2id no PostgreSQL e JWT (HS256, 1h por padrão). ONG/empresa usa CNPJ numérico ou alfanumérico; pessoa física usa CPF. A API também gerencia o fluxo de doação até o recebimento. Envio e reenvio privados de comprovantes estão disponíveis. Quando há um comprovante, a API exige a confirmação da conferência e remove o arquivo do banco ativo ao registrar a decisão. Google já está integrado ao React e exige Client ID e origens autorizadas.

Administração: `GET /api/admin/cadastros`, `GET /api/admin/cadastros/{perfil}/{id}` e `POST /api/admin/cadastros/{perfil}/{id}/decisao`. Exigem conta ativa com papel `ADMINISTRADOR`. Aplicar 005 antes de usar o backend e criar a conta com `docker compose exec backend python -m app.criar_admin`. Veja [contrato, migration e provisionamento](../docs/painel_administrativo.md).

- `POST /api/auth/login` — recebe JSON `{ "email": "...", "senha": "..." }`, devolve token e perfil.
- `POST /api/auth/cadastro` — cria conta, credencial e perfil `PENDENTE` em transação; retorna `201` com token e usuário. Veja [campos e exemplos](../docs/cadastro_real.md).
- `GET /api/auth/me` — recebe `Authorization: Bearer <token>`; valida assinatura/expiração e consulta o usuário ativo no banco.
- `GET /api/auth/meus-dados` — consulta os dados do próprio perfil de participante e informa se existe senha local.
- `PUT /api/auth/meus-dados` — atualiza e-mail de contato, telefone e endereço usando as validações do cadastro. O e-mail de acesso e o documento cadastrado permanecem os mesmos.
- `PUT /api/auth/senha` — recebe `nova_senha` e, se já existir credencial local, `senha_atual`. A primeira senha exige uma conta Google vinculada e sessão autenticada.
- `POST /api/auth/perfil` — conclui o perfil da conta autenticada, sem senha/e-mail/responsável no payload.
- `POST /api/auth/google/desafio` e `POST /api/auth/google` — desafio OIDC e troca do ID token Google por JWT da aplicação.
- `POST /api/auth/google/vincular/desafio` e `POST /api/auth/google/vincular` — vinculação autenticada com reconfirmação da senha local.
- `GET /api/doacoes/catalogo` — categorias ativas para doadores aprovados.
- `GET /api/doacoes/termo` — termo vigente adequado ao perfil cadastrado e situação do aceite.
- `GET /api/doacoes/termo/{termo_id}/pdf` — PDF da versão indicada com o texto do perfil autenticado.
- `POST /api/doacoes/termo/aceite` — registra o aceite da versão vigente no cadastro com `termo_id` e `aceita_termo: true`.
- `POST /api/doacoes` — doador aprovado com aceite cadastral vigente publica uma oferta com um item, janela e triagem inicial.
- `GET /api/doacoes` — doador aprovado lista suas ofertas; ONG aprovada lista oportunidades válidas e suas reservas.
- `POST /api/doacoes/{id}/reserva` — ONG aprovada com aceite cadastral vigente reserva. Retorna `409` se a oferta estiver indisponível. Repetir a reserva da mesma ONG retorna sucesso enquanto a oferta estiver reservada para ela.
- `POST /api/doacoes/{id}/cancelamento` — o doador proprietário pode cancelar uma oferta disponível dentro do prazo.
- `POST /api/doacoes/{id}/retirada` — a ONG que reservou confirma retirada dentro da janela, na modalidade de retirada.
- `POST /api/doacoes/{id}/recebimento` — a ONG que reservou confirma recebimento com `temperatura`, `embalagem`, `validade` e `conservacao` iguais a `true`. Na entrega pelo doador, o recebimento ocorre dentro da janela. Na retirada, ocorre depois da retirada e antes do vencimento do alimento.
- `GET /api/voluntarios` e `POST /api/voluntarios` — ONG aprovada lista e cadastra seus próprios voluntários. O recebimento na modalidade de retirada aceita `voluntario_id` opcional de um voluntário ativo da ONG da reserva.
- `GET /api/necessidades` — lista necessidades ativas e inativas da ONG aprovada autenticada e as categorias ativas.
- `POST /api/necessidades` — cadastra uma necessidade com `categoria`, `quantidade`, `unidade` e `observacao` opcional.
- `PUT /api/necessidades/{id}` — atualiza uma necessidade ativa da própria ONG.
- `POST /api/necessidades/{id}/desativacao` — desativa uma necessidade da própria ONG e preserva seu registro.
- `GET /health` — liveness.
- `GET /health/ready` — verifica conexão com o banco.
- `/docs` — Swagger/OpenAPI.

A credencial local foi adicionada por 002; `usuarios.google_sub` é opcional e único. A migration 004 acrescenta desafios de uso único para Google. Configure `GOOGLE_CLIENT_ID` no `.env` raiz; vazio desabilita somente Google com 503. Não há Client Secret neste fluxo. Veja [contrato, configuração e testes Google](../docs/integracao_google.md). O backend nunca une contas só pela coincidência de e-mail.

## Execução

Na raiz do repositório, copie `.env.example` para `.env`, troque obrigatoriamente `JWT_SECRET_KEY` por uma chave aleatória e `POSTGRES_PASSWORD` por senha segura, e execute:

```sh
docker compose up --build -d
docker compose ps
```

Abrir: http://localhost:5173 (frontend), http://localhost:8000/docs (API).

Somente em desenvolvimento (`APP_ENV=development` e `SEED_DEMO_USERS=true`), duas contas demonstrativas são criadas no banco com a senha definida em `DEMO_PASSWORD`:
- `doador@demo.com`
- `ong@demo.com`

Essas contas têm organização demonstrativa `APROVADA`, **sem processo administrativo real**, com CNPJs fictícios. Não habilite o seed em produção.

```sh
# Bash/Git Bash (ou utilize o Swagger em /docs)
curl -X POST http://localhost:8000/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"doador@demo.com","senha":"Teste@123"}'
```

No PowerShell, use:

```powershell
$login = Invoke-RestMethod -Uri http://localhost:8000/api/auth/login -Method Post -ContentType 'application/json' -Body '{"email":"doador@demo.com","senha":"Teste@123"}'
Invoke-RestMethod -Uri http://localhost:8000/api/auth/me -Headers @{ Authorization = "Bearer $($login.access_token)" }
```

**Atenção**: A seed é idempotente; não sobrescreve senhas já cadastradas. Scripts em `/docker-entrypoint-initdb.d` só executam na **primeira criação de volume vazio**. Volumes existentes exigem as migrations pendentes até 009 antes de iniciar o backend. Veja [backup e aplicação](../database/README.md). Não remova volumes com dados.

### Testes automatizados

```sh
cd backend
python -m pip install -r requirements-dev.txt
python -m pytest -q
```

Sem configuração adicional, os testes usam SQLite em memória. Para validar o SQL real, defina `TEST_DATABASE_URL` com URL `postgresql+psycopg://...` de um **banco descartável e isolado**. Cada teste cria/remove um schema `teste_<uuid>` próprio e aplica os nove scripts. A suíte cobre cadastro, validações, duplicidade, rollback e regressão do login. Testes Google assinam tokens com chave de teste e substituem somente o download dos certificados, mantendo validação criptográfica real. Não usam Client ID real nem dependem de rede. Testes exclusivos de migration/concorrência PostgreSQL são pulados em SQLite.

Models: `app/models/entities.py`; schema de cadastro: `app/schemas/cadastro.py`; transação: `app/services/cadastro.py`; rotas: `app/api/auth.py`. Os schemas antigos de login permanecem no módulo de autenticação.

## Segurança / limitações

- Token no `sessionStorage` é uma integração inicial simples; a evolução para produção deve incluir política robusta contra XSS, rate limiting, HTTPS, rotação/revogação de sessões e aceite do fluxo Google real conforme HU01.
- A API valida aprovação e perfil nas operações de doação. A reserva é imediata, inclusive antes da janela, enquanto a oferta estiver válida. O termo padrão é provisório para o piloto. A recuperação de senha continua pendente. A cada minuto o backend encerra ofertas disponíveis ou reservadas após a janela e doações retiradas após a validade. O histórico registra o encerramento e a ONG ainda pode consultar a reserva encerrada.
- Segredos reais ficam apenas no `.env`, nunca no repositório. Evite disponibilizar contas demo publicamente.

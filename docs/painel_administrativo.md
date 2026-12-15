# Painel administrativo

A conta exclusiva da equipe usa o login existente (`POST /api/auth/login`). O campo
`usuario.papel_sistema = ADMINISTRADOR` direciona o React para `#/admin/cadastros`,
inclusive ao restaurar a sessão. Não precisa de perfil de organização e não passa
pelo formulário de conclusão do cadastro. O modo mock não fornece acesso administrativo.

## Preparar um banco existente

Aplicar as migrations anteriores até 004 primeiro. A aplicação não executa migrations
automaticamente e os scripts de inicialização do Compose só rodam em volumes novos.
Faça backup antes de aplicar 005, sem excluir o volume:

```powershell
docker compose exec db sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc -f /tmp/prato-antes-005.dump'
docker compose cp db:/tmp/prato-antes-005.dump ./prato-antes-005.dump
# Guarde o backup em local privado, fora do Git.
docker compose cp ./database/005_painel_administrativo.sql db:/tmp/005_painel_administrativo.sql
docker compose exec -T db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -v ON_ERROR_STOP=1 -f /tmp/005_painel_administrativo.sql'
docker compose up --build -d
```

005 mantém o histórico institucional, adiciona referência opcional a doador PF e exige
exatamente um dos perfis por análise. Também garante no banco que só exista uma conta
`ADMINISTRADOR`, inclusive inativa. Se houver vários administradores legados, a migration
falha e reverte integralmente; a equipe precisa resolver essa situação antes de reaplicar.

## Criar a conta da equipe

Preencha `ADMIN_NAME`, `ADMIN_EMAIL` e `ADMIN_PASSWORD` no `.env` da raiz.
Com `docker compose up --build -d`, o backend cria a conta ao iniciar, após o
PostgreSQL estar pronto. A senha deve ter de 8 a 256 caracteres. Se já existir
um administrador, suas credenciais são preservadas em reinícios.

Com os três campos vazios, a criação pode ser feita pelo comando interativo:

```powershell
docker compose exec backend python -m app.criar_admin
```

O comando solicita nome, e-mail e senha com confirmação oculta.
Recusa outra conta administrativa ou e-mail existente, sem promover uma conta pública,
alterar credenciais ou criar perfil de participante. Não existe endpoint público de
criação/promoção administrativa. Guarde as credenciais no meio privado adotado pela equipe.

Entre em http://localhost:5173 pelo formulário normal. O painel permite filtrar por
status, perfil e nome/e-mail, navegar por páginas, abrir os dados e registrar uma decisão.

## Contrato administrativo

Todas as rotas exigem JWT da aplicação, conta ativa e papel administrativo consultado
no banco em cada requisição. Sem sessão: 401; usuário comum: 403. O JWT não contém
permissão autodeclarada. Revogar o papel/inativar a conta impede novas operações.

| Método | Rota | Resultado |
|---|---|---|
| GET | `/api/admin/cadastros` | Lista paginada e total |
| GET | `/api/admin/cadastros/{perfil}/{id}` | Dados cadastrais e histórico |
| POST | `/api/admin/cadastros/{perfil}/{id}/decisao` | Registra decisão e retorna detalhe atualizado |

`perfil`: `ONG`, `EMPRESA` ou `PESSOA_FISICA`. `id` é o ID do perfil, não o ID da conta.
Perfis/IDs incompatíveis retornam 404; UUID ou enum inválido retorna 422.

Listagem: `status=PENDENTE` por padrão (`APROVADA`/`REPROVADA` também aceitos),
`perfil` opcional, `busca` até 180 caracteres (trecho literal de nome ou e-mail),
`pagina>=1`, `tamanho` de 1 a 100, padrão 20. Ordenação por cadastro mais antigo,
perfil e ID. Resposta: `{itens, total, pagina, tamanho}`. CPF/CNPJ e endereço completo
ficam apenas no detalhe restrito.

Decisão:

```json
{"decisao": "REPROVADA", "justificativa": "Os dados de contato precisam ser conferidos."}
```

Aceita `APROVADA` ou `REPROVADA`. A justificativa é obrigatória na reprovação e tem
limite de 2000 caracteres. Campos extras são recusados. Só cadastros `PENDENTE` podem
ser decididos; nova tentativa ou disputa concorrente retorna 409. O administrador não
pode analisar um perfil pelo qual ele próprio é responsável. O reenvio de um comprovante
após reprovação retorna o cadastro para a fila de análise.

A atualização condicional do status, o histórico (quem/quando/motivo) e a notificação
interna são salvos na mesma transação. Falha em qualquer gravação desfaz a decisão.
`GET /api/auth/me` continua devolvendo o status e acrescenta `motivo_reprovacao`, nulo
quando não há reprovação. O botão de consultar situação das telas existentes atualiza
o acesso e mostra o motivo ao responsável reprovado. Não há envio de e-mail nem central
de notificações nesta entrega; o resultado é comunicado pela consulta de situação.

## Escopo e validação

Na `main` em `cd5b084`, o usuário confirmou no navegador a aprovação e a reprovação
de ONGs e doadores. A HU05 adiciona um comprovante privado por perfil,
com consulta dos metadados pelo responsável e download pelo administrador.

### Documentos da HU05

Os comprovantes cadastrais são opcionais e servem exclusivamente para conferir a veracidade das informações declaradas no cadastro.

| Perfil | Comprovante opcional | Formatos |
|---|---|---|
| Doador pessoa física | Comprovante do próprio CPF | PDF ou foto |
| Pessoa jurídica (empresa e ONG) | Comprovante de Inscrição e de Situação Cadastral do CNPJ emitido pela Receita Federal | PDF ou foto |

A pessoa jurídica pode obter o comprovante no [serviço de emissão da Receita Federal](https://solucoes.receita.fazenda.gov.br/Servicos/cnpjreva/). A revisão administrativa deve conferir se o CPF ou o CNPJ do documento corresponde ao número informado no cadastro.

O envio aceita PDF, JPEG, PNG e WebP de até 5 MB. A API confere o tipo e a assinatura do arquivo.
O cadastro pendente pode substituir o comprovante. O arquivo atual fica no PostgreSQL, com acesso
ao download restrito à administração. A migration 008 habilita esse fluxo em bancos existentes.

- `GET /api/auth/comprovante` consulta os metadados do comprovante do próprio cadastro.
- `PUT /api/auth/comprovante` recebe o arquivo como corpo da requisição, com seu `Content-Type`.
- `GET /api/admin/cadastros/{perfil}/{id}` inclui os metadados do comprovante no campo `comprovante`.
- `GET /api/admin/cadastros/{perfil}/{id}/comprovante/{comprovante_id}` faz o download autenticado.

### Conferência e descarte do comprovante

Quando houver um comprovante enviado, o administrador confirma a conferência no painel.
A decisão envia `comprovante_conferido_id`. A API valida se esse identificador ainda corresponde
ao arquivo atual. Se o responsável substituir o arquivo antes da decisão, o administrador
precisa atualizar o cadastro e conferir o novo comprovante.

Ao aprovar ou reprovar, a API remove o arquivo do banco ativo na mesma transação que registra
a decisão, o histórico e a notificação. O CPF ou CNPJ informado permanece no cadastro.
A decisão sobre cadastros sem anexo segue o fluxo de análise cadastral existente.

O comprovante vence ao fim do terceiro dia útil após a data do envio, no horário de Brasília.
A contagem começa no dia seguinte ao envio e exclui sábados, domingos e feriados do
[calendário federal de feriados nacionais](https://legis.sigepe.gov.br/sigepe-bgp-ws-legis/legis-service/download/?id=0026440285-ALPDF%2F2025).
Pontos facultativos e feriados estaduais e municipais contam como dias úteis se caírem em dias de semana.
Assim que vence, o arquivo fica indisponível na API. A rotina do backend apaga os arquivos
vencidos na inicialização e verifica novos vencimentos a cada minuto com o serviço em execução.
O cadastro permanece pendente, e o responsável pode enviar outro comprovante. Cada novo envio
inicia um prazo para o novo arquivo.

A empresa que opera o Prato Conectado é a controladora dos dados pessoais. Para o piloto
acadêmico, a razão social usada é **Prato Conectado Tecnologia Ltda. (fictícia)**. Antes de usar
documentos reais, a empresa deve publicar sua identificação e o canal para pedidos dos
titulares, confirmar a necessidade e a base legal da coleta, publicar o
aviso de privacidade e definir a retenção dos backups. Uma cópia anterior pode permanecer em backup até a expiração definida pela
instituição. Arquivos baixados para conferência devem ser descartados pelo administrador
após o uso. A instituição também deve estabelecer o procedimento de resposta a incidentes.
Consulte a [LGPD](https://planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709compilado.htm)
e as [orientações da ANPD sobre incidentes](https://www.gov.br/anpd/pt-br/canais_atendimento/agente-de-tratamento/comunicado-de-incidente-de-seguranca-cis).

### Reenvio após reprovação

O responsável por uma ONG ou por um cadastro de doador pode reenviar o documento pelo aplicativo na tela que apresenta a reprovação e sua justificativa. Após um reenvio válido, o cadastro volta para `PENDENTE` e entra novamente na fila de análise do painel. A decisão anterior permanece no histórico e as operações de doação continuam bloqueadas até a aprovação.

A área **Meus dados** permite que ONGs e doadores consultem o cadastro e editem contato
e endereço. Ela exibe o aviso acadêmico de privacidade e disponibiliza o canal de contato
quando `VITE_PRIVACY_CONTACT_EMAIL` estiver configurado. A tela de envio informa
a finalidade da coleta e as regras de descarte por decisão ou vencimento.

Os testes em `backend/tests/test_admin.py` cobrem login, conta única, controle de acesso,
os três perfis, decisões, justificativa, histórico/notificação, filtros, paginação,
revogação, rollback e concorrência PostgreSQL. Execute conforme `backend/README.md`.
No frontend: `npm test`, `npm run lint`, `npm run build`.

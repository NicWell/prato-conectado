# Prato Conectado — Documentação e diagramas (v1.1)

O repositório contém FastAPI, React, PostgreSQL e Docker Compose. A API integra autenticação, cadastro, aprovação administrativa e operações de doação. A planilha histórica de aceite não está no repositório.

Consulte os contratos de [cadastro](cadastro_real.md), [login](integracao_login.md), [Google](integracao_google.md) e [doações](../backend/README.md). Para preparar o ambiente, veja [migrations](../database/README.md), [frontend](../frontend/README.md) e [validação da autenticação](validacao_autenticacao.md).

## Ponto de partida — 24/11/2026

- O PR #14 (`5a15488`) entrou na `main` e foi validado pelo usuário. A aplicação inclui autenticação por senha e Google, cadastro de ONG e doador (empresa ou pessoa física), painel administrativo e o fluxo de doação sem mock. Publicação, reserva, cancelamento, retirada, recebimento com checklist e encerramento automático usam o PostgreSQL.
- A HU08 está implementada e publicada na branch `feat/hu08-necessidades-ong` e foi integrada à `main` pelo PR #15 (`d6b971e`). ONGs aprovadas cadastram, editam e desativam suas próprias necessidades. Os registros inativos continuam visíveis para a ONG responsável. A busca combina categoria, quantidade mínima na mesma unidade e validade mínima inclusiva. As necessidades usam a tabela existente e os filtros são aplicados no React sobre ofertas retornadas pela API.
- A HU08 passou em 110 testes de backend com PostgreSQL isolado e 24 testes de frontend, além de lint e build. O Docker local foi reconstruído, as rotas da HU08 estavam disponíveis e o usuário confirmou que o teste manual funcionou. A entrega reaproveita as migrations até 006. O aceite acadêmico formal deve ser registrado pela equipe.

- A HU03 entrou na `main` pelo PR #16 (`cdd18dc`). A ONG pode cadastrar e listar voluntários e escolher um deles ao confirmar o recebimento de uma coleta. O vínculo opcional fica na reserva via migration 007.

## Acompanhamento do aceite — 08/12/2026

A revisão da `main` em `cdd18dc` confirmou 111 testes de backend em PostgreSQL isolado e 26 testes de frontend, além de lint e build. A validação no navegador da versão `cd5b084` está registrada na [matriz de rastreabilidade](requisitos_e_rastreabilidade.md#acompanhamento-do-aceite).

Na branch `feat/hu05-revisao-documental`, o cadastro ganhou envio opcional de comprovantes, conferência administrativa com descarte após decisão ou vencimento e aceite eletrônico do termo em PDF, uma vez por versão e com texto adequado a doadores e ONGs. Passaram 121 testes de backend em PostgreSQL isolado com as migrations até 009 e 27 testes de frontend, além de lint e build. Os dois PDFs foram inspecionados visualmente.

O PR #19 integrou esse trabalho à `main` em `f813a0a`. Em 10/12/2026, o usuário relatou resultado positivo no Microsoft Edge para as novas funcionalidades, sem detalhar os cenários.

O PR #20 integrou **Meus dados** à `main` em `194533d`. A entrega incluiu edição de contato e endereço, definição da primeira senha para contas Google, troca de senha com a senha atual, aviso de privacidade e ícone de visibilidade da senha no login com ajuste de preenchimento automático. Na implementação, passaram 126 testes de backend com PostgreSQL isolado e 27 de frontend, além de lint e build. A revisão do merge confirmou os 27 testes de frontend, lint e disponibilidade das rotas no Docker local. O líder do projeto aceitou a entrega complementar **Meus dados**.

## Próximas entregas

O ajuste de confirmação de retirada e as decisões de fechamento estão descritos no [ponto de retomada do frontend](../frontend/README.md#ponto-de-retomada-para-o-frontend).

1. Detalhar os cenários já homologados e ensaiar no navegador o fluxo de doação e a tela **Meus dados** na versão atual.
2. Registrar o aceite formal na planilha do projeto. Antes do uso real, validar juridicamente a minuta e configurar o canal oficial de privacidade exibido em **Meus dados**.

A redefinição de senha local esquecida por e-mail segue pendente e está fora das nove HUs registradas.

## Acesso rápido

| Arquivo | Objetivo |
|---|---|
| [`diagramas/diagrama_classes.md`](diagramas/diagrama_classes.md) | Diagrama UML conceitual editável no VS Code |
| [`diagramas/diagrama_banco.md`](diagramas/diagrama_banco.md) | Diagrama entidade-relacionamento (Mermaid) |
| [`banco/modelo_banco.dbml`](banco/modelo_banco.dbml) | Modelo relacional DBML editável / importável |
| [`../database/schema_postgresql.sql`](../database/schema_postgresql.sql) | Baseline histórico; aplicar também migrations 002–009 |
| [`banco/dicionario_dados.md`](banco/dicionario_dados.md) | Tabelas, colunas e tipos exatos |
| [`requisitos_e_rastreabilidade.md`](requisitos_e_rastreabilidade.md) | Vinculação de cada HU com tabelas e critérios de aceite |
| [`regras_de_negocio.md`](regras_de_negocio.md) | Validações de domínio e questões pendentes |
| [`diagramas/fluxo_status.md`](diagramas/fluxo_status.md) | Estados propostos das doações |

## Como visualizar no Visual Studio Code

1. Extraia a pasta e abra-a no **VS Code** por **Arquivo → Abrir Pasta**.
2. Abra `diagramas/diagrama_classes.md` ou `diagramas/diagrama_banco.md`.
3. Pressione **Ctrl+Shift+V** (pré-visualização de Markdown). Diagramas `mermaid` são renderizados pelo preview nativo de versões modernas do VS Code.
4. Para editar rapidamente os diagramas, altere o bloco entre ` ```mermaid ` e ` ``` ` no respectivo `.md` e salve. As fontes `.mmd` também estão disponíveis.
5. O arquivo `.dbml` pode ser aberto como texto no VS Code e visualizado com uma extensão específica para DBML, ou importado em um visualizador DBML compatível (por exemplo, dbdiagram.io). Não é necessário para visualizar os arquivos `.md`.

## PostgreSQL — executar o esquema inicial

Crie uma base de dados vazia chamada `prato_conectado`, conecte um usuário com privilégio de criação e execute o SQL:

```bash
createdb -U postgres prato_conectado
psql -U postgres -d prato_conectado -f database/schema_postgresql.sql
psql -U postgres -d prato_conectado -f database/002_credenciais_locais.sql
psql -U postgres -d prato_conectado -f database/003_cadastro_real.sql
psql -U postgres -d prato_conectado -f database/004_google.sql
psql -U postgres -d prato_conectado -f database/005_painel_administrativo.sql
psql -U postgres -d prato_conectado -f database/006_publicacao_reserva.sql
psql -U postgres -d prato_conectado -f database/007_voluntario_reserva.sql
psql -U postgres -d prato_conectado -f database/008_comprovantes_cadastro.sql
psql -U postgres -d prato_conectado -f database/009_termo_doacao_coleta.sql
```

Execute esses comandos na raiz e somente em banco vazio. Para banco existente, siga [migrations e backup](../database/README.md). Não é necessário criar banco para visualizar diagramas.

Este DDL cria tabelas, chaves, índices e verificações locais. **Não implementa lógica de aplicação** (OAuth Google, agendamento da expiração, aprovação automática, aceitação de termo ou regras de validação entre tabelas). O SQL usa `gen_random_uuid()`, disponível diretamente no PostgreSQL 13 ou superior, sem exigir a criação de extensão.

## Escopo arquitetural

- Backend atual: Python / FastAPI com SQLAlchemy; migrations SQL numeradas, sem Alembic.
- Banco: PostgreSQL.
- Frontend atual: React/Vite integrado à API para autenticação, cadastro e doações.
- Infraestrutura atual: Docker Compose, PostgreSQL, Uvicorn e Nginx.
- Entidades fundamentais: usuário, organização (doador/ONG), voluntário, documento, análise, categoria, necessidade da ONG, termo, aceite, doação, item, triagem, solicitação, histórico e notificação.

**Observação de modelagem:** a estrutura atende o backlog como **proposta inicial**, não como esquema já aprovado para produção. As decisões conflitantes entre briefing e backlog estão documentadas em `regras_de_negocio.md`.

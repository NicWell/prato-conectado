# Rastreabilidade — backlog de histórias e critérios de aceite

**Fonte prioritária:** `Gestão de Projeto - Acompanhamento de Histórias e Aceite.xlsx`, guia “Gestão de Projetos - PROIN”. Os números e sprints abaixo foram extraídos da planilha; o mapeamento físico é uma **proposta técnica**.

## Estado técnico atual (sem alterar aceite acadêmico)

Login por e-mail/senha, cadastro, conclusão de perfil e Google estão implementados no backend e integrados ao React. A HU01 foi testada com conta Google real e aguarda registro do aceite formal; consulte [contrato Google](integracao_google.md). HU02/HU04 têm cadastro backend e React, incluindo doador PF como extensão confirmada, mas dependem do fluxo documental e aceite. HU05 possui [painel e endpoints administrativos](painel_administrativo.md) para análise de dados, aprovação/reprovação justificada e comunicação interna; a branch da HU05 também implementa envio, reenvio, download privado, confirmação da conferência quando há anexo e descarte do arquivo ao registrar a decisão. A publicação e a reserva já usam a API e o PostgreSQL, com aceite do termo e triagem do doador. Cancelamento, retirada, recebimento com triagem da ONG e expiração automática estão integrados ao PostgreSQL. HU08 já permite que ONGs aprovadas cadastrem, editem e desativem suas necessidades, e que filtrem ofertas por categoria, quantidade mínima na mesma unidade e data mínima de validade. HU03 permite que ONGs aprovadas cadastrem e listem voluntários; no recebimento de uma retirada, podem vincular opcionalmente um voluntário ativo à reserva. Consulte [cadastro](cadastro_real.md).

O PR #14 foi validado pelo usuário após o merge. O teste manual da HU08 também foi confirmado na branch `feat/hu08-necessidades-ong`, antes do merge na `main`. Veja o [ponto de retomada](README.md).

A planilha citada não está no repositório; o status de aceite abaixo é registro histórico, não comprovação de aceitação da implementação atual.

| HU | História | Prioridade | Sprint | Tabelas propostas | Resultado a validar |
|---|---|---|---:|---|---|
| HU01 | Tela de Login com Google | Indispensável | 1 | `usuarios` | Google OAuth, retorno após login, erro tratado |
| HU02 | Cadastro de restaurante/doador | Indispensável | 1 | `usuarios`, `organizacoes` | CNPJ, endereço/contato; `PENDENTE` após cadastro |
| HU03 | Cadastro de Voluntários | Indispensável | 1 | `voluntarios`, `organizacoes` | Nome, endereço e contato; vínculo obrigatório com ONG existente |
| HU04 | Cadastro de ONG/casa de apoio | Indispensável | 2 | `organizacoes` | CNPJ, endereço, contato e capacidade; pendente de aprovação |
| HU05 | Verificação pelo administrador | Importante | 3 | `documentos_organizacao`, `analises_cadastro`, `organizacoes`, `usuarios`, `notificacoes` | Revisão dos documentos, aprovação/reprovação justificada, aviso ao usuário, bloqueio antes de aprovar |
| HU06 | Cadastro de alimento para doação | Indispensável | 4 | `doacoes`, `itens_doacao`, `categorias_alimento` | Até 3 passos, tipo/quantidade/validade/janela de retirada, validade futura, status `DISPONIVEL` após publicação válida |
| HU07 | Termo e checklist de triagem | Indispensável | 4 | `termos_responsabilidade`, `aceites_termo`, `triagens_doacao`, `doacoes` | Aceite rastreável; triagem do doador e da ONG; impossibilidade de publicar sem aceite |
| HU08 | Necessidades da ONG e filtros | Indispensável | 4 | `necessidades_ong`, `categorias_alimento`, `itens_doacao`, `doacoes` | Publicar necessidades e filtrar por tipo, quantidade e validade |
| HU09 | Agenda de disponibilidade/retirada | Indispensável | 5 | `doacoes`, `historico_doacao` | Início/fim da retirada, janela válida e expiração para `ENCERRADA` |

## Critérios de aceite e implicações de domínio

### HU01 — Autenticação Google

Login deve usar conta Google e validar `sub` (identificador da conta) e e-mail. Botão, redirecionamento e exibição de erros pertencem ao frontend/integrador OAuth. O banco não armazena tokens de acesso do Google neste modelo inicial.

### HU02/HU04 — Registro institucional

`organizacoes.tipo` distingue `DOADOR` e `ONG`, evitando duplicação de cadastro. `status_verificacao` inicia como `PENDENTE`, e `capacidade_atendimento` atende às informações específicas da ONG. CNPJ tem formatação normalizada no banco; sua validade matemática deve ser verificada na API.

### HU03 — Voluntários vinculados

`voluntarios.ong_id` é `NOT NULL` e referência a uma organização existente. A confirmação de `organizacoes.tipo = ONG` é uma regra de serviço; FK simples, isolada, não certifica o tipo. Não há conta Google obrigatória para voluntário no backlog.

### HU05 — Aprovação e comunicação

O envio de comprovante cadastral é opcional e serve exclusivamente para verificar as informações declaradas. O doador pessoa física pode enviar o comprovante do próprio CPF. A pessoa jurídica pode enviar o comprovante de situação cadastral do CNPJ. Os dois perfis podem enviar em PDF ou foto. A empresa operadora da plataforma é a controladora dos dados pessoais. Consulte os [requisitos documentais por perfil](painel_administrativo.md#documentos-da-hu05).

Após reprovação, o responsável pode reenviar o comprovante pelo aplicativo. O reenvio válido recoloca o cadastro em `PENDENTE` para nova análise e preserva o histórico das decisões. A consulta e a edição parcial de dados cadastrais ficam para uma evolução futura.

Comprovantes de cadastros pendentes ficam indisponíveis ao fim do terceiro dia útil após o envio, no horário de Brasília. A rotina de expiração do backend remove os arquivos vencidos. A contagem exclui sábados, domingos e feriados nacionais brasileiros. O aviso de privacidade completo fica para a futura tela **Meus dados**.

`comprovantes_cadastro` guarda o arquivo privado da organização ou do doador pessoa física. `analises_cadastro` registra a decisão, o administrador e o motivo obrigatório de reprovação. `notificacoes` guarda avisos internos. A API atualiza a situação, o histórico e a notificação na mesma transação em que remove o comprovante conferido.

### HU06 — Ofertas de alimentos

`itens_doacao` contém tipo, quantidade e validade. `doacoes` define a janela para a oferta e permite várias linhas de alimento. Estado `RASCUNHO` é proposta para suportar triagem e termo antes de ir para `DISPONIVEL`. Tempo de até três passos é requisito de interface, não uma propriedade de tabela.

### HU07 — Termo e triagens

O termo em PDF tem versão e conteúdo adequado ao perfil de doador ou ONG. `aceites_termo` registra quem aceitou no cadastro, quando e o perfil representado. `doacoes.aceite_termo_id` vincula o aceite já registrado do doador à oferta e `solicitacoes_doacao.aceite_termo_id` vincula o aceite já registrado da ONG à nova reserva. `triagens_doacao` guarda duas etapas (`DOADOR_CADASTRO`, `ONG_RECEBIMENTO`) com checklist em JSONB validado pela API.

### HU08 — Necessidades e pesquisa

`necessidades_ong` usa a mesma classificação `categorias_alimento` dos itens doados. Filtrar por unidade/quantidade compatível exige decisão de negócio: por exemplo, 3 kg não são diretamente comparáveis a 3 unidades. A visibilidade de necessidades aos doadores depende das permissões.

### HU09 — Janelas e expiração

`doacoes.inicio_retirada` e `fim_retirada` determinam o agendamento. Transição automática para `ENCERRADA` demanda uma tarefa periódica no backend. `historico_doacao` registra o fato e horário. `TIMESTAMPTZ` evita ambiguidade no armazenamento temporal.

## Acompanhamento do aceite

O registro histórico da planilha indica `Aceito? = NÃO` para todas as histórias, com HU02 em **Fazendo** e as demais em **A fazer**. O aceite formal da implementação atual aguarda registro da equipe.

Na revisão de 08/12/2026 da `main` em `cdd18dc`, passaram 111 testes de backend em PostgreSQL isolado, com migrations até 007, e 26 testes de frontend. Lint e build do frontend também passaram. O fluxo de doações do PR #14 e a HU08 já tiveram validação manual registrada em versões anteriores. Na `main` em `cd5b084`, o usuário confirmou no navegador a vinculação Google e o primeiro acesso com conclusão do perfil até o estado pendente, os cadastros de doadores, ONGs, voluntários e necessidades, a aprovação e a reprovação de ONGs e doadores, a publicação, a reserva e a retirada de doações, o recebimento com checklist com e sem voluntário e o encerramento automático por expiração.

| HU | Evidência manual em `cd5b084` | Pendência ou ponto a confirmar |
|---|---|---|
| HU01 | Vinculação Google e primeiro acesso com conclusão do perfil até o estado pendente. | Tratamento de erros no navegador. |
| HU02 e HU04 | Cadastro de doadores e ONGs. | Homologar o aceite cadastral e o envio opcional de comprovante. |
| HU03 | Cadastro de voluntários e recebimento com e sem vínculo. | Registro do aceite. |
| HU05 | Aprovação e reprovação de ONGs e doadores no painel. | Homologar envio opcional, reenvio, download privado, conferência e descarte após decisão ou vencimento. |
| HU06 | Publicação de doações. | Confirmar se uma oferta precisa aceitar mais de um item. |
| HU07 | Recebimento com checklist. | Homologar o aceite único por versão no cadastro de doador e ONG. Revisar a minuta e definir como registrar uma triagem inapta. |
| HU08 | Cadastro de necessidades. | Edição, desativação e filtros têm evidência anterior a esta rodada. |
| HU09 | Reserva, retirada e encerramento automático por expiração. | Confirmar a regra de exibição e reserva antecipadas. |

Ao homologar, registrar a HU, a data, o commit, o cenário executado, o resultado e eventuais pendências. A equipe registra a decisão de aceite na planilha do projeto.

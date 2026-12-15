# Prato Conectado — Frontend React

O React integra login por senha, cadastro de ONG/empresa/pessoa física, primeiro acesso Google, conclusão de perfil e vinculação explícita. O painel administrativo e as operações de doação usam a API. A recuperação de senha segue pendente.

## Executar com backend e PostgreSQL

Na raiz, configure `.env` conforme o [README principal](../README.md) e execute:

```powershell
docker compose up --build -d
```

Frontend: http://localhost:5173. Swagger: http://localhost:8000/docs.
O Compose repassa `GOOGLE_CLIENT_ID` para `VITE_GOOGLE_CLIENT_ID` no build. Não use Client Secret no frontend.

## Executar com Vite

```powershell
cd frontend
Copy-Item .env.example .env.local
npm ci
npm run dev
```

Em `.env.local`, use `VITE_API_URL=http://localhost:8000` e `VITE_GOOGLE_CLIENT_ID` igual ao Client ID do backend. O backend precisa estar acessível.

## Executar somente o frontend no Docker

```powershell
docker compose -f docker-compose.frontend.yml up --build -d
```

Esse Compose precisa de uma API acessível pelo navegador. Use outra porta caso a interface do Compose completo já esteja em execução.

## Navegação e sessão

- Conta Google sem perfil: completar cadastro.
- Ao concluir o perfil, a tela apresenta o termo em PDF adequado ao doador ou à ONG. O aceite eletrônico é solicitado uma vez por versão, inclusive para perfis existentes sem aceite vigente.
- Cadastro completo e `PENDENTE`: aguardar análise, consultar situação, enviar comprovante opcional ou vincular Google.
- `REPROVADA`: consultar a justificativa e reenviar o comprovante para retornar à fila.
- `APROVADA`: painel com operações de doação persistidas.
- JWT expirado/inválido: limpar sessão e voltar ao login com aviso, inclusive após recarregar.
- Falha de rede/servidor na consulta inicial: preservar sessão e oferecer nova tentativa.
- Erro de senha/desafio/token Google durante vinculação: preservar a sessão local válida.

JWT da aplicação fica no `sessionStorage`; ID token Google não é persistido. Logout local não revoga o JWT no servidor.

## Meus dados

O botão **Meus dados** fica junto ao rodapé do menu lateral de doadores e ONGs. Cadastros pendentes ou reprovados também têm acesso pela tela de situação. E-mail de contato, telefone e endereço podem ser editados. A alteração mantém a situação cadastral, o CPF/CNPJ, o nome cadastrado e o e-mail de login.

Uma conta Google sem senha local pode recuperar o acesso com o mesmo Google e definir sua primeira senha. A troca da senha local exige a senha atual. A redefinição de uma senha local esquecida por e-mail segue pendente.

Defina `VITE_PRIVACY_CONTACT_EMAIL` para publicar o contato de privacidade do ambiente. No Docker, a variável é usada durante o build do frontend.

## Ponto de retomada para o frontend

A `main` em `dab5adb` é a base da entrega. **Meus dados**, integrado pelo PR #20, foi aceito pelo líder do projeto. O ajuste seguinte está na branch `chore/fechamento-entrega`. O frontend foi reconstruído no Docker local com o ajuste da retirada. Para obter essa mudança em outro ambiente, confira se a branch remota já contém o commit correspondente.

- **Minhas reservas:** a ONG pode reservar antes da janela. O botão **Confirmar retirada** fica desabilitado antes da abertura, habilita no início e volta a ficar desabilitado no término. A tela informa quando a confirmação estará disponível. O componente está em [Workspace.jsx](src/components/Workspace.jsx), e a regra de apresentação em [formularios.js](src/utils/formularios.js). A API continua validando a janela.
- **Escopo aprovado:** uma oferta contém um item e o recebimento exige checklist positivo. Ofertas com vários itens e registro de triagem inapta com motivo ficam para uma evolução. Consulte as [regras de negócio](../docs/regras_de_negocio.md).
- **Validação:** 28 testes de frontend, lint e build passaram. No navegador, falta conferir a retirada antes, durante e após a janela e registrar os cenários na [matriz de rastreabilidade](../docs/requisitos_e_rastreabilidade.md#acompanhamento-do-aceite).

Para continuar os ajustes, use a API local em `http://localhost:8000` e o frontend em `http://localhost:5173`. O ajuste da retirada usa os horários já retornados pela API e dispensa nova migration. O banco precisa estar com as migrations até a 009.

## HU08 — Necessidades e busca de ofertas

No menu **Necessidades**, uma ONG aprovada pode cadastrar, editar e desativar seus registros. Necessidades inativas continuam visíveis para a própria ONG. Em **Doações disponíveis**, os filtros podem ser combinados. A quantidade mínima só compara ofertas na unidade escolhida e a validade mínima inclui a data informada.

## Estrutura

- `src/App.jsx`: navegação e estado de autenticação.
- `src/components/AuthScreens.jsx`: login, cadastro, perfil, pendência e vinculação.
- `src/components/GoogleIdentityButton.jsx`: botão oficial GIS e desafios.
- `src/services/auth.js`: chamadas reais, JWT e tratamento de erros.
- `src/components/Workspace.jsx` e `src/services/doacoes.js`: telas e integração do fluxo de doações.

## Verificação

```powershell
npm run test
npm run lint
npm run build
```

Veja [integração frontend](INTEGRACAO_AUTH_FRONTEND.md), [contrato Google](../docs/integracao_google.md) e [roteiro de validação](../docs/validacao_autenticacao.md). Use dados fictícios nos testes locais. Não versione `.env` ou `.env.local`.

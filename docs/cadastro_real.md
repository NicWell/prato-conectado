# Cadastro real — contrato backend / frontend

O cadastro por e-mail e senha atende a ONG, empresa e doador pessoa física. O React integra o cadastro e a conclusão do perfil via `services/auth.js` e `AuthScreens.jsx`. Consulte a [integração Google](integracao_google.md) para login, vinculação e primeiro acesso.

## Conta e perfil

`usuarios` representa a identidade de acesso. `credenciais_locais` guarda o hash Argon2id. `organizacoes` representa ONG e empresa; `doadores_pessoa_fisica` representa o doador com CPF. Os registros e relacionamentos institucionais existentes são preservados.

O cadastro público cria conta e perfil em uma única transação. Não vincula contas existentes nem aceita papel administrativo, aprovação ou identificador Google. Atribui `USUARIO`, conta ativa e perfil `PENDENTE`. O token permite consultar a sessão enquanto aguarda aprovação; não representa autorização para operar doações.

## Endpoint

`POST /api/auth/cadastro` é público e recebe JSON. O antigo endpoint sugerido `/api/organizacoes` não existe. A confirmação da senha pertence à interface e não deve ser enviada à API.

Exemplo ONG (dados fictícios):

```json
{
  "tipo": "ONG",
  "perfil": "ONG",
  "nome": "ONG Exemplo",
  "responsavel": "Maria Silva",
  "email": "maria@example.org",
  "senha": "Exemplo@123",
  "cnpj": "12.ABC.345/01DE-35",
  "email_contato": "contato@example.org",
  "telefone": "(82) 99999-1234",
  "logradouro": "Rua Exemplo",
  "numero": "100",
  "complemento": null,
  "bairro": "Centro",
  "cidade": "Arapiraca",
  "uf": "AL",
  "cep": "57300-000",
  "capacidade_atendimento": 100
}
```

Para empresa: `tipo=DOADOR`, `perfil=EMPRESA`, CNPJ obrigatório; omitir capacidade e CPF. Para pessoa física: `tipo=DOADOR`, `perfil=PESSOA_FISICA`, substituir CNPJ por `cpf` (exemplo de teste: `529.982.247-25`) e omitir capacidade. `nome` identifica a instituição ou doador; `responsavel` identifica a pessoa titular da conta. Não é exigido CPF do responsável por ONG/empresa.

| Campo | Regra |
|---|---|
| `tipo` / `perfil` | Combinações exatas descritas acima |
| `nome` / `responsavel` | Obrigatórios, até 180/160 caracteres, sem espaços externos |
| `email`, `email_contato` | Obrigatórios, válidos, até 255 caracteres; normalizados para minúsculas |
| `senha` | 8–256 caracteres, não apenas espaços; sem normalização |
| `cnpj` | ONG/empresa: numérico ou alfanumérico, com ou sem máscara |
| `cpf` | Somente pessoa física; com ou sem máscara |
| `telefone` | Brasileiro com DDD, 10/11 dígitos; aceita máscara e prefixo 55 |
| `logradouro`, `numero` | Obrigatórios, até 180/15 caracteres; número aceita `s/n` |
| `complemento` | Opcional/nulo, até 120 caracteres; se enviado, não vazio |
| `bairro`, `cidade` | Obrigatórios, até 100/120 caracteres |
| `uf` | Sigla válida; convertida para maiúsculas |
| `cep` | 8 dígitos, com ou sem hífen |
| `capacidade_atendimento` | Inteiro positivo até 2147483647, obrigatório apenas para ONG |

Campos incompatíveis devem ser omitidos ou enviados como `null`. Campos desconhecidos são rejeitados. Documentos são normalizados sem pontuação; letras do CNPJ são convertidas para maiúsculas. Não há truncamento. A validação dos dígitos verificadores não comprova existência ou regularidade cadastral. O CNPJ usa módulo 11 e ASCII menos 48 conforme a [documentação técnica da Receita Federal](https://www.gov.br/receitafederal/pt-br/centrais-de-conteudo/publicacoes/documentos-tecnicos/cnpj).

## Respostas

- `201`: formato de `LoginResponse`: `access_token`, `token_type`, `expires_in`, `usuario`. A interface pode iniciar sessão e exibir pendência.
- `409`: `detail` informa e-mail/documento já cadastrado, inclusive em conflitos concorrentes. Não mantém conta parcial.
- `422`: `detail` é lista com `loc`, `msg`, `type`; não contém o payload recebido. Validadores de campo apontam seu campo; combinações inconsistentes apontam `body`.

`usuario` conserva `id`, `usuario_id`, `nome`, `email`, `responsavel`, `tipo`, `perfil`, `status`, `papel_sistema` e acrescenta `cadastro_completo` e `google_vinculado`. `id` identifica a organização ou o perfil PF; `usuario_id` identifica a conta. O novo valor de `perfil` é `PESSOA_FISICA`. CPF, CNPJ, endereço e senha não são expostos por cadastro, login ou `/me`.

O frontend envia apenas os dados do formulário. O servidor define `status`, `papel_sistema`, `ativo`, `google_sub` e os identificadores. O contrato do login permanece igual, e os erros `422` omitem os valores recebidos para proteger dados pessoais.

## Termo de responsabilidade e conferência cadastral

1. Depois de concluir o perfil, o responsável lê o termo de responsabilidade, com PDF adequado a doador ou ONG, e registra o aceite eletrônico. Perfis existentes sem o aceite vigente veem essa etapa no próximo acesso.
2. Com o cadastro pendente de aprovação, o responsável pode enviar um comprovante de CPF ou CNPJ, em PDF ou foto. O envio é opcional. A administração utiliza o arquivo exclusivamente para conferir os dados declarados.
3. O administrador aprova ou reprova o cadastro. Se houver um arquivo, a confirmação da conferência e o descarte do comprovante fazem parte da decisão. Após reprovação, um reenvio válido devolve o cadastro à fila. O CPF ou CNPJ informado e o histórico da análise permanecem registrados.
4. Depois da aprovação, doadores publicam e ONGs reservam com o aceite cadastral da versão vigente. As operações dispensam novo aceite e envio de comprovantes.

Consulte o [painel administrativo](painel_administrativo.md) para os formatos, as permissões e as regras de descarte.

## Limites

Google autentica a conta e permite completar o perfil pelo endpoint protegido `/api/auth/perfil`, com os mesmos campos de perfil, exceto `email`, `senha` e `responsavel`. A vinculação com uma conta local exige JWT, senha atual e identidade Google verificada. **Meus dados** permite editar contato e endereço, além de definir ou alterar a senha na sessão. A redefinição de senha esquecida por e-mail e a revogação de token no servidor seguem pendentes.

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

from app.schemas.cadastro import EnderecoContato, Texto


class DadosEditaveis(EnderecoContato):
    email_contato: EmailStr = Field(max_length=255)
    complemento: Texto | None = Field(default=None, max_length=120)

    @field_validator("email_contato", mode="before")
    @classmethod
    def normalizar_email(cls, valor):
        return valor.strip().lower() if isinstance(valor, str) else valor


class MeusDados(BaseModel):
    email_contato: str
    telefone: str
    logradouro: str
    numero: str
    complemento: str | None
    bairro: str
    cidade: str
    uf: str
    cep: str
    nome: str
    responsavel: str
    email: EmailStr
    perfil: str
    documento: str
    status: str
    tem_senha: bool
    google_vinculado: bool


class AlterarSenha(BaseModel):
    model_config = ConfigDict(extra="forbid", hide_input_in_errors=True)

    senha_atual: str | None = Field(default=None, min_length=1, max_length=256)
    nova_senha: str = Field(min_length=8, max_length=256)

    @field_validator("nova_senha")
    @classmethod
    def validar_senha(cls, valor):
        if not valor.strip():
            raise ValueError("A senha não pode conter somente espaços.")
        return valor

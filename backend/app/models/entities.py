import uuid
from datetime import datetime
from sqlalchemy import Boolean, CheckConstraint, DateTime, ForeignKey, Index, Integer, LargeBinary, String, Text, Uuid, func
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


class Base(DeclarativeBase):
    pass


class Usuario(Base):
    __tablename__ = "usuarios"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    google_sub: Mapped[str | None] = mapped_column(String(255), nullable=True, unique=True)
    nome: Mapped[str] = mapped_column(String(160), nullable=False)
    email: Mapped[str] = mapped_column(String(255), nullable=False)
    papel_sistema: Mapped[str] = mapped_column(String(20), nullable=False, default="USUARIO")
    ativo: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    criado_em: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    credencial: Mapped["CredencialLocal | None"] = relationship(back_populates="usuario", uselist=False)
    __table_args__ = (
        Index("uq_usuarios_email_ci", func.lower(email), unique=True),
        Index("uq_administrador_unico", papel_sistema, unique=True,
              postgresql_where=papel_sistema == "ADMINISTRADOR", sqlite_where=papel_sistema == "ADMINISTRADOR"),
    )


class CredencialLocal(Base):
    __tablename__ = "credenciais_locais"
    usuario_id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), ForeignKey("usuarios.id", ondelete="CASCADE"), primary_key=True)
    senha_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    atualizado_em: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    usuario: Mapped[Usuario] = relationship(back_populates="credencial")


class Organizacao(Base):
    __tablename__ = "organizacoes"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    usuario_responsavel_id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), ForeignKey("usuarios.id"), nullable=False)
    tipo: Mapped[str] = mapped_column(String(12), nullable=False)
    nome: Mapped[str] = mapped_column(String(180), nullable=False)
    cnpj: Mapped[str] = mapped_column(String(14), nullable=False, unique=True)
    email_contato: Mapped[str] = mapped_column(String(255), nullable=False)
    telefone: Mapped[str] = mapped_column(String(25), nullable=False)
    logradouro: Mapped[str] = mapped_column(String(180), nullable=False)
    numero: Mapped[str] = mapped_column(String(15), nullable=False)
    complemento: Mapped[str | None] = mapped_column(String(120))
    bairro: Mapped[str] = mapped_column(String(100), nullable=False)
    cidade: Mapped[str] = mapped_column(String(120), nullable=False)
    uf: Mapped[str] = mapped_column(String(2), nullable=False)
    cep: Mapped[str] = mapped_column(String(8), nullable=False)
    capacidade_atendimento: Mapped[int | None] = mapped_column(Integer)
    status_verificacao: Mapped[str] = mapped_column(String(12), nullable=False, default="PENDENTE")
    criado_em: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class DoadorPessoaFisica(Base):
    __tablename__ = "doadores_pessoa_fisica"
    __table_args__ = (
        CheckConstraint("status_verificacao IN ('PENDENTE', 'APROVADA', 'REPROVADA')", name="chk_doador_pf_status"),
    )
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    usuario_responsavel_id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), ForeignKey("usuarios.id"), nullable=False, unique=True)
    nome: Mapped[str] = mapped_column(String(180), nullable=False)
    cpf: Mapped[str] = mapped_column(String(11), nullable=False, unique=True)
    email_contato: Mapped[str] = mapped_column(String(255), nullable=False)
    telefone: Mapped[str] = mapped_column(String(25), nullable=False)
    logradouro: Mapped[str] = mapped_column(String(180), nullable=False)
    numero: Mapped[str] = mapped_column(String(15), nullable=False)
    complemento: Mapped[str | None] = mapped_column(String(120))
    bairro: Mapped[str] = mapped_column(String(100), nullable=False)
    cidade: Mapped[str] = mapped_column(String(120), nullable=False)
    uf: Mapped[str] = mapped_column(String(2), nullable=False)
    cep: Mapped[str] = mapped_column(String(8), nullable=False)
    status_verificacao: Mapped[str] = mapped_column(String(12), nullable=False, default="PENDENTE")
    criado_em: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class ComprovanteCadastro(Base):
    __tablename__ = "comprovantes_cadastro"
    __table_args__ = (
        CheckConstraint("(organizacao_id IS NULL) <> (doador_pf_id IS NULL)", name="chk_comprovante_perfil"),
        CheckConstraint("length(conteudo) BETWEEN 1 AND 5242880", name="chk_comprovante_tamanho"),
        CheckConstraint("formato IN ('application/pdf', 'image/jpeg', 'image/png', 'image/webp')",
                        name="chk_comprovante_formato"),
    )
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    organizacao_id: Mapped[uuid.UUID | None] = mapped_column(Uuid(as_uuid=True), ForeignKey("organizacoes.id"), unique=True)
    doador_pf_id: Mapped[uuid.UUID | None] = mapped_column(Uuid(as_uuid=True), ForeignKey("doadores_pessoa_fisica.id"), unique=True)
    enviado_por_id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), ForeignKey("usuarios.id"))
    formato: Mapped[str] = mapped_column(String(32))
    conteudo: Mapped[bytes] = mapped_column(LargeBinary, deferred=True)
    enviado_em: Mapped[datetime] = mapped_column(DateTime(timezone=True))


class DesafioGoogle(Base):
    __tablename__ = "desafios_google"
    __table_args__ = (
        CheckConstraint("finalidade IN ('LOGIN', 'VINCULAR')", name="chk_desafio_google_finalidade"),
        CheckConstraint("(finalidade = 'LOGIN' AND usuario_id IS NULL) OR (finalidade = 'VINCULAR' AND usuario_id IS NOT NULL)", name="chk_desafio_google_usuario"),
    )
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    nonce_hash: Mapped[str] = mapped_column(String(64), nullable=False, unique=True)
    finalidade: Mapped[str] = mapped_column(String(10), nullable=False)
    usuario_id: Mapped[uuid.UUID | None] = mapped_column(Uuid(as_uuid=True), ForeignKey("usuarios.id"))
    expira_em: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, index=True)
    consumido_em: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class AnaliseCadastro(Base):
    __tablename__ = "analises_cadastro"
    __table_args__ = (
        CheckConstraint("(organizacao_id IS NOT NULL AND doador_pf_id IS NULL) OR (organizacao_id IS NULL AND doador_pf_id IS NOT NULL)", name="chk_analise_perfil"),
        CheckConstraint("decisao IN ('APROVADA', 'REPROVADA')", name="chk_analises_cadastro_decisao_1"),
        CheckConstraint("decisao <> 'REPROVADA' OR (justificativa IS NOT NULL AND length(trim(justificativa)) > 0)", name="chk_analise_justificativa"),
    )
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    organizacao_id: Mapped[uuid.UUID | None] = mapped_column(Uuid(as_uuid=True), ForeignKey("organizacoes.id"))
    doador_pf_id: Mapped[uuid.UUID | None] = mapped_column(Uuid(as_uuid=True), ForeignKey("doadores_pessoa_fisica.id"))
    administrador_id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), ForeignKey("usuarios.id"), nullable=False)
    decisao: Mapped[str] = mapped_column(String(10), nullable=False)
    justificativa: Mapped[str | None] = mapped_column(Text)
    analisado_em: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class Notificacao(Base):
    __tablename__ = "notificacoes"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    usuario_id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), ForeignKey("usuarios.id"), nullable=False)
    tipo: Mapped[str] = mapped_column(String(35), nullable=False)
    titulo: Mapped[str] = mapped_column(String(160), nullable=False)
    mensagem: Mapped[str] = mapped_column(Text, nullable=False)
    lida_em: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    criado_em: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

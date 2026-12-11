from datetime import datetime, timezone
from uuid import uuid4

from fastapi import HTTPException, Request
from sqlalchemy import delete, select
from sqlalchemy.orm import undefer

from app.core.prazo_comprovante import limite_envio
from app.models.entities import ComprovanteCadastro, DoadorPessoaFisica

LIMITE_BYTES = 5 * 1024 * 1024
EXTENSOES = {
    "application/pdf": "pdf",
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
}


async def ler_arquivo(request: Request):
    conteudo = bytearray()
    async for bloco in request.stream():
        if len(conteudo) + len(bloco) > LIMITE_BYTES:
            raise HTTPException(413, "O comprovante deve ter até 5 MB.")
        conteudo.extend(bloco)

    tipo = request.headers.get("content-type", "").split(";", 1)[0].strip().lower()
    assinatura_valida = {
        "application/pdf": conteudo.startswith(b"%PDF-"),
        "image/jpeg": conteudo.startswith(b"\xff\xd8\xff"),
        "image/png": conteudo.startswith(b"\x89PNG\r\n\x1a\n"),
        "image/webp": conteudo.startswith(b"RIFF") and conteudo[8:12] == b"WEBP",
    }
    if not assinatura_valida.get(tipo):
        raise HTTPException(415, "Envie um PDF ou uma foto JPEG, PNG ou WebP.")
    return tipo, bytes(conteudo)


def chave_perfil(modelo):
    return "doador_pf_id" if modelo is DoadorPessoaFisica else "organizacao_id"


def consultar(db, modelo, cadastro_id, *, incluir_conteudo=False):
    campo = getattr(ComprovanteCadastro, chave_perfil(modelo))
    consulta = select(ComprovanteCadastro).where(campo == cadastro_id, ComprovanteCadastro.enviado_em >= limite_envio())
    if incluir_conteudo:
        consulta = consulta.options(undefer(ComprovanteCadastro.conteudo))
    return db.scalar(consulta)


def bloquear_atual(db, modelo, cadastro_id):
    campo = getattr(ComprovanteCadastro, chave_perfil(modelo))
    return db.scalar(select(ComprovanteCadastro).where(campo == cadastro_id).with_for_update())


def id_vigente(comprovante):
    if comprovante is None:
        return None
    enviado_em = comprovante.enviado_em
    if enviado_em.tzinfo is None:
        enviado_em = enviado_em.replace(tzinfo=timezone.utc)
    return comprovante.id if enviado_em >= limite_envio() else None


def descartar_vencidos(db):
    db.execute(delete(ComprovanteCadastro).where(ComprovanteCadastro.enviado_em < limite_envio()))
    db.commit()


def enviar(db, modelo, cadastro_id, usuario, arquivo):
    cadastro = db.scalar(select(modelo).where(
        modelo.id == cadastro_id, modelo.usuario_responsavel_id == usuario.id,
    ).with_for_update())
    if cadastro is None or cadastro.status_verificacao not in ("PENDENTE", "REPROVADA"):
        raise HTTPException(409, "O envio exige um cadastro pendente ou reprovado.")

    tipo, conteudo = arquivo
    comprovante = bloquear_atual(db, modelo, cadastro.id)
    if comprovante is None:
        comprovante = ComprovanteCadastro(**{chave_perfil(modelo): cadastro.id})
        db.add(comprovante)
    comprovante.id = uuid4()
    comprovante.enviado_por_id = usuario.id
    comprovante.formato = tipo
    comprovante.conteudo = conteudo
    comprovante.enviado_em = datetime.now(timezone.utc)
    cadastro.status_verificacao = "PENDENTE"
    db.commit()
    return comprovante
